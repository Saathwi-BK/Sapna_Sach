// Feature 67 (one next step at a time): step-by-step profile setup after sign-up.
// Each step is "done" when its data exists, so the app can resume where the person stopped.
import { z } from 'zod';
import type { Db } from '../../../shared/src/db.ts';
import { route, bad, notFound, getDoc, putDoc, myShop } from '../lib.ts';

interface Step { key: string; title: string; optional: boolean; api: string; forSellers: boolean }
// In order. "api" tells Part 1 which route fills the step.
export const SETUP_STEPS: Step[] = [
  { key: 'language', title: 'Pick your language', optional: false, api: 'PUT /me/language', forSellers: false },
  { key: 'basics', title: 'Your name and whether you sell or buy', optional: false, api: 'PUT /me/basics', forSellers: false },
  { key: 'skills', title: 'Tell us your skill', optional: true, api: 'POST /profile/extract then PUT /profile', forSellers: true },
  { key: 'shop', title: 'Make your shop', optional: false, api: 'POST /shop/draft then PUT /shop', forSellers: true },
  { key: 'area', title: 'Your area (only the approximate area is shown)', optional: true, api: 'PUT /shop/location', forSellers: true },
  { key: 'payment', title: 'UPI and delivery details', optional: true, api: 'PUT /payment-details', forSellers: true },
  { key: 'phone', title: 'Verify your phone number', optional: true, api: 'POST /auth/otp/request then POST /me/phone', forSellers: false },
  { key: 'verification', title: 'Show your work to get a badge', optional: true, api: 'POST /verification/live-work', forSellers: true },
];

export async function setupStatus(db: Db, userId: string) {
  const [u] = await db.query<{ name: string | null; user_type: string | null; phone_verified_at: string | null }>(
    'select name, user_type, phone_verified_at from build_users where id=$1', [userId]);
  if (!u) throw notFound('Account');
  const setup = (await getDoc<{ languageChosen?: boolean; skipped?: string[] }>(db, userId, 'setup')) ?? {};
  const [loc] = await db.query('select 1 from build_private_locations where user_id=$1', [userId]);
  const [ver] = await db.query(`select 1 from build_verifications where user_id=$1 and type='live_work' and status<>'rejected'`, [userId]);
  const done: Record<string, boolean> = {
    language: !!setup.languageChosen,
    basics: !!u.name && !!u.user_type,
    skills: !!(await getDoc(db, userId, 'profile')),
    shop: !!(await myShop(db, userId)),
    area: !!loc,
    payment: !!(await getDoc(db, userId, 'payment')),
    phone: !!u.phone_verified_at,
    verification: !!ver,
  };
  // Buyers only see the steps that apply to them. Until they choose, show all.
  const seller = u.user_type !== 'buyer';
  const skipped = new Set(setup.skipped ?? []);
  const steps = SETUP_STEPS.filter(s => seller || !s.forSellers).map(s => ({
    key: s.key, title: s.title, optional: s.optional, api: s.api, done: done[s.key], skipped: !done[s.key] && skipped.has(s.key),
  }));
  const finished = steps.filter(s => s.done).length;
  const next = steps.find(s => !s.done && !s.skipped) ?? null;
  return { steps, nextStep: next?.key ?? null, percent: Math.round((finished / steps.length) * 100), complete: steps.every(s => s.done || s.optional) };
}

const statusSample = {
  steps: SETUP_STEPS.map((s, i) => ({ key: s.key, title: s.title, optional: s.optional, api: s.api, done: i < 2, skipped: false })),
  nextStep: 'skills', percent: 25, complete: false,
};

export const setupRoutes = [
  route({ method: 'get', path: '/me/setup', features: [67], summary: 'Profile setup steps, which are done, and the ONE next step', sample: statusSample,
    handler: async ({ deps, user }) => setupStatus(deps.db, user.id) }),
  route({ method: 'put', path: '/me/setup/:step', features: [67], summary: 'Skip an optional step for now, or bring it back', body: z.object({ skipped: z.boolean() }), sample: statusSample,
    handler: async ({ deps, user, params, body }) => {
      const step = SETUP_STEPS.find(s => s.key === params.step);
      if (!step) throw notFound('Step');
      if (!step.optional && body.skipped) throw bad('This step is needed and cannot be skipped');
      const setup = (await getDoc<{ skipped?: string[] }>(deps.db, user.id, 'setup')) ?? {};
      const skipped = new Set(setup.skipped ?? []);
      if (body.skipped) skipped.add(step.key); else skipped.delete(step.key);
      await putDoc(deps.db, user.id, 'setup', { ...setup, skipped: [...skipped] });
      return setupStatus(deps.db, user.id);
    } }),
];
