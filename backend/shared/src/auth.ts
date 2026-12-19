// SHARED ITEM 1: login token. Written by Part 2, only read by Part 3.
// HS256 JWT. Claims: sub = user id, role = "user" | "admin".
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';

export type Role = 'user' | 'admin';
export interface AuthUser { id: string; role: Role }

const ISSUER = 'sapna-sach';
export const ACCESS_TTL_SECONDS = 3600;

export function signAccessToken(user: AuthUser, secret: string): string {
  return jwt.sign({ role: user.role }, secret, {
    algorithm: 'HS256', subject: user.id, issuer: ISSUER, expiresIn: ACCESS_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string, secret: string): AuthUser | null {
  try {
    const p = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER }) as jwt.JwtPayload;
    if (!p.sub || (p.role !== 'user' && p.role !== 'admin')) return null;
    return { id: p.sub, role: p.role };
  } catch {
    return null;
  }
}

export function requireAuth(secret: string, role?: Role) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const user = token ? verifyAccessToken(token, secret) : null;
    if (!user) return void res.status(401).json({ error: { code: 'unauthorized', message: 'Please sign in' } });
    if (role && user.role !== role) return void res.status(403).json({ error: { code: 'forbidden', message: 'Not allowed' } });
    res.locals.user = user;
    next();
  };
}
