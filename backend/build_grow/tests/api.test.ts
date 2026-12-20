import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { readFileSync, readdirSync } from 'node:fs';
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
import { geminiLlm, type Llm } from '../ai/gemini.ts';
import { createAi, AiLimitError } from '../ai/functions.ts';
import { dailyAiBudget } from '../src/deps.ts';
import { checkRegistrationNumber } from '../src/regnumbers.ts';
import { overpassQuery } from '../src/places.ts';
import { isPushEndpoint, type Push } from '../src/providers.ts';
import { verifyAccessToken } from '../../shared/src/auth.ts';
import { getContactPhone } from '../../shared/src/contact.ts';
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
  for (const dir of ['../../shared/migrations/', '../migrations/'])
    for (const f of readdirSync(new URL(dir, import.meta.url)).filter(f => f.endsWith('.sql')).sort())
      await pg.exec(readFileSync(new URL(dir + f, import.meta.url), 'utf8'));
  // shop_stats belongs to Part 3. Same shape as Part 3's Prisma migration, for tests only.
  await pg.exec(`create table shop_stats (shop_id text primary key, response_time_avg double precision, rating_avg double precision not null default 0,
    review_count int not null default 0, deals_done int not null default 0, offers_received int not null default 0, last_active timestamptz, updated_at timestamptz not null default now());
    alter table shop_stats enable row level security;`);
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
    await u.post(`/social/posts/${post.id}/approve`).expect(404);
    const share = await ok(u.get(`/social/posts/${post.id}/share`));
    expect(share.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(share.steps.length).toBeGreaterThan(0);
    expect((await ok(u.post(`/social/posts/${post.id}/shared`))).status).toBe('shared');
    expect(await db.query(`select 1 from build_reminders where user_id=$1 and message like 'Time to share your Instagram post%' and due_at > '2098-12-31'`, [user.user.id])).toHaveLength(1);
    await ok(u.post('/assistant/chat', { message: 'How do I price?' }));
    const c = await ok(u.post('/cost-calculator', { product: 'pickle', materials: [{ name: 'mango', cost: 500 }], labourHours: 2, hourlyRate: 100, units: 10, marginPercent: 30 }));
    expect(c).toMatchObject({ totalCost: 700, costPerUnit: 70, suggestedPricePerUnit: 91 });
    const before = await ok(u.get('/health-score'));
    expect(before.hasActivityData).toBe(false);
    // Part 3 writes shop_stats under the seller's user id (its "shopId" = shops."ownerId").
    await db.query('insert into shop_stats (shop_id,response_time_avg,rating_avg,review_count) values ($1,30,5,12)', [user.user.id]);
    const after = await ok(u.get('/health-score'));
    expect(after.hasActivityData).toBe(true);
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
    await ok(u.file('/verification/business', PNG).field('docType', 'fssai').field('registrationNumber', '22345678901234').field('businessName', 'Home Pickles'));
    await u.file('/verification/business', PNG).field('docType', 'gst').field('registrationNumber', '27AAPFU0939F1ZA').field('businessName', 'Home Pickles').expect(400);
    expect((await ok(u.post('/verification/business/check-number', { docType: 'gst', registrationNumber: '27aapfu0939f1zv' }))).valid).toBe(true);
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
  it('saves who I am and my profile answers, and returns them with /me', async () => {
    const t = (await login('+919000000311')).accessToken;
    await ok(as(t).put('/me/profile', { name: 'Meena', stage: 'beginner', skill: 'Tailoring', city: 'Mysuru' }));
    await ok(as(t).put('/me/profile', { stage: 'beginner', charge: '₹300 / item' }));
    const me = await ok(as(t).get('/me'));
    expect(me).toMatchObject({ name: 'Meena', userType: 'seller', profile: { stage: 'beginner', skill: 'Tailoring', city: 'Mysuru', charge: '₹300 / item' } });
    await ok(as(t).put('/me/profile', { stage: 'buyer' }));
    expect((await ok(as(t).get('/me'))).userType).toBe('buyer');
    const bad = await as(t).put('/me/profile', { stage: 'boss' });
    expect(bad.status).toBe(400);
  });

  it('lists real places around a point from OpenStreetMap, rounded, nearest first, and cached', async () => {
    const asked: string[] = [];
    const osm = (async (url: string, init: any) => {
      if (String(url).includes('nominatim')) return new Response('down', { status: 503 }); // Nominatim down: Overpass is used
      if (String(url).includes('overpass-api.de')) return new Response('busy', { status: 502 }); // first server busy: next one is tried
      asked.push(String(url) + ' ' + decodeURIComponent(String(init.body)));
      return new Response(JSON.stringify({ elements: [
        { type: 'node', id: 2, lat: 12.99, lon: 77.60, tags: { name: 'Far Bakery', shop: 'bakery' } },
        { type: 'way', id: 1, center: { lat: 12.9721, lon: 77.5951 }, tags: { name: 'Near Cakes', shop: 'pastry', website: 'https://near.example', 'addr:street': 'MG Road' } },
        { type: 'node', id: 3, lat: 12.98, lon: 77.59, tags: { shop: 'bakery' } },
      ] }), { status: 200 });
    }) as any;
    const pdeps = makeDeps(config, db, deps.sms, storage, undefined, osm);
    const t = (await login('+919000000321')).accessToken;
    const papp = createApp(pdeps);
    const call = () => request(papp).post('/api/build/nearby/places').set('authorization', `Bearer ${t}`).send({ lat: 12.97163, lng: 77.59468, radiusKm: 3, category: 'bakery' });
    const r = (await call().expect(200)).body.data;
    expect(r.attribution).toMatch(/OpenStreetMap/);
    expect(r.places.map((p: any) => p.name)).toEqual(['Near Cakes', 'Far Bakery']); // unnamed dropped, nearest first
    expect(r.places[0]).toMatchObject({ kind: 'pastry', website: 'https://near.example', mapUrl: 'https://www.openstreetmap.org/way/1', address: 'MG Road' });
    expect(asked[0]).toContain('around:3000,12.97,77.59'); // exact position never sent
    await call().expect(200);
    expect(asked).toHaveLength(1); // second call served from cache
    expect(overpassQuery([['shop', 'tailor']], 1, 2, 500)).toContain('nwr["shop"="tailor"]["name"](around:500,1,2);');
    const badCat = await request(papp).post('/api/build/nearby/places').set('authorization', `Bearer ${t}`).send({ lat: 1, lng: 2, category: 'rockets' });
    expect(badCat.status).toBe(400);
  });

  it('uses Nominatim first and keeps only real matches of the wanted kind', async () => {
    const urls: string[] = [];
    const nom = (async (url: string) => {
      urls.push(String(url));
      const word = new URL(String(url)).searchParams.get('q');
      const rows = word === 'tailor'
        ? [{ name: 'Lakshmi Tailors', category: 'shop', type: 'tailor', lat: '12.301', lon: '76.651', osm_type: 'node', osm_id: 9, address: { road: 'Sayyaji Rao Road', city: 'Mysuru' }, extratags: { phone: '+91 821 000 0000' } },
           { name: 'Tailor Street', category: 'highway', type: 'residential', lat: '12.302', lon: '76.652', osm_type: 'way', osm_id: 8 }]
        : [];
      return new Response(JSON.stringify(rows), { status: 200 });
    }) as any;
    const t = (await login('+919000000323')).accessToken;
    const papp = createApp(makeDeps(config, db, deps.sms, storage, undefined, nom));
    const r = (await request(papp).post('/api/build/nearby/places').set('authorization', `Bearer ${t}`).send({ lat: 12.3, lng: 76.65, radiusKm: 2, category: 'tailoring' }).expect(200)).body.data;
    expect(r.places).toEqual([expect.objectContaining({ name: 'Lakshmi Tailors', kind: 'tailor', address: 'Sayyaji Rao Road, Mysuru', phone: '+91 821 000 0000', mapUrl: 'https://www.openstreetmap.org/node/9' })]);
    expect(urls.every(u => u.includes('nominatim.openstreetmap.org'))).toBe(true);
    expect(urls.some(u => u.includes('viewbox='))).toBe(true);
  }, 20_000);

  it('searches the internet with sources only when a real model is set, and counts it against the AI limit', async () => {
    const t = (await login('+919000000322')).accessToken;
    // No Gemini key: free Wikipedia search instead. Real articles with links, no written answer.
    const wikiAsked: string[] = [];
    const wiki = (async (url: string) => {
      if (String(url).includes('news.google.com')) return new Response('<rss><channel></channel></rss>', { status: 200 });
      wikiAsked.push(decodeURIComponent(String(url)));
      return new Response(JSON.stringify({ query: { search: [
        { title: 'Mysuru', snippet: 'city' },
        { title: 'Mysore Dasara', snippet: 'The <span class="searchmatch">festival</span> of Mysuru' },
      ] } }), { status: 200 });
    }) as typeof fetch;
    const none = (await request(createApp(makeDeps(config, db, deps.sms, storage, undefined, wiki))).post('/api/build/nearby/search')
      .set('authorization', `Bearer ${t}`).send({ question: 'craft fairs near me', area: 'Mysuru' }).expect(200)).body.data;
    expect(none.provider).toBe('wikipedia');
    expect(none.answer).toBe('');
    expect(none.results).toEqual([{ title: 'Mysore Dasara', url: 'https://en.wikipedia.org/wiki/Mysore_Dasara', snippet: 'The festival of Mysuru', kind: 'wiki' }]);
    expect(wikiAsked[0]).toContain('en.wikipedia.org/w/api.php');
    expect(wikiAsked[0]).toContain('srsearch=Mysuru craft fairs');
    // Key set but Google refuses (bad key): Wikipedia results, with the reason in plain words.
    const badKey: Llm = { model: 'paid', sample: false, async json() { return {}; }, async speak() { return { mime: 'audio/wav', data: Buffer.alloc(1) }; },
      async search() { throw new Error('Gemini m returned 400 API_KEY_INVALID'); } };
    const t2 = (await login('+919000000323')).accessToken;
    const fb = (await request(createApp(makeDeps(config, db, deps.sms, storage, badKey, wiki))).post('/api/build/nearby/search')
      .set('authorization', `Bearer ${t2}`).send({ question: 'craft fairs near me', area: 'Mysuru' }).expect(200)).body.data;
    expect(fb.provider).toBe('wikipedia');
    expect(fb.googleError).toMatch(/key is not valid/);
    // Free key: AI works but Google Search does not. The AI answers only from the Wikipedia articles.
    let given = '';
    const freeKey: Llm = { model: 'free', sample: false, async speak() { return { mime: 'audio/wav', data: Buffer.alloc(1) }; },
      async json(_s, input) { given = input; return { answer: '1. Mysore Dasara, Mysuru, September or October' }; },
      async search() { throw new Error('Gemini m returned 429 RESOURCE_EXHAUSTED'); } };
    const wiki2 = (async (url: string) => String(url).includes('prop=extracts')
      ? new Response(JSON.stringify({ query: { pages: { 1: { title: 'Mysore Dasara', extract: 'Held in September or October in Mysuru.' } } } }), { status: 200 })
      : wiki(url as any)) as typeof fetch;
    const t3 = t2; // reuse: logins per minute are limited
    const fapp = createApp(makeDeps(config, db, deps.sms, storage, freeKey, wiki2));
    const list = (await request(fapp).post('/api/build/nearby/search')
      .set('authorization', `Bearer ${t3}`).send({ question: 'craft fairs near me', area: 'Mysuru' }).expect(200)).body.data;
    expect(list.results[0].title).toBe('Mysore Dasara'); // the list comes first, without waiting for the AI
    expect(list.canSummarise).toBe(true);
    const fr = (await request(fapp).post('/api/build/nearby/summary')
      .set('authorization', `Bearer ${t3}`).send({ question: 'craft fairs near me', area: 'Mysuru', titles: ['Mysore Dasara'] }).expect(200)).body.data;
    expect(fr.answer).toBe('1. Mysore Dasara, Mysuru, September or October');
    expect(fr.label).toMatch(/summarised by AI/i);
    expect(given).toContain('Held in September or October in Mysuru.');
    let seen = '';
    const webLlm: Llm = { model: 'paid', sample: false, async json() { return {}; }, async speak() { return { mime: 'audio/wav', data: Buffer.alloc(1) }; },
      async search(_sys, input) { seen = input; return { text: '1. Dasara crafts fair, Mysuru', sources: [{ title: 'Fair', url: 'https://fair.example' }, { title: 'Dup', url: 'https://fair.example' }, { title: 'Bad', url: 'javascript:alert(1)' }] }; } };
    const sdeps = makeDeps(loadConfig({ ...secrets, AI_DAILY_LIMIT_PER_USER: '1' }), db, deps.sms, storage, webLlm);
    const sapp = createApp(sdeps);
    const go = () => request(sapp).post('/api/build/nearby/search').set('authorization', `Bearer ${t}`).send({ question: 'craft fairs near me, call me on 9876543210', area: 'Mysuru' });
    const r = (await go().expect(200)).body.data;
    expect(r).toMatchObject({ fromInternet: true, answer: '1. Dasara crafts fair, Mysuru' });
    expect(r.sources).toEqual([{ title: 'Fair', url: 'https://fair.example' }]);
    expect(seen).not.toContain('9876543210'); // phone numbers are masked before searching
    expect((await go()).status).toBe(429); // daily AI limit applies
  });

  it('shows phone codes on screen only in local tests, never by default or in production', async () => {
    expect(() => loadConfig({ ...secrets, SHOW_DEV_CODES: 'true', NODE_ENV: 'production' })).toThrow(/SHOW_DEV_CODES/);
    const normal = await request(createApp(deps)).post('/api/build/auth/otp/request').send({ phone: '+919000000301' }).expect(200);
    expect(normal.body.data.devCode).toBeUndefined();
    const local = makeDeps(loadConfig({ ...secrets, SHOW_DEV_CODES: 'true' }), db, deps.sms, storage);
    const shown = await request(createApp(local)).post('/api/build/auth/otp/request').send({ phone: '+919000000302' }).expect(200);
    expect(shown.body.data.devCode).toBe(sent['+919000000302']);
    const withSms = makeDeps(loadConfig({ ...secrets, SHOW_DEV_CODES: 'true', SMS_PROVIDER: 'webhook', SMS_WEBHOOK_URL: 'https://sms.example' }), db, deps.sms, storage);
    const hidden = await request(createApp(withSms)).post('/api/build/auth/otp/request').send({ phone: '+919000000303' }).expect(200);
    expect(hidden.body.data.devCode).toBeUndefined();
  });

  it('is refused in production, as are missing secrets', () => {
    expect(() => loadConfig({ STUB_MODE: 'true', NODE_ENV: 'production' })).toThrow();
    expect(() => loadConfig({ ...secrets, NODE_ENV: 'production' })).toThrow(/GEMINI_API_KEY/);
  });
});

