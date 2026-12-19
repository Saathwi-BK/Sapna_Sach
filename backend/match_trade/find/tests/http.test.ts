import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => ({
  query: vi.fn(async () => []),
  queryOne: vi.fn(async () => undefined),
  closeDb: vi.fn(),
}));

const SECRET = 'test-secret-123';
const token = (sub: string, role: string, shopId?: string) => jwt.sign({ sub, role, shopId }, SECRET, { algorithm: 'HS256' });

describe('API (real mode)', () => {
  let app: import('express').Express;
  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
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
    const r = await request(app).post('/api/trade/find/needs').set('authorization', `Bearer ${token('b1', 'buyer')}`).send({});
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('invalid_request');
  });
  it('rejects a bad latitude on map queries', async () => {
    const r = await request(app).get('/api/trade/find/map/sellers?lat=999&lng=77').set('authorization', `Bearer ${token('b1', 'buyer')}`);
    expect(r.status).toBe(400);
  });
  it('keeps seller-only endpoints away from buyers', async () => {
    const r = await request(app).post('/api/trade/find/listings').set('authorization', `Bearer ${token('b1', 'buyer')}`).send({ title: 'Cake', price: 100, category: 'bakery' });
    expect(r.status).toBe(403);
    const c = await request(app).get('/api/trade/find/map/competitors?lat=12.9&lng=77.5').set('authorization', `Bearer ${token('b1', 'buyer')}`);
    expect(c.status).toBe(403);
  });
  it('talk-to-find asks a question instead of guessing when the request is vague', async () => {
    const r = await request(app).post('/api/trade/find/talk-to-find').set('authorization', `Bearer ${token('b1', 'buyer')}`).send({ text: 'I want something nice', lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(200);
    expect(r.body.matches).toEqual([]);
    expect(r.body.clarifyingQuestion).toBeTruthy();
  });
  it('rejects a deadline in the past for group buys', async () => {
    const r = await request(app).post('/api/trade/find/group-buys').set('authorization', `Bearer ${token('b1', 'buyer')}`)
      .send({ title: 'Dry fruits', category: 'gifts', targetQty: 10, deadline: '2020-01-01T00:00:00Z', lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(400);
  });
  it('rejects alerts with no filter', async () => {
    const r = await request(app).post('/api/trade/find/alerts').set('authorization', `Bearer ${token('b1', 'buyer')}`).send({ lat: 12.9, lng: 77.5 });
    expect(r.status).toBe(400);
  });
  it('returns 404 for unknown routes', async () => {
    expect((await request(app).get('/api/trade/find/nope').set('authorization', `Bearer ${token('b1', 'buyer')}`)).status).toBe(404);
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
