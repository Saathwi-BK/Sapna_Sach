import { z } from 'zod';

export const lat = z.coerce.number().min(-90).max(90);
export const lng = z.coerce.number().min(-180).max(180);
export const radiusKm = z.coerce.number().min(0.1).max(50).default(5);

/** Approximate location: rounded to 3 decimals (about 100 m). Exact positions are never stored or returned. */
export const approx = (n: number): number => Math.round(n * 1000) / 1000;

/** SQL fragment for a geography point from two parameter placeholders ($lat, $lng). */
export const pointSql = (latParam: string, lngParam: string): string =>
  `ST_SetSRID(ST_MakePoint(${lngParam}::float8, ${latParam}::float8), 4326)::geography`;

/** Hide the exact distance: round to the nearest 100 m. */
export const roundDistance = (m: number): number => Math.round(m / 100) * 100;

/** Common pagination: small caps on purpose ("match, not catalogue"). */
export const limitParam = (max: number, def: number) => z.coerce.number().int().min(1).max(max).default(def);

/**
 * SQL fragment: a need with no deal yet in Half B's tables (read only). A deal (row in deal_deals,
 * always accepted) counts for this need when its offer was made for it (deal_offers.need_id), or
 * when the offer was sent in a chat opened from this need (deal_chats.need_id).
 */
export const OPEN_NEED_SQL = `NOT EXISTS (
  SELECT 1 FROM deal_deals d JOIN deal_offers o ON o.id = d.offer_id WHERE o.need_id = n.id
  UNION ALL
  SELECT 1 FROM deal_chats c JOIN deal_deals d ON d.offer_id = c.offer_id WHERE c.need_id = n.id)`;