describe('registration number checks (feature 52)', () => {
  it('checks GST check digit and Udyam/FSSAI formats', () => {
    expect(checkRegistrationNumber('gst', '27AAPFU0939F1ZV').valid).toBe(true);
    expect(checkRegistrationNumber('gst', '29AAGCB7383J1Z4').valid).toBe(true);
    expect(checkRegistrationNumber('gst', '27AAPFU0939F1ZA').valid).toBe(false);
    expect(checkRegistrationNumber('gst', '00AAPFU0939F1ZV').valid).toBe(false);
    expect(checkRegistrationNumber('udyam', 'udyam-ka-01-0012345').valid).toBe(true);
    expect(checkRegistrationNumber('udyam', 'UDYAM-KA-1-12345').valid).toBe(false);
    expect(checkRegistrationNumber('fssai', '12345678901234').valid).toBe(true);
    expect(checkRegistrationNumber('fssai', '32345678901234').valid).toBe(false);
    expect(checkRegistrationNumber('licence', 'anything').checked).toBe(false);
  });
});

describe('daily AI limit', () => {
  const paidLlm = (calls: string[]): Llm => ({ model: 'paid', sample: false, async json() { calls.push('json'); return { text: 'hi', language: 'en' }; }, async speak() { calls.push('speak'); return { mime: 'audio/wav', data: Buffer.alloc(1) }; } });
  it('refuses before calling the model once the limit is reached', async () => {
    const calls: string[] = [];
    const ai = createAi(paidLlm(calls), async () => {}, async () => { throw new AiLimitError('limit'); });
    await expect(ai.transcribeSpeech('u', { mime: 'audio/wav', data: WAV }, 'en')).rejects.toBeInstanceOf(AiLimitError);
    await expect(ai.speakText('u', 'hi')).rejects.toBeInstanceOf(AiLimitError);
    expect(calls).toEqual([]);
  });
  it('counts paid calls per user and in total over 24 hours', async () => {
    const [{ id }] = await db.query(`insert into build_users (phone) values ('+919555555555') returning id`);
    for (let i = 0; i < 2; i++) await db.query(`insert into build_ai_logs (user_id,action,model,sample,ok) values ($1,'x','paid',false,true)`, [id]);
    await db.query(`insert into build_ai_logs (user_id,action,model,sample,ok,created_at) values ($1,'x','paid',false,true, now() - interval '2 days')`, [id]);
    await expect(dailyAiBudget(db, 2, 0)(id)).rejects.toBeInstanceOf(AiLimitError);
    await expect(dailyAiBudget(db, 3, 0)(id)).resolves.toBeUndefined();
    await expect(dailyAiBudget(db, 0, 1)(null)).rejects.toBeInstanceOf(AiLimitError);
    await expect(dailyAiBudget(db, 0, 0)(id)).resolves.toBeUndefined();
  });
  it('answers 429 ai_daily_limit through the API', async () => {
    const limited = makeDeps(loadConfig({ ...secrets, AI_DAILY_LIMIT_PER_USER: '1' }), db, deps.sms, storage, paidLlm([]));
    const app2 = createApp(limited);
    const phone = '+919666666666';
    await request(app2).post('/api/build/auth/otp/request').send({ phone }).expect(200);
    const t = (await request(app2).post('/api/build/auth/otp/verify').send({ phone, code: sent[phone] })).body.data.accessToken;
    const call = () => request(app2).post('/api/build/speech/transcribe').set('authorization', `Bearer ${t}`).attach('file', WAV, 'x');
    expect((await call()).status).toBe(200);
    const r = await call();
    expect(r.status).toBe(429);
    expect(r.body.error.code).toBe('ai_daily_limit');
  });
});

