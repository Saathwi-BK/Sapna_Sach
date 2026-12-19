import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { queryOne } from './db.js';
import { HttpError } from './http.js';

/** "buyer" means any signed-in user; whether they can sell is decided by owning a shop. */
export type Role = 'buyer' | 'seller' | 'admin';

export interface AuthUser {
  id: string;
  role: Role;
  /** Set by requireSeller: the published shop this user owns (shops."ownerId" = id). */
  shopId?: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

/**
 * Verifies the shared Part 2 login token (backend/shared/src/auth.ts): HS256, signed with
 * AUTH_JWT_SECRET, issuer "sapna-sach", claims `sub` (user id) and `role` ("user" or "admin").
 * There is no buyer/seller role and no shopId in the token.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(new HttpError(401, 'missing_token'));
  try {
    const p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: config.jwtIssuer }) as jwt.JwtPayload;
    if (typeof p.sub !== 'string' || !p.sub) throw new Error('no sub');
    if (p.role !== 'user' && p.role !== 'admin') throw new Error('unknown role');
    req.user = { id: p.sub, role: p.role === 'admin' ? 'admin' : 'buyer' };
    next();
  } catch {
    next(new HttpError(401, 'invalid_token'));
  }
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'missing_token');
  return req.user;
}

/** A seller is a user who owns a published shop in Part 2's shops table. */
export async function requireSeller(req: Request): Promise<AuthUser & { shopId: string }> {
  const u = currentUser(req);
  if (!u.shopId) {
    const shop = await queryOne<{ id: string }>(`SELECT id FROM find_shops WHERE owner_id = $1 LIMIT 1`, [u.id]);
    if (!shop) throw new HttpError(403, 'seller_only');
    u.shopId = shop.id;
    if (u.role === 'buyer') u.role = 'seller';
  }
  return { ...u, shopId: u.shopId };
}
