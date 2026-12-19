import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  query: vi.fn(async (..._a: unknown[]): Promise<unknown[]> => []),
  queryOne: vi.fn(async (..._a: unknown[]): Promise<unknown> => undefined),
  closeDb: vi.fn(),
}));
vi.mock('../src/db.js', () => db);

const SECRET = 'test-secret-123';
// Part 2's token format: role "user" or "admin", issuer "sapna-sach", no shopId.
const token = (sub: string, role = 'user', issuer = 'sapna-sach') => jwt.sign({ role }, SECRET, { algorithm: 'HS256', subject: sub, issuer });

describe('API (real mode)', () => {
  let app: import('express').Express;
  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET = SECRET;
    process.env.STUB_MODE = 'false';
    vi.resetModules();
    app = (await import('../src/app.js')).buildApp();
  });

  it('health needs no login', async () => {
    const r = await request(app).get('/api/trade/find/health');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });
  it('rejects missing, bad and wrong-algorithm tokens', async () => {
    expect((await request(app).get('/api/trade/find/needs')).status).toBe(401);
    expect((await request(app).get('/api/trade/find/needs').set('authorization', 'Bearer nope')).status).toBe(401);
    const wrong = jwt.sign({ sub: 'x' }, 'other-secret-xyz', { algorithm: 'HS256' });
    expect((await request(app).get('/api/trade/find/needs').set('authorization', `Bearer ${wrong}`)).status).toBe(401);
  });
  it('validates input with 400 and field details', async () => {
    const r = await request(app).post('/api/trade/find/needs').set('authorization', `Bearer ${token('b1')}`).send({});
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('invalid_request');
  });
  it('rejects a bad latitude on map queries', async () => {
    const r = await request(app).get('/api/trade/find/map/sellers?lat=999&lng=77').set('authorization', `Bearer ${token('b1')}`);
    expect(r.status).toBe(400);
  });
  it('keeps seller-only endpoints away from buyers', async () => {
    const r = await request(app).post('/api/trade/find/listings').set('authorization', `Bearer ${token('b1')}`).send({ title: 'Cake', price: 100, category: 'bakery' });
    expect(r.status).toBe(403);
    const c = await request(app).get('/api/trade/find/map/competitors?lat=12.9&lng=77.5').set('authorization', `Bearer ${token('b1')}`);
    expect(c.status).toBe(403);
  });
  it('talk-to-find asks a question instead of guessing when the request is vague', async () => {
    const r = await request(app).post('/api/trade/find/talk-to-find').set('authorization', `Bearer ${token('b1')}`).send({ text: 'I want something nice', lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(200);
    expect(r.body.matches).toEqual([]);
    expect(r.body.clarifyingQuestion).toBeTruthy();
  });
  it('rejects a deadline in the past for group buys', async () => {
    const r = await request(app).post('/api/trade/find/group-buys').set('authorization', `Bearer ${token('b1')}`)
      .send({ title: 'Dry fruits', category: 'gifts', targetQty: 10, deadline: '2020-01-01T00:00:00Z', lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(400);
  });
  it('rejects alerts with no filter', async () => {
    const r = await request(app).post('/api/trade/find/alerts').set('authorization', `Bearer ${token('b1')}`).send({ lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(400);
  });
  it('accepts only Part 2 tokens: role user or admin, issuer sapna-sach', async () => {
    const get = (t: string) => request(app).get('/api/trade/find/needs').set('authorization', `Bearer ${t}`);
    expect((await get(token('b1', 'user'))).status).toBe(200);
    expect((await get(token('a1', 'admin'))).status).toBe(200);
    expect((await get(token('b1', 'seller'))).status).toBe(401);       // old stub role
    expect((await get(token('b1', 'user', 'someone-else'))).status).toBe(401);
    expect((await get(jwt.sign({ role: 'user' }, SECRET, { algorithm: 'HS256', issuer: 'sapna-sach' }))).status).toBe(401); // no sub
  });
  it('treats a user who owns a published shop as that shop\'s seller', async () => {
    db.queryOne.mockImplementation(async (sql: unknown) => (String(sql).includes('FROM find_shops WHERE owner_id') ? { id: 'shop-uuid-1' } : undefined));
    try {
      const r = await request(app).put('/api/trade/find/shop-location').set('authorization', `Bearer ${token('owner-1')}`).send({ lat: 12.93, lng: 77.59 });
      expect(r.status).toBe(200);
      expect(r.body.shopId).toBe('shop-uuid-1');
      const lookup = db.queryOne.mock.calls.find((c) => String(c[0]).includes('FROM find_shops WHERE owner_id'));
      expect(lookup?.[1]).toEqual(['owner-1']);
    } finally {
      db.queryOne.mockImplementation(async () => undefined);
    }
  });
  it('returns 404 for unknown routes', async () => {
    expect((await request(app).get('/api/trade/find/nope').set('authorization', `Bearer ${token('b1')}`)).status).toBe(404);
  });
});

describe('API (stub mode)', () => {
  it('serves every stub without login and marks it as a stub', async () => {
    process.env.STUB_MODE = 'true';
    vi.resetModules();
    const { buildApp } = await import('../src/app.js');
    const { stubCount } = await import('../src/stubs.js');
    const app = buildApp();
    const r = await request(app).post('/api/trade/find/talk-to-find').send({});
    expect(r.status).toBe(201);
    expect(r.headers['x-stub']).toBe('true');
    expect(r.body.matches.length).toBeGreaterThan(0);
    expect((await request(app).delete('/api/trade/find/needs/abc')).status).toBe(204);
    expect(stubCount).toBeGreaterThanOrEqual(35);
  });
});