describe('web push', () => {
  it('accepts only real browser push services', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushEndpoint('https://web.push.apple.com/xyz')).toBe(true);
    expect(isPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=1')).toBe(true);
    expect(isPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(isPushEndpoint('https://evil.example/fcm.googleapis.com')).toBe(false);
    expect(isPushEndpoint('https://169.254.169.254/latest')).toBe(false);
  });
  it('subscribes, pushes new notifications once and drops dead subscriptions', async () => {
    const out: string[] = [];
    const fake: Push = { enabled: true, publicKey: 'pub', async send(s, p: any) { out.push(`${s.endpoint}|${p.body}`); return s.endpoint.endsWith('dead') ? 'gone' : 'ok'; } };
    const pd = makeDeps(config, db, deps.sms, storage, undefined, fetch, fake);
    const app3 = createApp(pd);
    const phone = '+919777777777';
    await request(app3).post('/api/build/auth/otp/request').send({ phone }).expect(200);
    const login3 = (await request(app3).post('/api/build/auth/otp/verify').send({ phone, code: sent[phone] })).body.data;
    expect((await request(app3).get('/api/build/push/public-key')).body.data).toEqual({ enabled: true, publicKey: 'pub' });
    const keys = { p256dh: 'p'.repeat(20), auth: 'a'.repeat(16) };
    await request(app3).post('/api/build/push/subscribe').set('authorization', `Bearer ${login3.accessToken}`).send({ endpoint: 'https://evil.example/x', keys }).expect(400);
    for (const endpoint of ['https://fcm.googleapis.com/fcm/send/live', 'https://fcm.googleapis.com/fcm/send/dead'])
      await request(app3).post('/api/build/push/subscribe').set('authorization', `Bearer ${login3.accessToken}`).send({ endpoint, keys }).expect(200);
    await db.query(`update build_notifications set pushed=true`);
    await db.query(`insert into build_reminders (user_id,message,due_at) values ($1,'Diwali is coming. Plan your offer.', now() - interval '1 minute')`, [login3.user.id]);
    await runJobs(db, fake);
    expect(out.sort()).toEqual(['https://fcm.googleapis.com/fcm/send/dead|Diwali is coming. Plan your offer.', 'https://fcm.googleapis.com/fcm/send/live|Diwali is coming. Plan your offer.']);
    await runJobs(db, fake);
    expect(out).toHaveLength(2);
    expect(await db.query('select endpoint from build_push_subscriptions where user_id=$1', [login3.user.id])).toEqual([{ endpoint: 'https://fcm.googleapis.com/fcm/send/live' }]);
  });
  it('refuses subscriptions when push keys are not set', async () => {
    app = createApp(deps);
    const l = await login('+919888888888');
    expect((await ok(request(app).get('/api/build/push/public-key'))).enabled).toBe(false);
    await as(l.accessToken).post('/push/subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/z', keys: { p256dh: 'p'.repeat(20), auth: 'a'.repeat(16) } }).expect(400);
  });
});

