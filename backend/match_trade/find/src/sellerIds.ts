import type { NextFunction, Request, Response } from 'express';
import { query } from './db.js';

/**
 * Half B (offers, chats, reviews) talks about sellers by their user id, while Half A talks about
 * shops. So the app can go straight from a Half A result to a Half B offer, every object in a
 * Half A response that has a `shopId` also gets `sellerUserId` (shops."ownerId"), looked up in
 * one query per response. Part 2 allows one shop per user, so the two ids always match up.
 */
type Obj = Record<string, unknown>;

function collect(value: unknown, out: Obj[], depth = 0): void {
  if (depth > 6 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const v of value) collect(v, out, depth + 1);
    return;
  }
  const o = value as Obj;
  if (typeof o.shopId === 'string' && o.sellerUserId === undefined) out.push(o);
  for (const v of Object.values(o)) collect(v, out, depth + 1);
}

export async function addSellerUserIds(body: unknown): Promise<void> {
  const objs: Obj[] = [];
  collect(body, objs);
  if (objs.length === 0) return;
  const ids = [...new Set(objs.map((o) => o.shopId as string))];
  const rows = await query<{ id: string; owner_id: string }>(`SELECT id, owner_id FROM find_shops WHERE id = ANY($1)`, [ids]);
  const owner = new Map(rows.map((r) => [r.id, r.owner_id]));
  for (const o of objs) o.sellerUserId = owner.get(o.shopId as string) ?? null;
}

export function sellerUserIds(_req: Request, res: Response, next: NextFunction): void {
  const send = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.statusCode >= 400) return send(body);
    addSellerUserIds(body)
      .catch((e) => console.error('sellerUserId lookup failed:', e))
      .finally(() => send(body));
    return res;
  }) as Response['json'];
  next();
}
