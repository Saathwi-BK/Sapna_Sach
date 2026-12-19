import { afterEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  query: vi.fn(async (..._a: unknown[]): Promise<unknown[]> => []),
  queryOne: vi.fn(async (..._a: unknown[]): Promise<unknown> => undefined),
  closeDb: vi.fn(),
}));
vi.mock('../src/db.js', () => db);

afterEach(() => {
  db.query.mockReset();
  db.query.mockImplementation(async () => []);
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('notifications go to Part 2 push', () => {
  it('saves in find_notifications and hands a uuid user to build_notifications', async () => {
    const { notify } = await import('../src/services/notify.js');
    const id = '11111111-2222-4333-8444-555555555555';
    await notify({ userId: id, type: 'alert_match', title: 'New nearby: Cake', body: '₹650' });
    const sqls = db.query.mock.calls.map((c) => String(c[0]));
    expect(sqls[0]).toContain('find_notifications');
    expect(sqls[1]).toContain('build_notifications');
    expect(db.query.mock.calls[1]![1]).toEqual([id, 'New nearby: Cake: ₹650']);
  });
  it('still works when Part 2 is not set up', async () => {
    db.query.mockImplementation(async (sql: unknown) => {
      if (String(sql).includes('build_notifications')) throw Object.assign(new Error('no table'), { code: '42P01' });
      return [];
    });
    const { notify } = await import('../src/services/notify.js');
    await expect(notify({ userId: '11111111-2222-4333-8444-555555555555', type: 't', title: 'x' })).resolves.toBeUndefined();
  });
  it('skips push for non-uuid (old test) ids', async () => {
    const { notify } = await import('../src/services/notify.js');
    await notify({ userId: 'buyer_1', type: 't', title: 'x' });
    expect(db.query).toHaveBeenCalledTimes(1);
  });
});

describe('Gemini request understanding', () => {
  it('uses Gemini when GEMINI_API_KEY is set and checks the answer', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ category: 'bakery', budget: 800, area: null, neededBy: null, quantity: 1, occasion: 'birthday' }) }] } }],
    })));
    vi.stubGlobal('fetch', fetchMock);
    const { extractNeedWithLlm } = await import('../src/llm.js');
    const r = await extractNeedWithLlm('birthday cake under 800', '2026-12-19');
    expect(r).toMatchObject({ category: 'bakery', budget: 800, occasion: 'birthday' });
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('generativelanguage.googleapis.com');
    delete process.env.GEMINI_API_KEY;
  });
  it('returns null (rules take over) when Gemini fails', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })));
    const { extractNeedWithLlm } = await import('../src/llm.js');
    expect(await extractNeedWithLlm('cake', '2026-12-19')).toBeNull();
    delete process.env.GEMINI_API_KEY;
  });
});

describe('sellerUserId for Half B', () => {
  it('adds the owner user id next to every shopId, in nested lists', async () => {
    db.query.mockImplementation(async () => [{ id: 'shop-1', owner_id: 'user-1' }]);
    const { addSellerUserIds } = await import('../src/sellerIds.js');
    const body = { matches: [{ shopId: 'shop-1', name: 'A' }, { shopId: 'shop-9' }], best: { shopId: 'shop-1' } };
    await addSellerUserIds(body);
    expect(body.matches[0]).toMatchObject({ sellerUserId: 'user-1' });
    expect(body.matches[1]).toMatchObject({ sellerUserId: null });
    expect(body.best).toMatchObject({ sellerUserId: 'user-1' });
    expect(db.query).toHaveBeenCalledTimes(1);
  });
});
