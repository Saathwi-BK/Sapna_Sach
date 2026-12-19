import { config } from '../config.js';
import { query } from '../db.js';
import { scoreMatches } from '../ai/index.js';
import type { Candidate, ScoredMatch, ScoringNeed } from '../ai/index.js';
import { pointSql } from './geo.js';

interface CandidateRow {
  shop_id: string;
  owner_id: string;
  name: string;
  category: string;
  languages: string[] | null;
  tags: string[] | null;
  created_at: Date;
  distance_m: number;
  price_min: string | null;
  price_max: string | null;
  titles: string[] | null;
}

/** Nearest-within-radius shops (PostGIS) with their active listing prices and titles. */
export async function findCandidates(
  lat: number,
  lng: number,
  radiusM: number,
  opts: { excludeOwner?: string; kind?: 'retail' | 'supplier'; limit?: number } = {},
): Promise<Candidate[]> {
  const rows = await query<CandidateRow>(
    `SELECT s.id AS shop_id, s.owner_id, s.name, s.category, s.languages, s.tags, s.created_at,
            ST_Distance(l.geog, ${pointSql('$1', '$2')}) AS distance_m,
            (SELECT min(price) FROM find_listings fl WHERE fl.shop_id = s.id AND fl.status = 'active') AS price_min,
            (SELECT max(price) FROM find_listings fl WHERE fl.shop_id = s.id AND fl.status = 'active') AS price_max,
            (SELECT coalesce(array_agg(lower(title)), '{}') FROM find_listings fl WHERE fl.shop_id = s.id AND fl.status = 'active') AS titles
       FROM find_shops s
       JOIN find_shop_locations l ON l.shop_id = s.id
      WHERE ST_DWithin(l.geog, ${pointSql('$1', '$2')}, $3)
        AND s.kind = $4
        AND ($5::text IS NULL OR s.owner_id <> $5)
      ORDER BY distance_m
      LIMIT $6`,
    [lat, lng, radiusM, opts.kind ?? 'retail', opts.excludeOwner ?? null, opts.limit ?? 300],
  );
  return rows.map((r) => ({
    shopId: r.shop_id,
    ownerId: r.owner_id,
    name: r.name,
    category: r.category,
    distanceM: Number(r.distance_m),
    languages: r.languages ?? [],
    tags: r.tags ?? [],
    titles: r.titles ?? [],
    priceMin: r.price_min === null ? null : Number(r.price_min),
    priceMax: r.price_max === null ? null : Number(r.price_max),
    createdAt: r.created_at,
  }));
}

export async function matchNeed(
  need: ScoringNeed,
  lat: number,
  lng: number,
  opts: { radiusM?: number; limit?: number; excludeOwner?: string } = {},
): Promise<ScoredMatch[]> {
  const radiusM = opts.radiusM ?? 5000;
  const candidates = await findCandidates(lat, lng, radiusM, { excludeOwner: opts.excludeOwner });
  return scoreMatches(need, candidates, {
    radiusM,
    limit: Math.min(opts.limit ?? config.defaultMatches, config.maxMatches),
  });
}

/** Saves matches for a need (replacing older ones) so GET /matches/:needId is fast. */
export async function saveMatches(needId: string, matches: ScoredMatch[]): Promise<void> {
  await query(`DELETE FROM find_matches WHERE need_id = $1`, [needId]);
  for (const m of matches) {
    await query(
      `INSERT INTO find_matches (need_id, shop_id, score, reasons) VALUES ($1,$2,$3,$4)
       ON CONFLICT (need_id, shop_id) DO UPDATE SET score = EXCLUDED.score, reasons = EXCLUDED.reasons`,
      [needId, m.candidate.shopId, m.score, JSON.stringify(m.reasons)],
    );
  }
}

/** Public view of a match: no owner id, no exact distance, no contact details. */
export function publicMatch(m: ScoredMatch) {
  return {
    shopId: m.candidate.shopId,
    name: m.candidate.name,
    category: m.candidate.category,
    approxDistanceM: Math.round(m.candidate.distanceM / 100) * 100,
    priceFrom: m.candidate.priceMin,
    score: m.score,
    why: m.reasons.map((r) => r.note),
    aiGenerated: true,
  };
}
