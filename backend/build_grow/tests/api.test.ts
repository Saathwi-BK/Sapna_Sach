import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { PGlite } from '@electric-sql/pglite';
import { loadConfig } from '../src/config.ts';
import { makeDeps } from '../src/deps.ts';
import { createApp } from '../src/app.ts';
import { memoryStorage } from '../src/providers.ts';
import { routes } from '../src/routes/index.ts';
import { runJobs } from '../src/jobs.ts';
import { maskPersonalData } from '../ai/mask.ts';
import { cleanReply } from '../ai/guard.ts';
import { renderPoster } from '../ai/poster.ts';
import { geminiLlm } from '../ai/gemini.ts';
import { verifyAccessToken } from '../../shared/src/auth.ts';
import type { Db } from '../../shared/src/db.ts';

const secrets = { AUTH_JWT_SECRET: 'j'.repeat(40), OTP_SECRET: 'o'.repeat(40), ADMIN_PHONES: '+919000000000' };
const config = loadConfig(secrets);
const pg = new PGlite();
const db: Db = { query: async (s, p) => (await pg.query(s, p as any[])).rows as any[] };
const sent: Record<string, string> = {};
const storage = memoryStorage();
const deps = makeDeps(config, db, { send: async (p, m) => { sent[p] = m.match(/\d{6}/)![0]; } }, storage, undefined,
  (async () => new Response('ok', { status: 200 })) as any);
// A fresh app per block keeps per-minute IP limits out of the way.
let app = createApp(deps);
const PNG = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(64, 1)]);
const WAV = Buffer.from('RIFF0000WAVEfmt ' + '0'.repeat(40));

beforeAll(async () => {
  for (const f of ['../../shared/migrations/001_shared.sql', '../migrations/001_build.sql'])
    await pg.exec(readFileSync(new URL(f, import.meta.url), 'utf8'));
}, 60_000);

async function login(phone: string) {
  await request(app).post('/api/build/auth/otp/request').send({ phone }).expect(200);
  const r = await request(app).post('/api/build/auth/otp/verify').send({ phone, code: sent[phone] }).expect(200);
  return r.body.data;
}
const as = (t: string) => ({
  get: (u: string) => request(app).get('/api/build' + u).set('authorization', `Bearer ${t}`),
  post: (u: string, b?: object) => request(app).post('/api/build' + u).set('authorization', `Bearer ${t}`).send(b),
  put: (u: string, b: object) => request(app).put('/api/build' + u).set('authorization', `Bearer ${t}`).send(b),
  patch: (u: string, b: object) => request(app).patch('/api/build' + u).set('authorization', `Bearer ${t}`).send(b),
  del: (u: string, b?: object) => request(app).delete('/api/build' + u).set('authorization', `Bearer ${t}`).send(b),
  file: (u: string, data: Buffer) => request(app).post('/api/build' + u).set('authorization', `Bearer ${t}`).attach('file', data, 'x'),
});
const ok = async (r: request.Test) => { const x = await r; expect(x.status, JSON.stringify(x.body)).toBe(200); return x.body.data; };