describe('email accounts and step-by-step setup', () => {
  const post = (u: string, b: object, t?: string) => { const r = request(app).post('/api/build' + u).send(b); return t ? r.set('authorization', `Bearer ${t}`) : r; };
  it('lets anyone sign up, one account per email', async () => {
    app = createApp(deps);
    const a1 = await ok(post('/auth/email/signup', { email: 'Ravi@Example.com', password: 'mango-pickle-22', name: 'Ravi' }));
    expect(a1.user.role).toBe('user');
    const again = await post('/auth/email/signup', { email: 'ravi@example.com ', password: 'another-pass-99' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('email_taken');
    await ok(post('/auth/email/signup', { email: 'priya@example.com', password: 'tiffin-box-77' }));
    await post('/auth/email/signup', { email: 'short@example.com', password: 'short' }).expect(400);
    await post('/auth/email/signup', { email: 'common@example.com', password: '12345678' }).expect(400);
    await post('/auth/email/signup', { email: 'not-an-email', password: 'long-enough-1' }).expect(400);
    const [row] = await db.query(`select password_hash from build_users where email='ravi@example.com'`);
    expect(row.password_hash).toMatch(/^scrypt\$/);
    expect(row.password_hash).not.toContain('mango-pickle-22');
  });
  it('signs in with the right password and locks after 5 wrong tries', async () => {
    app = createApp(deps);
    const s = await ok(post('/auth/email/signin', { email: 'RAVI@example.com', password: 'mango-pickle-22' }));
    expect((await ok(as(s.accessToken).get('/me'))).email).toBe('ravi@example.com');
    const wrong = await post('/auth/email/signin', { email: 'nobody@example.com', password: 'whatever-123' });
    expect([wrong.status, wrong.body.error.message]).toEqual([401, 'Email or password is wrong']);
    for (let i = 0; i < 5; i++) await post('/auth/email/signin', { email: 'priya@example.com', password: 'wrong-pass-1' }).expect(401);
    app = createApp(deps);
    await post('/auth/email/signin', { email: 'priya@example.com', password: 'tiffin-box-77' }).expect(429);
    await db.query(`update build_users set locked_until=now() - interval '1 second' where email='priya@example.com'`);
    await ok(post('/auth/email/signin', { email: 'priya@example.com', password: 'tiffin-box-77' }));
  });
  it('changes password, adds email to a phone account, and links a phone', async () => {
    app = createApp(deps);
    const s = await ok(post('/auth/email/signin', { email: 'ravi@example.com', password: 'mango-pickle-22' }));
    await post('/me/password', { currentPassword: 'nope-nope-1', newPassword: 'new-pickle-33' }, s.accessToken).expect(401);
    await ok(post('/me/password', { currentPassword: 'mango-pickle-22', newPassword: 'new-pickle-33' }, s.accessToken));
    await post('/auth/refresh', { refreshToken: s.refreshToken }).expect(401);
    await post('/auth/email/signin', { email: 'ravi@example.com', password: 'mango-pickle-22' }).expect(401);
    const s2 = await ok(post('/auth/email/signin', { email: 'ravi@example.com', password: 'new-pickle-33' }));
    app = createApp(deps);
    const phoneUser = await login('+919444444444');
    await post('/me/email-login', { email: 'ravi@example.com', password: 'whatever-pass-1' }, phoneUser.accessToken).expect(409);
    await ok(post('/me/email-login', { email: 'kamala@example.com', password: 'coconut-oil-5' }, phoneUser.accessToken));
    expect((await ok(post('/auth/email/signin', { email: 'kamala@example.com', password: 'coconut-oil-5' }))).user.id).toBe(phoneUser.user.id);
    app = createApp(deps);
    await request(app).post('/api/build/auth/otp/request').send({ phone: '+919444444444' }).expect(200);
    await post('/me/phone', { phone: '+919444444444', code: sent['+919444444444'] }, s2.accessToken).expect(409);
    await request(app).post('/api/build/auth/otp/request').send({ phone: '+919123456780' }).expect(200);
    expect((await ok(post('/me/phone', { phone: '+919123456780', code: sent['+919123456780'] }, s2.accessToken))).phoneVerified).toBe(true);
    expect((await ok(as(s2.accessToken).get('/me'))).phoneVerified).toBe(true);
  });
  it('never makes an email account an admin', async () => {
    app = createApp(deps);
    const s = await ok(post('/auth/email/signup', { email: 'boss@example.com', password: 'i-am-the-boss-1' }));
    await as(s.accessToken).get('/admin/verifications').expect(403);
  });
  it('walks through setup steps and resumes at the next one', async () => {
    app = createApp(deps);
    const s = await ok(post('/auth/email/signup', { email: 'meena@example.com', password: 'sweet-laddoo-8' }));
    const me = as(s.accessToken);
    let st = await ok(me.get('/me/setup'));
    expect([st.nextStep, st.percent, st.complete]).toEqual(['language', 0, false]);
    await ok(me.put('/me/language', { language: 'kn' }));
    expect((await ok(me.get('/me/setup'))).nextStep).toBe('basics');
    await me.put('/me/setup/basics', { skipped: true }).expect(400);
    await ok(me.put('/me/basics', { name: 'Meena', userType: 'seller' }));
    st = await ok(me.put('/me/setup/skills', { skipped: true }));
    expect(st.nextStep).toBe('shop');
    expect(st.steps.find((x: any) => x.key === 'skills').skipped).toBe(true);
    await ok(me.put('/shop', { name: 'Meena Sweets', category: 'food', languages: ['kn'] }));
    st = await ok(me.get('/me/setup'));
    expect([st.nextStep, st.complete]).toEqual(['area', true]);
    expect((await ok(me.put('/me/setup/skills', { skipped: false }))).nextStep).toBe('skills');
    await ok(me.put('/me/basics', { name: 'Meena', userType: 'buyer' }));
    st = await ok(me.get('/me/setup'));
    expect(st.steps.map((x: any) => x.key)).toEqual(['language', 'basics', 'phone']);
    await me.put('/me/setup/nothing', { skipped: true }).expect(404);
  });
});

describe('Part 3 translate and Today card', () => {
  it('uses Part 3 translate format and never saves a failed translation', async () => {
    const calls: any[] = [];
    let reply: object = { ok: true, data: 'ಮನೆ', confidence: 0.9, error: null, language: 'kn' };
    const tdeps = makeDeps(loadConfig({ ...secrets, PART3_TRANSLATE_URL: 'http://part3.test/api/trade/deal/translate' }), db, deps.sms, storage, undefined,
      (async (url: string, o: any) => { calls.push({ url, body: JSON.parse(o.body) }); return new Response(JSON.stringify(reply)); }) as any);
    const tapp = createApp(tdeps);
    await request(tapp).post('/api/build/auth/otp/request').send({ phone: '+919000000000' }).expect(200);
    const t = (await request(tapp).post('/api/build/auth/otp/verify').send({ phone: '+919000000000', code: sent['+919000000000'] })).body.data.accessToken;
    const adm = (u: string, b: object, m: 'put' | 'post' = 'post') => request(tapp)[m]('/api/build' + u).set('authorization', `Bearer ${t}`).send(b);
    await adm('/admin/ui-texts/en', { texts: { 'home.title': 'Home', 'shop.title': 'Shop' } }, 'put').expect(200);
    reply = { ok: false, data: 'Home', confidence: 0, error: 'TRANSLATION_FAILED', language: 'kn' };
    await adm('/admin/ui-texts/kn/translate', {}).expect(502);
    expect(calls[0]).toEqual({ url: 'http://part3.test/api/trade/deal/translate', body: { text: expect.any(String), fromLang: 'en', toLang: 'kn' } });
    expect(await db.query(`select 1 from build_ui_texts where language='kn'`)).toEqual([]);
    reply = { ok: true, data: 'ಮನೆ', confidence: 0.9, error: null, language: 'kn' };
    expect((await adm('/admin/ui-texts/kn/translate', {})).body.data.saved).toBe(2);
  });
  it('gives at most 3 Today tasks that clear themselves', async () => {
    app = createApp(deps);
    const s = await ok(request(app).post('/api/build/auth/email/signup').send({ email: 'today@example.com', password: 'jasmine-garland-4' }));
    const me = as(s.accessToken);
    let t = (await ok(me.get('/today'))).tasks;
    expect(t).toEqual([{ key: 'finish-setup', route: '/welcome', title: 'Finish setting up: Pick your language', done: false }]);
    await ok(me.put('/me/language', { language: 'ta' }));
    await ok(me.put('/me/basics', { name: 'Selvi', userType: 'seller' }));
    await ok(me.put('/shop', { name: 'Selvi Flowers', category: 'flowers', languages: ['ta'] }));
    await db.query(`insert into build_festivals (name,date,categories) values ('Pongal', current_date + 5, '{flowers}')`);
    t = (await ok(me.get('/today'))).tasks;
    expect(t.map((x: any) => x.key)).toEqual(['festival-offer', 'add-photo', 'publish-page']);
    expect(t[0].title).toBe('Make your Pongal offer poster');
    await ok(me.post('/ads', { product: 'Jasmine garland', style: 'bold' }));
    t = (await ok(me.get('/today'))).tasks;
    expect(t.map((x: any) => x.key)).not.toContain('festival-offer');
    expect(t.length).toBeLessThanOrEqual(3);
    await ok(me.put('/me/basics', { name: 'Selvi', userType: 'buyer' }));
    expect((await ok(me.get('/today'))).tasks).toEqual([]);
  });
});

describe('Gemini busy handling', () => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const ok = () => reply({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] });
  it('retries the main model once, then uses the backup model', async () => {
    const seen: string[] = [];
    const f = (async (url: string) => { const m = String(url).split('/models/')[1].split(':')[0]; seen.push(m); return m === 'backup' ? ok() : reply({ error: {} }, 503); }) as typeof fetch;
    expect(await geminiLlm('k', 'main', 'tts', f, ['backup']).json('s', 'i')).toEqual({ a: 1 });
    expect(seen).toEqual(['main', 'main', 'backup']);
  });
  it('does not retry a real error such as a bad request', async () => {
    const seen: string[] = [];
    const f = (async (url: string) => { seen.push(String(url)); return reply({ error: {} }, 400); }) as typeof fetch;
    await expect(geminiLlm('k', 'main', 'tts', f, ['backup']).json('s', 'i')).rejects.toThrow('400');
    expect(seen.length).toBe(1);
  });
});

