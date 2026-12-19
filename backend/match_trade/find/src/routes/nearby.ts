import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireSeller } from '../auth.js';
import { config } from '../config.js';
import { explainPrice, pickNewAndNearby, scoreMatches, suggestSuppliers, summariseArea, summariseCompetitors } from '../ai/index.js';
import type { AreaStats, PriceRange } from '../ai/index.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { approx, lat, limitParam, lng, pointSql, radiusKm } from '../services/geo.js';
import { findCandidates } from '../services/matching.js';

export const nearbyRouter = Router();

const geoQuery = z.object({ lat, lng, radiusKm, category: z.string().optional(), limit: limitParam(30, 20) });

async function pins(latV: number, lngV: number, radiusM: number, where: string, params: unknown[], limit: number) {
  const rows = await query<{ shop_id: string; name: string; category: string; created_at: Date; dist: number; plat: number; plng: number }>(
    `SELECT s.id AS shop_id, s.name, s.category, s.created_at, ST_Distance(l.geog, ${pointSql('$1', '$2')}) AS dist,
            ST_Y(l.geog::geometry) AS plat, ST_X(l.geog::geometry) AS plng
       FROM find_shops s JOIN find_shop_locations l ON l.shop_id = s.id
      WHERE ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3) AND s.kind = 'retail' ${where}
      ORDER BY dist LIMIT ${limit}`,
    [latV, lngV, radiusM, ...params],
  );
  return rows.map((r) => ({
    shopId: r.shop_id,
    name: r.name,
    category: r.category,
    lat: approx(r.plat),
    lng: approx(r.plng),
    approxDistanceM: Math.round(r.dist / 100) * 100,
    isNew: Date.now() - r.created_at.getTime() <= 30 * 86_400_000,
  }));
}

// ---- Nearby sellers map for customers (feature 43), ranked by relevance ----
nearbyRouter.get(
  '/map/sellers',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = geoQuery.parse(req.query);
    const candidates = await findCandidates(q.lat, q.lng, q.radiusKm * 1000, { limit: 200 });
    const ranked = q.category
      ? scoreMatches({ category: q.category, budget: null, language: 'en', occasion: null, details: '' }, candidates, { radiusM: q.radiusKm * 1000, limit: q.limit, minScore: 0 })
          .map((m) => m.candidate)
      : candidates.slice(0, q.limit);
    const coords = await query<{ shop_id: string; plat: number; plng: number }>(
      `SELECT shop_id, ST_Y(geog::geometry) AS plat, ST_X(geog::geometry) AS plng FROM find_shop_locations WHERE shop_id = ANY($1)`,
      [ranked.map((r) => r.shopId)],
    );
    const byId = new Map(coords.map((c) => [c.shop_id, c]));
    res.json({
      sellers: ranked.map((c) => ({
        shopId: c.shopId,
        name: c.name,
        category: c.category,
        lat: approx(byId.get(c.shopId)?.plat ?? 0),
        lng: approx(byId.get(c.shopId)?.plng ?? 0),
        approxDistanceM: Math.round(c.distanceM / 100) * 100,
        isNew: Date.now() - c.createdAt.getTime() <= 30 * 86_400_000,
      })),
    });
  }),
);

// ---- Competitors map for sellers (feature 44) ----
nearbyRouter.get(
  '/map/competitors',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const q = geoQuery.parse(req.query);
    const own = await queryOne<{ category: string }>(`SELECT category FROM find_shops WHERE id = $1`, [seller.shopId]);
    const category = q.category ?? own?.category;
    if (!category) throw new HttpError(400, 'category_required');
    const list = await pins(q.lat, q.lng, q.radiusKm * 1000, `AND s.category = $4 AND s.id <> $5`, [category, seller.shopId], q.limit);
    const newThisMonth = list.filter((p) => p.isNew).length;
    res.json({
      category,
      competitors: list,
      summary: summariseCompetitors({ count: list.length, newThisMonth, radiusKm: q.radiusKm, category }),
      aiGenerated: true,
    });
  }),
);

// ---- New business launches on the map (feature 45) ----
nearbyRouter.get(
  '/map/launches',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = geoQuery.parse(req.query);
    const list = await pins(q.lat, q.lng, q.radiusKm * 1000, `AND s.created_at > now() - interval '30 days' AND ($4::text IS NULL OR s.category = $4)`, [q.category ?? null], q.limit);
    res.json({ launches: list });
  }),
);

