import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../auth.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { approx, limitParam, pointSql } from '../services/geo.js';

export const personalRouter = Router();

// ---- "Notify me" alerts (feature 57) ----
const alertBody = z
  .object({
    category: z.string().min(2).max(40).optional(),
    keywords: z.array(z.string().min(2).max(30)).max(10).default([]),
    maxPrice: z.number().positive().max(10_000_000).optional(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    radiusM: z.number().int().min(100).max(50_000).default(5000),
  })
  .refine((b) => b.category || b.keywords.length > 0, { message: 'Give a category or at least one keyword' });

personalRouter.post(
  '/alerts',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = alertBody.parse(req.body);
    const count = Number((await queryOne<{ c: string }>(`SELECT count(*) AS c FROM find_alerts WHERE user_id = $1 AND active`, [user.id]))?.c ?? 0);
    if (count >= 20) throw new HttpError(409, 'too_many_alerts');
    const row = await queryOne<{ id: string }>(
      `INSERT INTO find_alerts (user_id, category, keywords, max_price, geog, radius_m)
       VALUES ($1,$2,$3,$4, ${pointSql('$5', '$6')}, $7) RETURNING id`,
      [user.id, b.category ?? null, b.keywords.map((k) => k.toLowerCase()), b.maxPrice ?? null, approx(b.lat), approx(b.lng), b.radiusM],
    );
    res.status(201).json({ alert: { id: row?.id, category: b.category ?? null, keywords: b.keywords, maxPrice: b.maxPrice ?? null, radiusM: b.radiusM } });
  }),
);

personalRouter.get(
  '/alerts',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const rows = await query(
      `SELECT id, category, keywords, max_price::float8 AS "maxPrice", radius_m AS "radiusM", active FROM find_alerts WHERE user_id = $1 ORDER BY created_at DESC`,
      [user.id],
    );
    res.json({ alerts: rows });
  }),
);

personalRouter.delete(
  '/alerts/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const row = await queryOne(`DELETE FROM find_alerts WHERE id = $1 AND user_id = $2 RETURNING id`, [id, user.id]);
    if (!row) throw new HttpError(404, 'not_found');
    res.status(204).end();
  }),
);

// ---- Favourite sellers and reorder (feature 56) ----
personalRouter.post(
  '/favourites',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = z.object({ shopId: z.string().min(1).max(64) }).parse(req.body);
    const shop = await queryOne(`SELECT id FROM find_shops WHERE id = $1`, [b.shopId]);
    if (!shop) throw new HttpError(404, 'shop_not_found');
    await query(`INSERT INTO find_favourites (user_id, shop_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [user.id, b.shopId]);
    res.status(201).json({ favourite: { shopId: b.shopId } });
  }),
);

personalRouter.get(
  '/favourites',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    // Reads Half B's deal_deals (read only): last finished deal (done_at set) with each favourite.
    const rows = await query(
      `SELECT f.shop_id AS "shopId", s.name, s.category,
              (SELECT max(d.done_at) FROM deal_deals d WHERE d.buyer_user_id = $1 AND d.seller_user_id = s.owner_id AND d.done_at IS NOT NULL) AS "lastDealAt"
         FROM find_favourites f JOIN find_shops s ON s.id = f.shop_id
        WHERE f.user_id = $1 ORDER BY f.created_at DESC`,
      [user.id],
    );
    res.json({ favourites: rows });
  }),
);

personalRouter.delete(
  '/favourites/:shopId',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    await query(`DELETE FROM find_favourites WHERE user_id = $1 AND shop_id = $2`, [user.id, req.params.shopId]);
    res.status(204).end();
  }),
);

/** Reorder: pre-fills a new need from the last finished deal with this seller. Nothing is created until the buyer confirms. */
personalRouter.get(
  '/favourites/:shopId/reorder',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const shopId = z.string().min(1).parse(req.params.shopId);
    const deal = await queryOne<{ price: string | null; category: string | null; details: string | null; created_at: Date }>(
      // Half B: price and product come from the accepted offer (or a supplier quote); the need,
      // if any, is linked through the chat that carried the offer.
      `SELECT coalesce(o.price, q.price) AS price, coalesce(n.category, s.category) AS category,
              coalesce(n.details, o.product_name, q.notes) AS details, d.done_at AS created_at
         FROM deal_deals d JOIN find_shops s ON s.owner_id = d.seller_user_id
         LEFT JOIN deal_offers o ON o.id = d.offer_id
         LEFT JOIN deal_quotes q ON q.id = d.quote_id
         LEFT JOIN LATERAL (
           SELECT fn.category, fn.details FROM find_needs fn
            WHERE fn.id = o.need_id
               OR fn.id = (SELECT c.need_id FROM deal_chats c WHERE c.offer_id = d.offer_id ORDER BY c.created_at DESC LIMIT 1)
            LIMIT 1) n ON true
        WHERE d.buyer_user_id = $1 AND s.id = $2 AND d.done_at IS NOT NULL
        ORDER BY d.done_at DESC LIMIT 1`,
      [user.id, shopId],
    );
    if (!deal) throw new HttpError(404, 'no_past_deal_with_this_seller');
    res.json({
      draft: { category: deal.category, details: deal.details, budget: deal.price === null ? null : Number(deal.price), preferredShopId: shopId, basedOnDealFrom: deal.created_at },
    });
  }),
);

// ---- Notifications (Half A's own table; Part 1 merges with Half B's list) ----
personalRouter.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const q = z.object({ limit: limitParam(100, 30), unreadOnly: z.enum(['true', 'false']).default('false') }).parse(req.query);
    const rows = await query(
      `SELECT id, type, title, body, data, read_at AS "readAt", created_at AS "createdAt"
         FROM find_notifications WHERE user_id = $1 AND ($2::boolean IS FALSE OR read_at IS NULL)
        ORDER BY created_at DESC LIMIT $3`,
      [user.id, q.unreadOnly === 'true', q.limit],
    );
    res.json({ notifications: rows });
  }),
);

personalRouter.post(
  '/notifications/read',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = z.object({ ids: z.array(z.string().uuid()).max(200).optional() }).parse(req.body ?? {});
    const rows = await query(
      `UPDATE find_notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::uuid[] IS NULL OR id = ANY($2)) RETURNING id`,
      [user.id, b.ids ?? null],
    );
    res.json({ marked: rows.length });
  }),
);