describe('Gemini slow model', () => {
  it('a model that hangs is not retried; the backup is tried at once', async () => {
    const seen: string[] = [];
    const f = (async (url: string) => {
      const m = String(url).split('/models/')[1].split(':')[0]; seen.push(m);
      if (m === 'main') throw new DOMException('timeout', 'TimeoutError');
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"a":2}' }] } }] }), { status: 200 });
    }) as typeof fetch;
    expect(await geminiLlm('k', 'main', 'tts', f, ['backup']).json('s', 'i')).toEqual({ a: 2 });
    expect(seen).toEqual(['main', 'backup']);
  });
});

describe('getContactPhone (shared with Part 3)', () => {
  it('returns the phone only when the owner turned it on', async () => {
    app = createApp(deps);
    const phone = '+919811122233';
    const s = await login(phone); const u = as(s.accessToken);
    expect(await getContactPhone(db, s.user.id)).toBeNull();                 // no shop yet
    await ok(u.put('/shop', { name: 'Contact Test', category: 'food', languages: ['en'] }));
    await ok(u.put('/shop/page', { headline: 'Hi', about: '', services: [] }));
    expect(await getContactPhone(db, s.user.id)).toBeNull();                 // not turned on
    await ok(u.put('/shop/page', { headline: 'Hi', about: '', services: [], showContact: true }));
    expect(await getContactPhone(db, s.user.id)).toBe(phone);                // turned on
    await ok(u.put('/shop/page', { headline: 'Hi', about: '', services: [], showContact: false }));
    expect(await getContactPhone(db, s.user.id)).toBeNull();                 // turned off again
    await ok(u.put('/shop/page', { headline: 'Hi', about: '', services: [], showContact: true }));
    await ok(u.del('/me', { confirm: 'DELETE' }));
    expect(await getContactPhone(db, s.user.id)).toBeNull();                 // account deleted
    expect(await getContactPhone(db, 'not-a-uuid')).toBeNull();
  });
});