// ---- New and Nearby with fair rotation (feature 19) ----
nearbyRouter.get(
  '/new-and-nearby',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const q = geoQuery.parse(req.query);
    const weekStart = (await queryOne<{ w: string }>(`SELECT date_trunc('week', now())::date::text AS w`))?.w ?? '';
    const rows = await query<{ shop_id: string; name: string; category: string; created_at: Date; dist: number; imps: number }>(
      `SELECT s.id AS shop_id, s.name, s.category, s.created_at, ST_Distance(l.geog, ${pointSql('$1', '$2')}) AS dist,
              coalesce(e.impressions, 0) AS imps
         FROM find_shops s JOIN find_shop_locations l ON l.shop_id = s.id
         LEFT JOIN find_exposure e ON e.shop_id = s.id AND e.week_start = $4::date
        WHERE ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3) AND s.kind = 'retail'
          AND s.created_at > now() - interval '30 days' AND ($5::text IS NULL OR s.category = $5)
        LIMIT 200`,
      [q.lat, q.lng, q.radiusKm * 1000, weekStart, q.category ?? null],
    );
    const picked = pickNewAndNearby(
      rows.map((r) => ({ shopId: r.shop_id, createdAt: r.created_at, distanceM: Number(r.dist), impressions: Number(r.imps) })),
      { weekKey: weekStart, viewerKey: user.id, limit: Math.min(q.limit, 10) },
    );
    for (const p of picked) {
      await query(
        `INSERT INTO find_exposure (shop_id, week_start, impressions) VALUES ($1,$2,1)
         ON CONFLICT (shop_id, week_start) DO UPDATE SET impressions = find_exposure.impressions + 1`,
        [p.shopId, weekStart],
      );
    }
    const info = new Map(rows.map((r) => [r.shop_id, r]));
    res.json({
      shops: picked.map((p) => ({
        shopId: p.shopId,
        name: info.get(p.shopId)?.name,
        category: info.get(p.shopId)?.category,
        approxDistanceM: Math.round(p.distanceM / 100) * 100,
      })),
    });
  }),
);

// ---- Nearby suppliers for sellers (feature 46). No phone numbers: contact goes through the app. ----
nearbyRouter.get(
  '/nearby/suppliers',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req);
    const q = geoQuery.extend({ buys: z.string().max(80).optional() }).parse(req.query);
    const own = await queryOne<{ category: string }>(`SELECT category FROM find_shops WHERE id = $1`, [seller.shopId]);
    const wanted = suggestSuppliers(own?.category ?? null, q.buys);
    if (wanted.length === 0) {
      res.json({ suppliers: [], suggestedCategories: [], note: 'Tell us what you buy (for example: flour, boxes) to find suppliers.' });
      return;
    }
    const all = await findCandidates(q.lat, q.lng, q.radiusKm * 1000, { kind: 'supplier', limit: 100 });
    const list = all.filter((c) => wanted.includes(c.category)).slice(0, q.limit);
    res.json({
      suggestedCategories: wanted,
      suppliers: list.map((c) => ({ shopId: c.shopId, name: c.name, category: c.category, approxDistanceM: Math.round(c.distanceM / 100) * 100, contact: 'via_app' })),
      aiGenerated: true,
    });
  }),
);

// ---- Price range (feature 48) and price helper (feature 31). Seller names are never returned. ----
const priceQuery = geoQuery.extend({ category: z.string().min(2), price: z.coerce.number().nonnegative().optional() });
const MIN_SAMPLES = 3;

async function priceRange(latV: number, lngV: number, radiusM: number, category: string): Promise<PriceRange | null> {
  const r = await queryOne<{ count: string; min: string; p25: string; median: string; p75: string; max: string }>(
    `SELECT count(*) AS count, min(fl.price) AS min,
            percentile_cont(0.25) WITHIN GROUP (ORDER BY fl.price) AS p25,
            percentile_cont(0.5)  WITHIN GROUP (ORDER BY fl.price) AS median,
            percentile_cont(0.75) WITHIN GROUP (ORDER BY fl.price) AS p75,
            max(fl.price) AS max
       FROM find_listings fl JOIN find_shop_locations l ON l.shop_id = fl.shop_id
      WHERE fl.status = 'active' AND fl.category = $4 AND ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3)`,
    [latV, lngV, radiusM, category],
  );
  if (!r || Number(r.count) < MIN_SAMPLES) return r ? ({ count: Number(r.count), min: 0, p25: 0, median: 0, p75: 0, max: 0 } as PriceRange) : null;
  return { count: Number(r.count), min: Number(r.min), p25: Number(r.p25), median: Number(r.median), p75: Number(r.p75), max: Number(r.max) };
}

