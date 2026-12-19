import { randomUUID, createHash } from 'node:crypto';
import type { z } from 'zod';
import type { Db } from '../../shared/src/db.ts';
import type { AuthUser } from '../../shared/src/auth.ts';
import type { Config } from './config.ts';
import type { Ai } from '../ai/functions.ts';
import type { Push, Sms, Storage } from './providers.ts';

export interface Deps { config: Config; db: Db; ai: Ai; sms: Sms; storage: Storage; fetch: typeof fetch; push: Push }
export interface Upload { buffer: Buffer; mimetype: string }
export interface Ctx { deps: Deps; user: AuthUser; body: any; params: Record<string, string>; query: Record<string, any>; file?: Upload }

export class HttpError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}
export const notFound = (what = 'Item') => new HttpError(404, 'not_found', `${what} not found`);
export const bad = (message: string) => new HttpError(400, 'bad_request', message);

export interface Route {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  features: number[];
  summary: string;
  auth: 'none' | 'user' | 'admin';
  body?: z.ZodTypeAny;
  upload?: { kinds: ('image' | 'video' | 'audio' | 'pdf')[]; required: boolean };
  sample: unknown;
  handler: (c: Ctx) => Promise<unknown>;
}
export const route = (r: Omit<Route, 'auth'> & { auth?: Route['auth'] }): Route => ({ auth: 'user', ...r });

// Check the file's real type from its first bytes, not what the client claims.
export function sniff(b: Buffer): { kind: 'image' | 'video' | 'audio' | 'pdf'; mime: string; ext: string } | null {
  const at = (i: number, s: string) => b.subarray(i, i + s.length).toString('latin1') === s;
  if (at(0, '\xff\xd8\xff')) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (at(0, '\x89PNG')) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (at(0, 'RIFF') && at(8, 'WEBP')) return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (at(0, 'RIFF') && at(8, 'WAVE')) return { kind: 'audio', mime: 'audio/wav', ext: 'wav' };
  if (at(0, 'OggS')) return { kind: 'audio', mime: 'audio/ogg', ext: 'ogg' };
  if (at(0, 'ID3')) return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' };
  if (at(0, '\x1aE\xdf\xa3')) return { kind: 'video', mime: 'video/webm', ext: 'webm' };
  if (at(4, 'ftypM4A')) return { kind: 'audio', mime: 'audio/mp4', ext: 'm4a' };
  if (at(4, 'ftyp')) return { kind: 'video', mime: 'video/mp4', ext: 'mp4' };
  if (at(0, '%PDF')) return { kind: 'pdf', mime: 'application/pdf', ext: 'pdf' };
  return null;
}
export const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

export async function saveFile(d: Deps, userId: string, purpose: string, data: Buffer, mime: string, ext: string, isPublic: boolean) {
  const path = `${userId}/${randomUUID()}.${ext}`;
  await d.storage.put(path, data, mime, isPublic);
  const [row] = await d.db.query<{ id: string }>(
    'insert into build_files (user_id,purpose,path,mime,public,sha256) values ($1,$2,$3,$4,$5,$6) returning id',
    [userId, purpose, path, mime, isPublic, sha256(data)]);
  return { id: row.id, url: await d.storage.url(path, isPublic) };
}

export async function getDoc<T = any>(db: Db, userId: string, kind: string): Promise<T | null> {
  const [r] = await db.query<{ data: T }>('select data from build_docs where user_id=$1 and kind=$2', [userId, kind]);
  return r?.data ?? null;
}
export async function putDoc(db: Db, userId: string, kind: string, data: object) {
  await db.query(`insert into build_docs (user_id,kind,data) values ($1,$2,$3)
    on conflict (user_id,kind) do update set data=excluded.data, updated_at=now()`, [userId, kind, JSON.stringify(data)]);
  return data;
}
export async function addItem(db: Db, userId: string, kind: string, data: object) {
  const [r] = await db.query('insert into build_items (user_id,kind,data) values ($1,$2,$3) returning id, data, created_at', [userId, kind, JSON.stringify(data)]);
  return r;
}
export const listItems = (db: Db, userId: string, kind: string, limit = 50) =>
  db.query('select id, data, created_at from build_items where user_id=$1 and kind=$2 order by created_at desc limit $3', [userId, kind, limit]);

export async function userLanguage(db: Db, userId: string): Promise<string> {
  const [u] = await db.query<{ language: string }>('select language from build_users where id=$1', [userId]);
  if (!u) throw new HttpError(401, 'unauthorized', 'Please sign in');
  return u.language;
}
export async function myShop(db: Db, userId: string) {
  const [s] = await db.query(`select * from shops where "ownerId"=$1 and status<>'deleted'`, [userId]);
  return s ?? null;
}
export async function trustedList(db: Db) {
  return db.query<{ id: string; kind: string; title: string; url: string; description: string; tags: string[]; last_checked_at: string | null }>(
    'select id,kind,title,url,description,tags,last_checked_at from build_trusted_sources where active and last_check_ok is distinct from false and last_checked_at is not null order by title');
}
export async function consent(db: Db, userId: string, purpose: string, granted: boolean) {
  await db.query('insert into build_consents (user_id,purpose,granted) values ($1,$2,$3)', [userId, purpose, granted]);
}