describe('Part 2 API', () => {
  let user: any, admin: any, mentor: any, u: ReturnType<typeof as>, a: ReturnType<typeof as>, m: ReturnType<typeof as>;
  beforeAll(async () => {
    user = await login('+919111111111'); admin = await login('+919000000000'); mentor = await login('+919222222222');
    u = as(user.accessToken); a = as(admin.accessToken); m = as(mentor.accessToken);
  });

  it('issues the shared token and protects routes', async () => {
    expect(verifyAccessToken(user.accessToken, secrets.AUTH_JWT_SECRET)).toEqual({ id: user.user.id, role: 'user' });
    await request(app).get('/api/build/me').expect(401);
    await u.get('/admin/verifications').expect(403);
    await ok(request(app).post('/api/build/auth/refresh').send({ refreshToken: user.refreshToken }));
    await request(app).post('/api/build/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
  });

  it('limits OTP sends and guesses, and codes work once', async () => {
    app = createApp(deps);
    const phone = '+919333333333';
    for (let i = 0; i < 3; i++) await request(app).post('/api/build/auth/otp/request').send({ phone }).expect(200);
    await request(app).post('/api/build/auth/otp/request').send({ phone }).expect(429);
    const right = sent[phone], wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await request(app).post('/api/build/auth/otp/verify').send({ phone, code: wrong }).expect(401);
    app = createApp(deps);
    await request(app).post('/api/build/auth/otp/verify').send({ phone, code: right }).expect(401);
    await request(app).post('/api/build/auth/otp/verify').send({ phone: '+919111111111', code: sent['+919111111111'] }).expect(401);
    app = createApp(deps);
  });

  it('creates a shop, hides exact location and phone numbers', async () => {
    await ok(u.put('/me/language', { language: 'kn' }));
    await ok(u.post('/profile/extract', { text: 'I make pickles' }));
    await ok(u.put('/profile', { skills: ['cooking'], work: 'pickles', prices: [], problems: [] }));
    await ok(u.put('/business-profile', { businessName: 'Home Pickles', category: 'food', yearsRunning: 2, about: '' }));
    await ok(u.file('/shop/draft', PNG));
    await ok(u.put('/shop/location', { lat: 12.9716234, lng: 77.5945627, areaName: 'Jayanagar 4th Block, Bengaluru' }));
    await u.put('/shop/location', { lat: 12.9, lng: 77.5, areaName: '221 MG Road' }).expect(400);
    const shop = await ok(u.put('/shop', { name: 'Home Pickles', category: 'food', description: 'Call 98765 43210', languages: ['kn'], status: 'published' }));
    expect(shop).toMatchObject({ approxLat: 12.975, approxLng: 77.595, verificationLevel: 1 });
    expect(shop.description).toBe('Call [phone hidden]');
    await ok(u.post('/shop/listings', { title: 'Mango pickle', category: 'food', price: 150 }));
    await ok(u.put('/payment-details', { upiId: '9111111111@upi', showUpi: true }));
    const photo = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).jpeg()
      .withExif({ IFD0: { Copyright: 'secret-location' } }).toBuffer();
    expect(photo.includes('secret-location')).toBe(true);
    await ok(u.file('/uploads/image', photo));
    expect([...storage.files.values()].at(-1)!.includes('secret-location')).toBe(false);
    await u.file('/uploads/image', PNG).expect(400);
    const { slug } = await ok(u.put('/shop/page', { headline: 'Pickles', about: 'Home made', services: [] }));
    const hidden = await ok(request(app).get(`/api/build/public/shops/${slug}`));
    expect(JSON.stringify(hidden)).not.toMatch(/9111111111|12\.9716|ownerId/);
    await ok(u.put('/shop/page', { headline: 'Pickles', about: 'Home made', services: [], showContact: true }));
    const shown = await ok(request(app).get(`/api/build/public/shops/${slug}`));
    expect(shown.contact.call).toBe('tel:+919111111111');
    expect((await ok(u.get('/shop/page/stats'))).views).toBe(2);
  });

  it('only offers admin-checked trusted sources', async () => {
    expect(await ok(u.get('/trusted-sources'))).toEqual([]);
    const [first] = await ok(a.get('/admin/trusted-sources'));
    await ok(a.post(`/admin/trusted-sources/${first.id}/check`, { confirmedByAdmin: true, active: true }));
    const plan = await ok(u.post('/start-plan', { idea: 'pickles', budgetInr: 5000, city: 'Bengaluru' }));
    expect(plan.sources.map((s: any) => s.id)).toEqual([first.id]);
  });

  it('runs quiz, progress, reminders and lessons', async () => {
    app = createApp(deps);
    expect((await ok(u.post('/quiz', { skills: ['cooking'], budgetInr: 5000, hoursPerWeek: 20, city: 'Mysuru' }))).ideas).toHaveLength(3);
    await ok(u.patch('/progress/step-1', { status: 'doing', remindAt: '2020-01-01T00:00:00Z' }));
    await runJobs(db); await runJobs(db);
    expect(await ok(u.get('/notifications'))).toHaveLength(1);
    await ok(u.patch('/progress/step-1', { status: 'done' }));
    expect((await ok(u.get('/progress'))).percent).toBe(33);
    expect((await ok(u.get('/next-step'))).stepKey).toBe('step-2');
    expect((await ok(u.post('/lessons', { topic: 'pricing' }))).sample).toBe(true);
  });

  it('keeps mentor chat private and requires verification', async () => {
    await ok(m.put('/mentors/me', { name: 'Lakshmi', skills: ['cooking'], languages: ['kn'] }));
    expect(await ok(u.get('/mentors/matches'))).toEqual([]);
    const [p] = await ok(a.get('/admin/mentors'));
    await ok(a.post(`/admin/mentors/${p.id}`, { verified: true }));
    const [match] = await ok(u.get('/mentors/matches'));
    const req = await ok(u.post(`/mentors/${match.id}/requests`, { message: 'Please help' }));
    await u.patch(`/mentor-requests/${req.id}`, { status: 'accepted' }).expect(404);
    await ok(m.patch(`/mentor-requests/${req.id}`, { status: 'accepted' }));
    await ok(u.post(`/mentor-requests/${req.id}/messages`, { body: 'My number is 9111111111' }));
    expect((await ok(m.get(`/mentor-requests/${req.id}/messages`)))[0].body).toBe('My number is [phone hidden]');
    await a.get(`/mentor-requests/${req.id}/messages`).expect(404);
  });

  it('runs ads, festivals, social, assistant, cost, score and coach', async () => {
    app = createApp(deps);
    await ok(u.put('/brand-kit', { name: 'Home <Pickles>', colours: ['#000000', '#ffffff', '#ff0000'], story: '' }));
    await ok(u.post('/brand-kit/generate', { about: 'pickles' }));
    await ok(u.post('/ads', { product: 'Mango pickle' }));
    await ok(a.put('/admin/festivals', { name: 'Test fest', date: '2099-01-10' }));
    const [f] = await ok(u.get('/festivals'));
    await ok(u.post(`/festivals/${f.id}/offers`));
    await ok(u.post(`/festivals/${f.id}/remind`, { daysBefore: 7 }));
    await ok(u.put('/social/guides/instagram', { done: ['s1'] }));
    await ok(u.post('/social/text', { platform: 'instagram' }));
    const post = await ok(u.post('/social/posts', { platform: 'instagram', topic: 'pickle', scheduledAt: '2099-01-01T10:00:00Z' }));
    expect((await ok(u.post(`/social/posts/${post.id}/approve`))).willAutoPost).toBe(false);
    await ok(u.post('/assistant/chat', { message: 'How do I price?' }));
    const c = await ok(u.post('/cost-calculator', { product: 'pickle', materials: [{ name: 'mango', cost: 500 }], labourHours: 2, hourlyRate: 100, units: 10, marginPercent: 30 }));
    expect(c).toMatchObject({ totalCost: 700, costPerUnit: 70, suggestedPricePerUnit: 91 });
    const before = await ok(u.get('/health-score'));
    expect(before.hasActivityData).toBe(false);
    const [s] = await db.query('select id from shops where "ownerId"=$1', [user.user.id]);
    await db.query('insert into shop_stats ("shopId","responseTimeAvg","ratingAvg","reviewCount") values ($1,30,5,12)', [s.id]);
    expect((await ok(u.get('/health-score'))).hasActivityData).toBe(true);
    await ok(u.post('/coach/tips'));
    const [g] = await ok(u.get('/coach/goals'));
    await ok(u.patch(`/coach/goals/${g.id}`, { done: true }));
    await ok(u.put('/coach/weekly', { enabled: true }));
  });

  it('grants badges only after human review', async () => {
    app = createApp(deps);
    const { code } = await ok(u.post('/verification/live-work/challenge'));
    await ok(u.file('/verification/live-work', PNG).field('code', code).field('claimedWork', 'pickles'));
    await u.file('/verification/live-work', PNG).field('code', code).field('claimedWork', 'pickles').expect(400);
    expect((await ok(u.get('/verification'))).verificationLevel).toBe(1);
    const [v] = await ok(a.get('/admin/verifications'));
    expect((await ok(a.post(`/admin/verifications/${v.id}`, { approve: true }))).verificationLevel).toBe(2);
    await ok(u.file('/verification/business/read', PNG).field('docType', 'fssai'));
    await ok(u.file('/verification/business', PNG).field('docType', 'fssai').field('registrationNumber', '12345678').field('businessName', 'Home Pickles'));
    await u.post('/verification/id', { consent: true }).expect(503);
  });

  it('handles voice, uploads, and stories with consent', async () => {
    await ok(u.file('/speech/transcribe', WAV));
    expect((await ok(u.post('/speech/speak', { text: 'hello' }))).audioBase64.length).toBeGreaterThan(40);
    await u.file('/uploads/image', Buffer.from('<script>alert(1)</script>')).expect(415);
    await u.post('/stories', { title: 'Mine', body: 'A long enough story', consentToPublish: false }).expect(400);
    const s = await ok(u.post('/stories', { title: 'Mine', body: 'A long enough story', consentToPublish: true }));
    expect(await ok(u.get('/spotlight'))).toEqual([]);
    await ok(a.post(`/admin/stories/${s.id}`, { approved: true }));
    expect(await ok(u.get('/spotlight'))).toHaveLength(1);
    await ok(a.put('/admin/ui-texts/en', { texts: { 'home.title': 'Home' } }));
    expect(await ok(u.get('/ui-texts/en'))).toEqual({ 'home.title': 'Home' });
  });

  it('logs AI actions and deletes account data', async () => {
    expect((await db.query('select count(*)::int n from build_ai_logs'))[0].n).toBeGreaterThan(10);
    await ok(u.del('/me', { confirm: 'DELETE' }));
    const [s] = await db.query('select * from shops where "ownerId"=$1', [user.user.id]);
    expect(s).toMatchObject({ status: 'deleted', approxLat: null, description: '' });
    for (const t of ['build_private_locations', 'build_files', 'build_docs']) expect(await db.query(`select 1 from ${t}`)).toEqual([]);
    expect(storage.files.size).toBe(0);
    await u.put('/shop', { name: 'Back again', category: 'food', languages: ['kn'] }).expect(401);
    expect((await db.query('select status from shops where "ownerId"=$1', [user.user.id]))[0].status).toBe('deleted');
  });

  it('turns on row level security everywhere', async () => {
    expect(await db.query(`select relname from pg_class c join pg_namespace n on n.oid=relnamespace where nspname='public' and relkind='r' and not relrowsecurity`)).toEqual([]);
  });
});