describe('gemini model fallback', () => {
  it('moves to the next model when a model name is not found (404)', async () => {
    const { geminiLlm } = await import('../ai/gemini.ts');
    const seen: string[] = [];
    const f = (async (url: string) => {
      const m = String(url).split('/models/')[1].split(':')[0]; seen.push(m);
      if (m === 'gone') return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Dasara, 2 Oct' }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://a.example', title: 'A' } }] } }] }), { status: 200 });
    }) as typeof fetch;
    const out = await geminiLlm('k', 'gone', 'tts', f, ['backup']).search!('s', 'q');
    expect(seen).toEqual(['gone', 'backup']);
    expect(out.text).toBe('Dasara, 2 Oct');
  });
});

describe('gemini quota reasons', () => {
  it('tells apart per-minute, per-day and zero free limits', async () => {
    const { googleProblem } = await import('../ai/functions.ts');
    const { geminiLlm } = await import('../ai/gemini.ts');
    const body = { error: { status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded ... limit: 0, model: x', details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } };
    const f = (async () => new Response(JSON.stringify(body), { status: 429 })) as typeof fetch;
    const err = (await geminiLlm('k', 'm', 'tts', f, []).search!('s', 'q').catch((e) => e)) as Error;
    expect(err.message).toContain('GenerateRequestsPerDayPerProjectPerModel-FreeTier');
    expect(googleProblem(err.message)).toMatch(/limit is 0/);
    expect(googleProblem('Gemini m returned 429 RESOURCE_EXHAUSTED GenerateRequestsPerDay')).toMatch(/today/);
    expect(googleProblem('Gemini m returned 429 RESOURCE_EXHAUSTED GenerateRequestsPerMinute')).toMatch(/minute/);
  }, 20_000);
});

describe('free Google Search model', () => {
  it('skips models with a free limit of 0 and remembers the one that works', async () => {
    const { geminiLlm } = await import('../ai/gemini.ts');
    const seen: string[] = [];
    const f = (async (url: string) => {
      const m = String(url).split('/models/')[1].split(':')[0]; seen.push(m);
      if (m !== 'gemini-2.5-flash') return new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'limit: 0' } }), { status: 429 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Karaga, April' }] } }] }), { status: 200 });
    }) as typeof fetch;
    const llm = geminiLlm('k', 'new-model', 'tts', f, ['other']);
    expect((await llm.search!('s', 'q')).text).toBe('Karaga, April');
    expect(seen).toEqual(['new-model', 'other', 'gemini-2.5-flash']); // no pointless retries
    seen.length = 0;
    await llm.search!('s', 'q');
    expect(seen).toEqual(['gemini-2.5-flash']); // remembered
  });
});

