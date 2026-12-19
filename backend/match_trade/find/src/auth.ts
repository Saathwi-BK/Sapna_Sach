import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { HttpError } from './http.js';

export type Role = 'buyer' | 'seller' | 'admin';

export interface AuthUser {
  id: string;
  role: Role;
  /** Set for sellers: the shop they own (from the Part 2 login token). */
  shopId?: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

/** Verifies the shared login token: HS256, claims `sub`, `role` and optional `shopId`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(new HttpError(401, 'missing_token'));
  try {
    const p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    if (typeof p.sub !== 'string') throw new Error('no sub');
    const role: Role = p.role === 'seller' || p.role === 'admin' ? p.role : 'buyer';
    req.user = { id: p.sub, role, shopId: typeof p.shopId === 'string' ? p.shopId : undefined };
    next();
  } catch {
    next(new HttpError(401, 'invalid_token'));
  }
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'missing_token');
  return req.user;
}

export function requireSeller(req: Request): AuthUser & { shopId: string } {
  const u = currentUser(req);
  if (u.role !== 'seller' || !u.shopId) throw new HttpError(403, 'seller_only');
  return { ...u, shopId: u.shopId };
}
