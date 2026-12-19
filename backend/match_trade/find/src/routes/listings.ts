import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireSeller } from '../auth.js';
import { matchAlerts, maskPersonalData } from '../ai/index.js';
import type { AlertRow } from '../ai/index.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { approx, lat, limitParam, lng, pointSql, radiusKm } from '../services/geo.js';
import { notify } from '../services/notify.js';

export const listingsRouter = Router();

const createBody = z.object({
  title: z.string().min(2).max(120),
  price: z.number().nonnegative().max(10_000_000),
  category: z.string().min(2).max(40),
  description: z.string().max(1000).default(''),
  // Photos are uploaded by Part 2's draft/upload flow; Half A stores their https URLs.
  imageUrls: z.array(z.string().url().startsWith('https://')).max(5).default([]),
});

listingsRouter.post(
  '/listings',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const b = createBody.parse(req.body);
    const title = maskPersonalData(b.title).text;
    const description = maskPersonalData(b.description).text;
    const row = await queryOne<{ id: string; created_at: Date }>(
      `INSERT INTO find_listings (seller_id, shop_id, title, price, category) VALUES ($1,$2,$3,$4,$5) RETURNING id, created_at`,
      [seller.id, seller.shopId, title, b.price, b.category],
    );
    if (!row) throw new HttpError(500, 'could_not_save_listing');
    await query(`INSERT INTO find_listing_meta (listing_id, description, image_urls) VALUES ($1,$2,$3)`, [row.id, description, b.imageUrls]);

    // "Notify me": match the new post against saved alerts (feature 57).
    const alerts = await query<{ id: string; user_id: string; category: string | null; keywords: string[]; max_price: string | null; distance_m: number | null; radius_m: number }>(
      `SELECT a.id, a.user_id, a.category, a.keywords, a.max_price, a.radius_m,
              CASE WHEN a.geog IS NULL OR l.geog IS NULL THEN NULL ELSE ST_Distance(a.geog, l.geog) END AS distance_m
         FROM find_alerts a LEFT JOIN find_shop_points l ON l.shop_id = $1
        WHERE a.active AND a.user_id <> $2 AND (a.category IS NULL OR a.category = $3)`,
      [seller.shopId, seller.id, b.category],
    );
    const rows: AlertRow[] = alerts.map((a) => ({
      id: a.id, userId: a.user_id, category: a.category, keywords: a.keywords,
      maxPrice: a.max_price === null ? null : Number(a.max_price),
      distanceM: a.distance_m === null ? null : Number(a.distance_m), radiusM: a.radius_m,
    }));
    for (const a of matchAlerts({ category: b.category, title, price: b.price }, rows)) {
      await notify({ userId: a.userId, type: 'alert_match', title: `New nearby: ${title}`, body: `₹${b.price}`, data: { listingId: row.id, shopId: seller.shopId } });
    }
    res.status(201).json({ listing: { id: row.id, shopId: seller.shopId, title, price: b.price, category: b.category, status: 'active', createdAt: row.created_at } });
  }),
);

const listQuery = z.object({
  q: z.string().max(80).optional(),
  category: z.string().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  shopId: z.string().optional(),
  lat: lat.optional(),
  lng: lng.optional(),
  radiusKm,
  limit: limitParam(50, 20),
  offset: z.coerce.number().int().min(0).default(0),
});

listingsRouter.get(
  '/listings',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = listQuery.parse(req.query);
    const geo = q.lat !== undefined && q.lng !== undefined;
    const rows = await query(
      `SELECT fl.id, fl.shop_id AS "shopId", s.name AS "shopName", fl.title, fl.price::float8 AS price, fl.category, fl.created_at AS "createdAt",
              lm.description, lm.image_urls AS "imageUrls"
              ${geo ? `, round(ST_Distance(loc.geog, ${pointSql('$1', '$2')}) / 100) * 100 AS "approxDistanceM"` : ''}
         FROM find_listings fl
         JOIN find_shops s ON s.id = fl.shop_id
         LEFT JOIN find_listing_meta lm ON lm.listing_id = fl.id
         LEFT JOIN find_shop_points loc ON loc.shop_id = fl.shop_id
        WHERE fl.status = 'active'
          AND ($3::text IS NULL OR fl.title ILIKE '%' || $3 || '%')
          AND ($4::text IS NULL OR fl.category = $4)
          AND ($5::numeric IS NULL OR fl.price <= $5)
          AND ($6::text IS NULL OR fl.shop_id = $6)
          AND (NOT $7::boolean OR ST_DWithin(loc.geog, ${pointSql('$1', '$2')}, $8))
        ORDER BY ${geo ? 'ST_Distance(loc.geog, ' + pointSql('$1', '$2') + ')' : 'fl.created_at DESC'}
        LIMIT $9 OFFSET $10`,
      [q.lat ?? 0, q.lng ?? 0, q.q?.replace(/[%_]/g, '') ?? null, q.category ?? null, q.maxPrice ?? null, q.shopId ?? null, geo, q.radiusKm * 1000, q.limit, q.offset],
    );
    res.json({ listings: rows });
  }),
);

const patchBody = z.object({
  title: z.string().min(2).max(120).optional(),
  price: z.number().nonnegative().max(10_000_000).optional(),
  status: z.enum(['active', 'sold', 'hidden']).optional(),
  description: z.string().max(1000).optional(),
});

listingsRouter.patch(
  '/listings/:id',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const id = z.string().uuid().parse(req.params.id);
    const b = patchBody.parse(req.body);
    const row = await queryOne(
      `UPDATE find_listings SET title = COALESCE($3, title), price = COALESCE($4, price), status = COALESCE($5, status)
        WHERE id = $1 AND seller_id = $2 RETURNING id, title, price::float8 AS price, status`,
      [id, seller.id, b.title ? maskPersonalData(b.title).text : null, b.price ?? null, b.status ?? null],
    );
    if (!row) throw new HttpError(404, 'not_found');
    if (b.description !== undefined) {
      await query(`UPDATE find_listing_meta SET description = $2 WHERE listing_id = $1`, [id, maskPersonalData(b.description).text]);
    }
    res.json({ listing: row });
  }),
);

listingsRouter.delete(
  '/listings/:id',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const id = z.string().uuid().parse(req.params.id);
    const row = await queryOne(`DELETE FROM find_listings WHERE id = $1 AND seller_id = $2 RETURNING id`, [id, seller.id]);
    if (!row) throw new HttpError(404, 'not_found');
    res.status(204).end();
  }),
);

// Seller sets the (approximate) location of their shop. Used by every nearby query.
const locBody = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

listingsRouter.put(
  '/shop-location',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const b = locBody.parse(req.body);
    await query(
      `INSERT INTO find_shop_locations (shop_id, geog) VALUES ($1, ${pointSql('$2', '$3')})
       ON CONFLICT (shop_id) DO UPDATE SET geog = EXCLUDED.geog, updated_at = now()`,
      [seller.shopId, approx(b.lat), approx(b.lng)],
    );
    res.json({ shopId: seller.shopId, lat: approx(b.lat), lng: approx(b.lng), note: 'Stored rounded to about 100 m. Used only until the shop sets its area in Part 2 (PUT /api/build/shop/location), which then wins.' });
  }),
);
