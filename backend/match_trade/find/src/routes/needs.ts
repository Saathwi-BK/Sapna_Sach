import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireSeller } from '../auth.js';
import { extractNeed, maskPersonalData } from '../ai/index.js';
import { config } from '../config.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { OPEN_NEED_SQL, approx, lat, limitParam, lng, pointSql, radiusKm } from '../services/geo.js';
import { matchNeed, publicMatch, saveMatches } from '../services/matching.js';
import { notify } from '../services/notify.js';

export const needsRouter = Router();

const createBody = z
  .object({
    text: z.string().min(3).max(1000).optional(),
    category: z.string().min(2).max(40).optional(),
    budget: z.number().nonnegative().max(10_000_000).optional(),
    area: z.string().max(80).optional(),
    neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    details: z.string().max(1000).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine((b) => b.text || b.category, { message: 'Send either text or category' });

/** Creates a need (Wanted board / Talk to find) and returns the best few matches. Shared by /talk-to-find. */
export async function createNeed(userId: string, body: z.infer<typeof createBody>) {
  const extracted = await extractNeed(body.text ?? `${body.category} ${body.details ?? ''}`);
  const category = body.category ?? extracted.category;
  const details = maskPersonalData(body.details ?? body.text ?? '').text;
  const budget = body.budget ?? extracted.budget;
  const area = body.area ?? extracted.area;
  const neededBy = body.neededBy ?? extracted.neededBy;

  const need = await queryOne<{ id: string; created_at: Date }>(
    `INSERT INTO find_needs (buyer_id, category, budget, area, needed_by, details)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
    [userId, category, budget, area, neededBy, details],
  );
  if (!need) throw new HttpError(500, 'could_not_save_need');

  const hasLoc = body.lat !== undefined && body.lng !== undefined;
  await query(
    `INSERT INTO find_need_meta (need_id, raw_text, occasion, quantity, language, geog, source)
     VALUES ($1,$2,$3,$4,$5, ${hasLoc ? pointSql('$7', '$8') : 'NULL'}, $6)`,
    hasLoc
      ? [need.id, details, extracted.occasion, extracted.quantity, extracted.language, extracted.source, approx(body.lat!), approx(body.lng!)]
      : [need.id, details, extracted.occasion, extracted.quantity, extracted.language, extracted.source],
  );

  let matches: ReturnType<typeof publicMatch>[] = [];
  if (hasLoc) {
    const scored = await matchNeed(
      { category, budget, language: extracted.language, occasion: extracted.occasion, details },
      body.lat!,
      body.lng!,
      { excludeOwner: userId },
    );
    await saveMatches(need.id, scored);
    matches = scored.map(publicMatch);
    // Tell the matched sellers (feature 22). Masked text only; no buyer identity.
    for (const m of scored) {
      await notify({
        userId: m.candidate.ownerId,
        type: 'need_nearby',
        title: `Someone nearby wants ${category}`,
        body: details.slice(0, 140),
        data: { needId: need.id },
      });
    }
  }
  return {
    need: { id: need.id, category, budget, area, neededBy, details, createdAt: need.created_at },
    extraction: { ...extracted, category, budget, area, neededBy },
    matches,
    needsLocation: !hasLoc,
  };
}

/** Reads what a buyer said (rules, plus the AI model when configured) without saving anything.
 *  Fields that were not said stay empty, so the app never shows invented values. */
needsRouter.post(
  '/needs/read',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const { text } = z.object({ text: z.string().min(3).max(1000) }).parse(req.body);
    const n = await extractNeed(text);
    res.json({ category: n.category, budget: n.budget, area: n.area, neededBy: n.neededBy, quantity: n.quantity, occasion: n.occasion, missing: n.missing, source: n.source });
  }),
);

needsRouter.post(
  '/needs',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const body = createBody.parse(req.body);
    res.status(201).json(await createNeed(user.id, body));
  }),
);

const listQuery = z.object({
  scope: z.enum(['mine', 'nearby']).default('mine'),
  category: z.string().optional(),
  lat: lat.optional(),
  lng: lng.optional(),
  radiusKm,
  limit: limitParam(50, 20),
  offset: z.coerce.number().int().min(0).default(0),
});

needsRouter.get(
  '/needs',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const q = listQuery.parse(req.query);
    if (q.scope === 'mine') {
      const rows = await query(
        `SELECT n.id, n.category, n.budget, n.area, n.needed_by AS "neededBy", n.details, n.created_at AS "createdAt",
                NOT (${OPEN_NEED_SQL}) AS closed
           FROM find_needs n WHERE n.buyer_id = $1 ORDER BY n.created_at DESC LIMIT $2 OFFSET $3`,
        [user.id, q.limit, q.offset],
      );
      res.json({ needs: rows });
      return;
    }
    // Sellers browse open requests near their shop. The buyer's identity is not returned.
    await requireSeller(req);
    if (q.lat === undefined || q.lng === undefined) throw new HttpError(400, 'lat_lng_required');
    const rows = await query(
      `SELECT n.id, n.category, n.budget, n.area, n.needed_by AS "neededBy", n.details, n.created_at AS "createdAt"
         FROM find_needs n JOIN find_need_meta m ON m.need_id = n.id
        WHERE ST_DWithin(m.geog, ${pointSql('$1', '$2')}, $3)
          AND ($4::text IS NULL OR n.category = $4)
          AND ${OPEN_NEED_SQL}
        ORDER BY n.created_at DESC LIMIT $5 OFFSET $6`,
      [q.lat, q.lng, q.radiusKm * 1000, q.category ?? null, q.limit, q.offset],
    );
    res.json({ needs: rows });
  }),
);

needsRouter.get(
  '/needs/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const n = await queryOne<{ buyer_id: string }>(
      `SELECT n.buyer_id, n.id, n.category, n.budget, n.area, n.needed_by AS "neededBy", n.details, n.created_at AS "createdAt",
              NOT (${OPEN_NEED_SQL}) AS closed FROM find_needs n WHERE n.id = $1`,
      [id],
    );
    if (!n) throw new HttpError(404, 'not_found');
    const { buyer_id, ...rest } = n as Record<string, unknown> & { buyer_id: string };
    res.json({ need: buyer_id === user.id ? { ...rest, buyerId: buyer_id, mine: true } : rest });
  }),
);

const patchBody = z.object({
  budget: z.number().nonnegative().max(10_000_000).nullable().optional(),
  area: z.string().max(80).nullable().optional(),
  neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  details: z.string().min(3).max(1000).optional(),
});

needsRouter.patch(
  '/needs/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const b = patchBody.parse(req.body);
    const row = await queryOne(
      `UPDATE find_needs SET
         budget = CASE WHEN $3::boolean THEN $4 ELSE budget END,
         area = CASE WHEN $5::boolean THEN $6 ELSE area END,
         needed_by = CASE WHEN $7::boolean THEN $8 ELSE needed_by END,
         details = COALESCE($9, details)
       WHERE id = $1 AND buyer_id = $2
       RETURNING id, category, budget, area, needed_by AS "neededBy", details`,
      [
        id, user.id,
        b.budget !== undefined, b.budget ?? null,
        b.area !== undefined, b.area ?? null,
        b.neededBy !== undefined, b.neededBy ?? null,
        b.details ? maskPersonalData(b.details).text : null,
      ],
    );
    if (!row) throw new HttpError(404, 'not_found');
    res.json({ need: row });
  }),
);

needsRouter.delete(
  '/needs/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const row = await queryOne(`DELETE FROM find_needs WHERE id = $1 AND buyer_id = $2 RETURNING id`, [id, user.id]);
    if (!row) throw new HttpError(404, 'not_found');
    res.status(204).end();
  }),
);

// ---- Matches (feature 17) ----
const matchQuery = z.object({
  limit: limitParam(config.maxMatches, config.defaultMatches),
  refresh: z.enum(['true', 'false']).default('false'),
});

needsRouter.get(
  '/matches/:needId',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const needId = z.string().uuid().parse(req.params.needId);
    const q = matchQuery.parse(req.query);
    const need = await queryOne<{ buyer_id: string; category: string; budget: string | null; details: string }>(
      `SELECT buyer_id, category, budget, details FROM find_needs WHERE id = $1`,
      [needId],
    );
    if (!need) throw new HttpError(404, 'not_found');
    if (need.buyer_id !== user.id) throw new HttpError(403, 'not_your_need');

    if (q.refresh === 'true') {
      const meta = await queryOne<{ lat: number | null; lng: number | null; occasion: string | null; language: string }>(
        `SELECT ST_Y(geog::geometry) AS lat, ST_X(geog::geometry) AS lng, occasion, language FROM find_need_meta WHERE need_id = $1`,
        [needId],
      );
      if (meta?.lat == null || meta.lng == null) throw new HttpError(400, 'need_has_no_location');
      const scored = await matchNeed(
        { category: need.category, budget: need.budget === null ? null : Number(need.budget), language: meta.language, occasion: meta.occasion, details: need.details },
        meta.lat,
        meta.lng,
        { excludeOwner: user.id, limit: q.limit },
      );
      await saveMatches(needId, scored);
      res.json({ matches: scored.map(publicMatch) });
      return;
    }

    const rows = await query(
      `SELECT mt.shop_id AS "shopId", s.name, s.category, mt.score::float8 AS score, mt.reasons
         FROM find_matches mt JOIN find_shops s ON s.id = mt.shop_id
        WHERE mt.need_id = $1 ORDER BY mt.score DESC LIMIT $2`,
      [needId, q.limit],
    );
    res.json({
      matches: rows.map((r) => ({
        ...r,
        why: ((r as { reasons: Array<{ note: string }> }).reasons ?? []).map((x) => x.note),
        reasons: undefined,
        aiGenerated: true,
      })),
    });
  }),
);
