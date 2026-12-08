// Features 1, 2, 50, 64 (language), 70 (privacy)
import { randomInt, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { signAccessToken, ACCESS_TTL_SECONDS, type Role } from '../../../shared/src/auth.ts';
import { LANGUAGES, LANGUAGE_CODES } from '../../ai/functions.ts';
import { route, HttpError, bad, sha256, consent, type Deps } from '../lib.ts';
import { refreshShopBadges } from './trust.ts';
import { deleteAccount } from './account.ts';

const phone = z.string().regex(/^\+91[6-9]\d{9}$/, 'Use format +91XXXXXXXXXX');
const otpHash = (d: Deps, p: string, code: string) => createHmac('sha256', d.config.otpSecret).update(`${p}:${code}`).digest('hex');

async function session(d: Deps, user: { id: string; role: Role }) {
  const refreshToken = randomBytes(32).toString('hex');
  await d.db.query(`insert into build_sessions (token_hash,user_id,expires_at) values ($1,$2, now() + interval '30 days')`, [sha256(refreshToken), user.id]);
  return { accessToken: signAccessToken(user, d.config.jwtSecret), refreshToken, expiresIn: ACCESS_TTL_SECONDS, user: { id: user.id, role: user.role } };
}
async function googleSub(d: Deps, idToken: string) {
  if (!d.config.googleClientId) throw new HttpError(503, 'not_configured', 'Google sign-in is not set up');
  const r = await d.fetch('https://oauth2.googleapis.com/tokeninfo?' + new URLSearchParams({ id_token: idToken }));
  const p: any = r.ok ? await r.json() : null;
  if (!p?.sub || p.aud !== d.config.googleClientId) throw new HttpError(401, 'unauthorized', 'Google sign-in failed');
  return String(p.sub);
}
const sessionSample = { accessToken: 'stub-access-token', refreshToken: 'stub-refresh-token', expiresIn: 3600, user: { id: '00000000-0000-4000-8000-000000000001', role: 'user' } };

export const authRoutes = [
  route({ method: 'get', path: '/languages', features: [1], auth: 'none', summary: 'Supported languages', sample: LANGUAGES, handler: async () => LANGUAGES }),
  route({ method: 'put', path: '/me/language', features: [1, 64], summary: 'Save language choice', body: z.object({ language: z.enum(LANGUAGE_CODES) }), sample: { language: 'kn' },
    handler: async ({ deps, user, body }) => { await deps.db.query('update build_users set language=$2 where id=$1', [user.id, body.language]); return body; } }),
  route({ method: 'post', path: '/auth/otp/request', features: [2, 50], auth: 'none', summary: 'Send a 6-digit OTP (5 min; max 3 per 15 min per number)', body: z.object({ phone }), sample: { sent: true, expiresInSeconds: 300 },
    handler: async ({ deps, body }) => {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      // One atomic statement, so parallel requests cannot pass the limit.
      const rows = await deps.db.query(`
        insert into build_otps (phone,code_hash,expires_at) values ($1,$2, now() + interval '5 minutes')
        on conflict (phone) do update set code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0,
          sent_count = case when build_otps.window_start < now() - interval '15 minutes' then 1 else build_otps.sent_count+1 end,
          window_start = case when build_otps.window_start < now() - interval '15 minutes' then now() else build_otps.window_start end
        where build_otps.window_start < now() - interval '15 minutes' or build_otps.sent_count < 3
        returning phone`, [body.phone, otpHash(deps, body.phone, code)]);
      if (!rows.length) throw new HttpError(429, 'too_many_requests', 'Too many codes requested. Please wait 15 minutes.');
      await deps.sms.send(body.phone, `Your Sapna Sach code is ${code}. Do not share it.`);
      return { sent: true, expiresInSeconds: 300 };
    } }),
  route({ method: 'post', path: '/auth/otp/verify', features: [2, 50], auth: 'none', summary: 'Verify OTP and sign in', body: z.object({ phone, code: z.string().regex(/^\d{6}$/) }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      const [o] = await deps.db.query<{ code_hash: string }>(
        'update build_otps set attempts=attempts+1 where phone=$1 and expires_at>now() and attempts<5 returning code_hash', [body.phone]);
      if (!o || !timingSafeEqual(Buffer.from(o.code_hash), Buffer.from(otpHash(deps, body.phone, body.code))))
        throw new HttpError(401, 'invalid_code', 'Wrong or expired code');
      // Expire the code but keep the row, so the send limit still applies.
      await deps.db.query('update build_otps set expires_at=now() where phone=$1', [body.phone]);
      const role: Role = deps.config.adminPhones.includes(body.phone) ? 'admin' : 'user';
      const [u] = await deps.db.query<{ id: string; role: Role }>(
        `insert into build_users (phone,role,phone_verified_at) values ($1,$2,now())
         on conflict (phone) do update set role=excluded.role, phone_verified_at=now() returning id, role`, [body.phone, role]);
      await refreshShopBadges(deps.db, u.id);
      return session(deps, u);
    } }),
  route({ method: 'post', path: '/auth/refresh', features: [2], auth: 'none', summary: 'Exchange a refresh token (single use)', body: z.object({ refreshToken: z.string().min(10).max(200) }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      const [s] = await deps.db.query<{ user_id: string }>('delete from build_sessions where token_hash=$1 and expires_at>now() returning user_id', [sha256(body.refreshToken)]);
      if (!s) throw new HttpError(401, 'unauthorized', 'Please sign in again');
      const [u] = await deps.db.query<{ id: string; role: Role }>('select id, role from build_users where id=$1', [s.user_id]);
      return session(deps, u);
    } }),
  route({ method: 'post', path: '/auth/logout', features: [2], summary: 'Sign out everywhere (access token lasts up to 1 hour)', sample: { ok: true },
    handler: async ({ deps, user }) => { await deps.db.query('delete from build_sessions where user_id=$1', [user.id]); return { ok: true }; } }),
  route({ method: 'post', path: '/auth/google/link', features: [2], summary: 'Optional: link Google to a phone account', body: z.object({ idToken: z.string().max(4000) }), sample: { linked: true },
    handler: async ({ deps, user, body }) => {
      const sub = await googleSub(deps, body.idToken);
      const [other] = await deps.db.query('select 1 from build_users where google_sub=$1 and id<>$2', [sub, user.id]);
      if (other) throw new HttpError(409, 'conflict', 'This Google account is already linked');
      await deps.db.query('update build_users set google_sub=$2 where id=$1', [user.id, sub]);
      return { linked: true };
    } }),
  route({ method: 'post', path: '/auth/google', features: [2], auth: 'none', summary: 'Sign in with a linked Google account', body: z.object({ idToken: z.string().max(4000) }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      const [u] = await deps.db.query<{ id: string; role: Role }>('select id, role from build_users where google_sub=$1', [await googleSub(deps, body.idToken)]);
      if (!u) throw new HttpError(404, 'not_linked', 'Sign in with your phone first, then link Google');
      return session(deps, u);
    } }),
  route({ method: 'get', path: '/me', features: [2, 50], summary: 'My account', sample: { id: sessionSample.user.id, phone: '+919999999999', language: 'en', role: 'user', phoneVerified: true },
    handler: async ({ deps, user }) => {
      const [u] = await deps.db.query('select id, phone, language, role, phone_verified_at is not null as "phoneVerified" from build_users where id=$1', [user.id]);
      return u;
    } }),
  route({ method: 'post', path: '/me/consents', features: [70], summary: 'Record consent given or withdrawn', body: z.object({ purpose: z.string().max(60), granted: z.boolean() }), sample: { ok: true },
    handler: async ({ deps, user, body }) => { await consent(deps.db, user.id, body.purpose, body.granted); return { ok: true }; } }),
  route({ method: 'delete', path: '/me', features: [70], summary: 'Delete my Part 2 account and data', body: z.object({ confirm: z.literal('DELETE') }), sample: { deleted: true },
    handler: async ({ deps, user }) => { await deleteAccount(deps, user.id); return { deleted: true }; } }),
];
