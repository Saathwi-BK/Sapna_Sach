import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireSeller } from '../auth.js';
import { extractNeed, maskPersonalData, summariseRequest } from '../ai/index.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { approx, lat, limitParam, lng, pointSql, radiusKm } from '../services/geo.js';
import { findCandidates } from '../services/matching.js';
import { notify } from '../services/notify.js';

export const customOrdersRouter = Router();

const createBody = z.object({
  category: z.string().min(2).max(40).optional(),
  details: z.string().min(5).max(1500),
  budget: z.number().positive().max(10_000_000).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

customOrdersRouter.post(
  '/custom-orders',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = createBody.parse(req.body);
    const details = maskPersonalData(b.details).text;
    const ex = await extractNeed(details);
    const category = b.category ?? ex.category;
    const budget = b.budget ?? ex.budget;
    const summary = summariseRequest({ ...ex, category, budget });
    const hasLoc = b.lat !== undefined && b.lng !== undefined;
    const row = await queryOne<{ id: string }>(
      `INSERT INTO find_custom_orders (buyer_id, category, details, summary, budget, geog)
       VALUES ($1,$2,$3,$4,$5, ${hasLoc ? pointSql('$6', '$7') : 'NULL'}) RETURNING id`,
      hasLoc ? [user.id, category, details, summary, budget, approx(b.lat!), approx(b.lng!)] : [user.id, category, details, summary, budget],
    );
    if (hasLoc && row) {
      const sellers = (await findCandidates(b.lat!, b.lng!, 6000, { excludeOwner: user.id, limit: 60 })).filter((c) => c.category === category).slice(0, 10);
      for (const s of sellers) {
        await notify({ userId: s.ownerId, type: 'custom_order', title: 'New custom order request nearby', body: summary, data: { orderId: row.id } });
      }
    }
    res.status(201).json({ order: { id: row?.id, category, details, summary, budget, aiGenerated: true } });
  }),
);

const listQuery = z.object({
  scope: z.enum(['mine', 'nearby']).default('mine'),
  lat: lat.optional(),
  lng: lng.optional(),
  radiusKm,
  limit: limitParam(50, 20),
});

customOrdersRouter.get(
  '/custom-orders',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const q = listQuery.parse(req.query);
    if (q.scope === 'mine') {
      const rows = await query(
        `SELECT id, category, summary, budget::float8 AS budget, status, created_at AS "createdAt",
                (SELECT count(*) FROM find_custom_order_responses r WHERE r.order_id = o.id)::int AS "responseCount"
           FROM find_custom_orders o WHERE buyer_id = $1 ORDER BY created_at DESC LIMIT $2`,
        [user.id, q.limit],
      );
      res.json({ orders: rows });
      return;
    }
    const seller = await requireSeller(req);
    if (q.lat === undefined || q.lng === undefined) throw new HttpError(400, 'lat_lng_required');
    const rows = await query(
      `SELECT o.id, o.category, o.summary, o.budget::float8 AS budget, o.created_at AS "createdAt"
         FROM find_custom_orders o
        WHERE o.status = 'open' AND ST_DWithin(o.geog, ${pointSql('$1', '$2')}, $3)
          AND o.category = (SELECT category FROM find_shops WHERE id = $4)
        ORDER BY o.created_at DESC LIMIT $5`,
      [q.lat, q.lng, q.radiusKm * 1000, seller.shopId, q.limit],
    );
    res.json({ orders: rows });
  }),
);

customOrdersRouter.get(
  '/custom-orders/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const order = await queryOne<{ buyer_id: string }>(
      `SELECT id, buyer_id, category, details, summary, budget, status, created_at AS "createdAt" FROM find_custom_orders WHERE id = $1`,
      [id],
    );
    if (!order) throw new HttpError(404, 'not_found');
    const mine = order.buyer_id === user.id;
    const responses = mine
      ? await query(`SELECT r.id, r.shop_id AS "shopId", s.name, r.message, r.quote::float8 AS quote, r.created_at AS "createdAt" FROM find_custom_order_responses r JOIN find_shops s ON s.id = r.shop_id WHERE r.order_id = $1 ORDER BY r.created_at`, [id])
      : [];
    const { buyer_id: _b, ...pub } = order as Record<string, unknown> & { buyer_id: string };
    res.json({ order: pub, responses, mine });
  }),
);

const respondBody = z.object({ message: z.string().min(2).max(800), quote: z.number().positive().max(10_000_000).optional() });

customOrdersRouter.post(
  '/custom-orders/:id/responses',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const id = z.string().uuid().parse(req.params.id);
    const b = respondBody.parse(req.body);
    const order = await queryOne<{ buyer_id: string; status: string }>(`SELECT buyer_id, status FROM find_custom_orders WHERE id = $1`, [id]);
    if (!order) throw new HttpError(404, 'not_found');
    if (order.status !== 'open') throw new HttpError(409, 'order_closed');
    const row = await queryOne<{ id: string }>(
      `INSERT INTO find_custom_order_responses (order_id, shop_id, seller_id, message, quote) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (order_id, shop_id) DO UPDATE SET message = EXCLUDED.message, quote = EXCLUDED.quote RETURNING id`,
      [id, seller.shopId, seller.id, maskPersonalData(b.message).text, b.quote ?? null],
    );
    await notify({ userId: order.buyer_id, type: 'custom_order_response', title: 'A seller replied to your custom order', data: { orderId: id, shopId: seller.shopId } });
    res.status(201).json({ response: { id: row?.id } });
  }),
);

customOrdersRouter.patch(
  '/custom-orders/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const b = z.object({ status: z.enum(['open', 'closed']) }).parse(req.body);
    const row = await queryOne(`UPDATE find_custom_orders SET status = $3 WHERE id = $1 AND buyer_id = $2 RETURNING id, status`, [id, user.id, b.status]);
    if (!row) throw new HttpError(404, 'not_found');
    res.json({ order: row });
  }),
);

customOrdersRouter.delete(
  '/custom-orders/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const row = await queryOne(`DELETE FROM find_custom_orders WHERE id = $1 AND buyer_id = $2 RETURNING id`, [id, user.id]);
    if (!row) throw new HttpError(404, 'not_found');
    res.status(204).end();
  }),
);