describe('safety helpers', () => {
  it('masks phone, Aadhaar and email, including Indian digits', () => {
    expect(maskPersonalData('+91 9876543210, 1234 5678 9012, a@b.com, ९८७६५४३२१०')).not.toMatch(/\d{4}|a@b|९८७/);
    expect(maskPersonalData('Pickle costs 150 rupees')).toBe('Pickle costs 150 rupees');
  });
  it('removes income promises and untrusted links', () => {
    const out = cleanReply('Guaranteed income! See http://evil.example/x and fake-scheme.gov.in or https://www.gst.gov.in', ['https://www.gst.gov.in']);
    expect(out).not.toMatch(/Guaranteed income|evil|fake-scheme/);
    expect(out).toContain('https://www.gst.gov.in');
  });
  it('escapes poster text', () => {
    expect(renderPoster({ headline: '<script>', text: '&', shopName: '"x"', template: 'bold' })).not.toContain('<script>');
  });
  it('builds Gemini requests and reads replies', async () => {
    let seen: any;
    const llm = geminiLlm('k', 'gemini-3.8-flash', 'tts', (async (url: string, o: any) => { seen = { url, ...o }; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] })); }) as any);
    expect(await llm.json('sys', 'hi')).toEqual({ a: 1 });
    expect(seen.url).toContain('gemini-3.8-flash:generateContent');
    expect(seen.url).not.toContain('key=');
  });
});

describe('stub mode', () => {
  it('answers every route with its sample and no database', async () => {
    const stubDeps = makeDeps(loadConfig({ STUB_MODE: 'true' }), { query: async () => { throw new Error('no db'); } }, { send: async () => {} }, memoryStorage());
    for (const r of routes) {
      const s = createApp(stubDeps, [r]);
      const res = await request(s)[r.method]('/api/build' + r.path.replace(/:\w+/g, 'x'));
      expect(res.body).toEqual({ data: r.sample, stub: true });
    }
  }, 60_000);
  it('is refused in production, as are missing secrets', () => {
    expect(() => loadConfig({ STUB_MODE: 'true', NODE_ENV: 'production' })).toThrow();
    expect(() => loadConfig({ ...secrets, NODE_ENV: 'production' })).toThrow(/GEMINI_API_KEY/);
  });
});
