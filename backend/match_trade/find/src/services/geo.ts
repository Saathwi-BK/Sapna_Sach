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
 * SQL fragment: a need with no deal yet in Half B's tables (read only). Half B links a deal to a
 * need through its chat: deal_chats.need_id -> deal_chats.offer_id -> deal_deals.offer_id.
 * A row in deal_deals means the offer was accepted (accepted_at is always set).
 */
export const OPEN_NEED_SQL = `NOT EXISTS (SELECT 1 FROM deal_chats c JOIN deal_deals d ON d.offer_id = c.offer_id WHERE c.need_id = n.id)`;