describe('fast summary model and clear search reason', () => {
  it('uses the lite model first for fast summaries, and reports 429 over 404', async () => {
    const { geminiLlm } = await import('../ai/gemini.ts');
    const seen: string[] = [];
    const ok = (t: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }), { status: 200 });
    const f = (async (url: string, init: any) => {
      const m = String(url).split('/models/')[1].split(':')[0]; seen.push(m);
      if (String(init.body).includes('google_search')) return m === 'gemini-2.0-flash'
        ? new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 })
        : new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'limit: 0' } }), { status: 429 });
      return ok('{"answer":"x"}');
    }) as typeof fetch;
    const llm = geminiLlm('k', 'slow-model', 'tts', f, []);
    await llm.json('s', 'i', undefined, { fast: true });
    expect(seen[0]).toBe('gemini-flash-lite-latest');
    const err = (await llm.search!('s', 'q').catch((e) => e)) as Error;
    expect(err.message).toMatch(/ 429 /);
  });
});

describe('free news search', () => {
  it('reads Google News RSS: headline without the paper name, paper, date, newest first', async () => {
    const { parseRss, newsQueries } = await import('../src/news.ts');
    const xml = `<rss><channel><item><title>Old fair - Deccan Herald</title><link>https://news.google.com/a</link><pubDate>Mon, 02 Nov 2026 08:00:00 GMT</pubDate><source url="x">Deccan Herald</source></item>
<item><title>Bengaluru Jatre to begin on December 4 &amp; book fair - The Hindu</title><link>https://news.google.com/b</link><pubDate>Mon, 23 Nov 2026 08:00:00 GMT</pubDate><source url="y">The Hindu</source></item></channel></rss>`;
    const out = parseRss(xml);
    expect(out[0].title).toBe('Bengaluru Jatre to begin on December 4 & book fair');
    expect(out[0].source).toBe('The Hindu');
    expect(out[0].snippet).toMatch(/The Hindu · 23 Nov 2026/);
    expect(out[1].title).toBe('Old fair');
    expect(newsQueries('festivals in the next 2 months', 'Bengaluru').at(-1)).toMatch(/^Bengaluru \(fair OR mela/);
  });
});
