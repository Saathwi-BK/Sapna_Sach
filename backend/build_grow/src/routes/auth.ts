// Features 1, 2, 50, 64 (language), 70 (privacy)
import { randomInt, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { signAccessToken, ACCESS_TTL_SECONDS, type Role } from '../../../shared/src/auth.ts';
import { LANGUAGES, LANGUAGE_CODES } from '../../ai/functions.ts';
import { route, HttpError, bad, sha256, consent, type Deps } from '../lib.ts';
import { refreshShopBadges } from './trust.ts';
import { deleteAccount } from './account.ts';
import { hashPassword, checkPassword, isCommonPassword } from '../passwords.ts';

const phone = z.string().regex(/^\+91[6-9]\d{9}$/, 'Use format +91XXXXXXXXXX');
const otpHash = (d: Deps, p: string, code: string) => createHmac('sha256', d.config.otpSecret).update(`${p}:${code}`).digest('hex');

const email = z.string().trim().toLowerCase().max(254).email('Enter a valid email');
const password = z.string().min(8, 'Use at least 8 characters').max(128).refine(p => !isCommonPassword(p), 'This password is too common. Choose another');
const MAX_FAILED = 5, LOCK_MINUTES = 10;

// Checks a phone OTP once. Throws if wrong or expired.
async function checkOtp(d: Deps, p: string, code: string) {
  const [o] = await d.db.query<{ code_hash: string }>(
    'update build_otps set attempts=attempts+1 where phone=$1 and expires_at>now() and attempts<5 returning code_hash', [p]);
  if (!o || !timingSafeEqual(Buffer.from(o.code_hash), Buffer.from(otpHash(d, p, code))))
    throw new HttpError(401, 'invalid_code', 'Wrong or expired code');
  // Expire the code but keep the row, so the send limit still applies.
  await d.db.query('update build_otps set expires_at=now() where phone=$1', [p]);
}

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
    handler: async ({ deps, user, body }) => {
      await deps.db.query('update build_users set language=$2 where id=$1', [user.id, body.language]);
      await deps.db.query(`insert into build_docs (user_id,kind,data) values ($1,'setup','{"languageChosen":true}')
        on conflict (user_id,kind) do update set data=build_docs.data || '{"languageChosen":true}', updated_at=now()`, [user.id]);
      return body;
    } }),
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
      // Local test only (no SMS provider): hand the code back so the screen can show it.
      if (deps.config.showDevCodes && !deps.config.production && deps.config.smsProvider === 'console') {
        return { sent: false, expiresInSeconds: 300, devCode: code };
      }
      return { sent: true, expiresInSeconds: 300 };
    } }),
  route({ method: 'post', path: '/auth/otp/verify', features: [2, 50], auth: 'none', summary: 'Verify OTP and sign in', body: z.object({ phone, code: z.string().regex(/^\d{6}$/) }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      await checkOtp(deps, body.phone, body.code);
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
  route({ method: 'post', path: '/auth/email/signup', features: [2], auth: 'none', summary: 'Create an account with email and password (one account per email)',
    body: z.object({ email, password, name: z.string().trim().min(1).max(80).optional() }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      // Emails are not verified, so an email account is never made admin (admins sign in by phone OTP).
      const [u] = await deps.db.query<{ id: string; role: Role }>(
        `insert into build_users (email,password_hash,name,role) values ($1,$2,$3,'user') on conflict do nothing returning id, role`,
        [body.email, await hashPassword(body.password), body.name ?? null]);
      if (!u) throw new HttpError(409, 'email_taken', 'This email already has an account. Please sign in.');
      return session(deps, u);
    } }),
  route({ method: 'post', path: '/auth/email/signin', features: [2], auth: 'none', summary: `Sign in with email and password (${MAX_FAILED} wrong tries lock it for ${LOCK_MINUTES} minutes)`,
    body: z.object({ email, password: z.string().max(128) }), sample: sessionSample,
    handler: async ({ deps, body }) => {
      const [u] = await deps.db.query<{ id: string; role: Role; password_hash: string | null; locked: boolean }>(
        'select id, role, password_hash, coalesce(locked_until > now(), false) as locked from build_users where lower(email)=$1', [body.email]);
      if (u?.locked) throw new HttpError(429, 'locked', `Too many wrong tries. Please wait ${LOCK_MINUTES} minutes.`);
      if (!(await checkPassword(body.password, u?.password_hash ?? null))) {
        if (u) await deps.db.query(`update build_users set
          locked_until = case when failed_logins+1 >= $2 then now() + make_interval(mins => $3) else locked_until end,
          failed_logins = case when failed_logins+1 >= $2 then 0 else failed_logins+1 end where id=$1`, [u.id, MAX_FAILED, LOCK_MINUTES]);
        throw new HttpError(401, 'wrong_login', 'Email or password is wrong');
      }
      await deps.db.query('update build_users set failed_logins=0, locked_until=null where id=$1', [u!.id]);
      return session(deps, { id: u!.id, role: u!.role });
    } }),
  route({ method: 'post', path: '/me/email-login', features: [2], summary: 'Add email and password sign-in to my account (for phone or Google accounts)',
    body: z.object({ email, password }), sample: { ok: true },
    handler: async ({ deps, user, body }) => {
      const [me] = await deps.db.query<{ email: string | null }>('select email from build_users where id=$1', [user.id]);
      if (me?.email) throw bad('This account already has an email. Use change password instead');
      const [taken] = await deps.db.query('select 1 from build_users where lower(email)=$1', [body.email]);
      if (taken) throw new HttpError(409, 'email_taken', 'This email already has an account');
      await deps.db.query('update build_users set email=$2, password_hash=$3 where id=$1', [user.id, body.email, await hashPassword(body.password)]);
      return { ok: true };
    } }),
  route({ method: 'post', path: '/me/password', features: [2], summary: 'Change my password (signs out other devices)',
    body: z.object({ currentPassword: z.string().max(128), newPassword: password }), sample: { ok: true },
    handler: async ({ deps, user, body }) => {
      const [me] = await deps.db.query<{ password_hash: string | null }>('select password_hash from build_users where id=$1', [user.id]);
      if (!me?.password_hash || !(await checkPassword(body.currentPassword, me.password_hash))) throw new HttpError(401, 'wrong_login', 'Current password is wrong');
      await deps.db.query('update build_users set password_hash=$2 where id=$1', [user.id, await hashPassword(body.newPassword)]);
      await deps.db.query('delete from build_sessions where user_id=$1', [user.id]);
      return { ok: true };
    } }),
  route({ method: 'post', path: '/me/phone', features: [50], summary: 'Add and verify a phone on my account (get the code from /auth/otp/request first)',
    body: z.object({ phone, code: z.string().regex(/^\d{6}$/) }), sample: { phoneVerified: true },
    handler: async ({ deps, user, body }) => {
      const [other] = await deps.db.query('select 1 from build_users where phone=$1 and id<>$2', [body.phone, user.id]);
      if (other) throw new HttpError(409, 'phone_taken', 'This phone number is already used by another account');
      await checkOtp(deps, body.phone, body.code);
      await deps.db.query('update build_users set phone=$2, phone_verified_at=now() where id=$1', [user.id, body.phone]);
      await refreshShopBadges(deps.db, user.id);
      return { phoneVerified: true };
    } }),
  route({ method: 'put', path: '/me/basics', features: [3, 67], summary: 'Save my name and whether I sell, buy or both', body: z.object({ name: z.string().trim().min(1).max(80), userType: z.enum(['seller', 'buyer', 'both']) }),
    sample: { name: 'Lakshmi', userType: 'seller' },
    handler: async ({ deps, user, body }) => { await deps.db.query('update build_users set name=$2, user_type=$3 where id=$1', [user.id, body.name, body.userType]); return body; } }),
  route({ method: 'put', path: '/me/profile', features: [3, 67], summary: 'Save who I am (beginner, already selling, or buyer) and my profile answers',
    body: z.object({
      name: z.string().trim().min(1).max(80).optional(),
      stage: z.enum(['beginner', 'selling', 'buyer']),
      skill: z.string().trim().max(120).optional(),
      charge: z.string().trim().max(80).optional(),
      challenge: z.string().trim().max(160).optional(),
      city: z.string().trim().max(80).optional(),
    }),
    sample: { stage: 'beginner', skill: 'Baking cakes', city: 'Bengaluru' },
    handler: async ({ deps, user, body }) => {
      const { name, ...profile } = body;
      const userType = body.stage === 'buyer' ? 'buyer' : 'seller';
      await deps.db.query('update build_users set user_type=$2, name=coalesce($3, name) where id=$1', [user.id, userType, name ?? null]);
      await deps.db.query(`insert into build_docs (user_id,kind,data) values ($1,'profile',$2)
        on conflict (user_id,kind) do update set data=build_docs.data || excluded.data, updated_at=now()`, [user.id, JSON.stringify(profile)]);
      return { ...profile, ...(name ? { name } : {}), userType };
    } }),
  route({ method: 'get', path: '/me', features: [2, 50], summary: 'My account', sample: { id: sessionSample.user.id, email: 'lakshmi@example.com', phone: '+919999999999', name: 'Lakshmi', userType: 'seller', language: 'en', role: 'user', phoneVerified: true },
    handler: async ({ deps, user }) => {
      const [u] = await deps.db.query(`select u.id, u.email, u.phone, u.name, u.user_type as "userType", u.language, u.role, u.phone_verified_at is not null as "phoneVerified",
          coalesce(d.data, '{}'::jsonb) as profile
        from build_users u left join build_docs d on d.user_id = u.id and d.kind = 'profile' where u.id=$1`, [user.id]);
      return u;
    } }),
  route({ method: 'post', path: '/me/consents', features: [70], summary: 'Record consent given or withdrawn', body: z.object({ purpose: z.string().max(60), granted: z.boolean() }), sample: { ok: true },
    handler: async ({ deps, user, body }) => { await consent(deps.db, user.id, body.purpose, body.granted); return { ok: true }; } }),
  route({ method: 'delete', path: '/me', features: [70], summary: 'Delete my Part 2 account and data', body: z.object({ confirm: z.literal('DELETE') }), sample: { deleted: true },
    handler: async ({ deps, user }) => { await deleteAccount(deps, user.id); return { deleted: true }; } }),
];