nearbyRouter.get(
  '/prices/range',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = priceQuery.parse(req.query);
    const range = await priceRange(q.lat, q.lng, q.radiusKm * 1000, q.category);
    const explanation = q.price !== undefined ? explainPrice(q.price, range, q.category) : undefined;
    if (!range || range.count < MIN_SAMPLES) {
      res.json({ category: q.category, enoughData: false, count: range?.count ?? 0, note: 'Too few nearby listings to show a range without identifying sellers.', explanation });
      return;
    }
    res.json({ category: q.category, enoughData: true, ...range, explanation, aiGenerated: Boolean(explanation) });
  }),
);

// ---- Area scan (feature 8) ----
nearbyRouter.get(
  '/area-scan',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = geoQuery.parse(req.query);
    const radiusM = q.radiusKm * 1000;
    const shops = await queryOne<{ competitors: string; new_month: string }>(
      `SELECT count(*) AS competitors, count(*) FILTER (WHERE s.created_at > now() - interval '30 days') AS new_month
         FROM find_shops s JOIN find_shop_locations l ON l.shop_id = s.id
        WHERE s.kind = 'retail' AND ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3) AND ($4::text IS NULL OR s.category = $4)`,
      [q.lat, q.lng, radiusM, q.category ?? null],
    );
    const demand = await queryOne<{ buyers: string; open_needs: string }>(
      `SELECT count(DISTINCT n.buyer_id) AS buyers, count(*) FILTER (WHERE NOT (SELECT EXISTS (SELECT 1 FROM deal_deals d WHERE d.need_id = n.id AND d.status IN ('accepted','done')))) AS open_needs
         FROM find_needs n JOIN find_need_meta m ON m.need_id = n.id
        WHERE n.created_at > now() - interval '30 days' AND ST_DWithin(m.geog, ${pointSql('$1', '$2')}, $3) AND ($4::text IS NULL OR n.category = $4)`,
      [q.lat, q.lng, radiusM, q.category ?? null],
    );
    const gaps = await query<{ category: string; needs: string; sellers: string }>(
      `WITH need_c AS (
         SELECT n.category, count(*) AS needs FROM find_needs n JOIN find_need_meta m ON m.need_id = n.id
          WHERE n.created_at > now() - interval '30 days' AND ST_DWithin(m.geog, ${pointSql('$1', '$2')}, $3) GROUP BY n.category),
       sell_c AS (
         SELECT s.category, count(*) AS sellers FROM find_shops s JOIN find_shop_locations l ON l.shop_id = s.id
          WHERE s.kind = 'retail' AND ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3) GROUP BY s.category)
       SELECT need_c.category, need_c.needs, coalesce(sell_c.sellers, 0) AS sellers
         FROM need_c LEFT JOIN sell_c USING (category)
        WHERE need_c.needs >= 2 AND need_c.needs > 2 * coalesce(sell_c.sellers, 0)
        ORDER BY need_c.needs DESC LIMIT 3`,
      [q.lat, q.lng, radiusM],
    );
    const price = q.category ? await priceRange(q.lat, q.lng, radiusM, q.category) : null;
    const stats: AreaStats = {
      radiusKm: q.radiusKm,
      category: q.category ?? null,
      competitors: Number(shops?.competitors ?? 0),
      newThisMonth: Number(shops?.new_month ?? 0),
      buyersAsking: Number(demand?.buyers ?? 0),
      openNeeds: Number(demand?.open_needs ?? 0),
      medianPrice: price && price.count >= MIN_SAMPLES ? price.median : null,
      priceSamples: price?.count ?? 0,
      gaps: gaps.map((g) => ({ category: g.category, needs: Number(g.needs), sellers: Number(g.sellers) })),
    };
    res.json({ stats, summary: summariseArea(stats), aiGenerated: true, maxResults: config.maxMatches });
  }),
);
