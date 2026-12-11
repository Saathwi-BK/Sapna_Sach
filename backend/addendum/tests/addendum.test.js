import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequestHandler } from '../src/app.js';
import { createStore } from '../src/store.js';

async function invoke(handler, method, url, body, headers = {}) {
  let statusCode = 500;
  let rawBody = '';
  const req = { method, url, headers, body };
  const res = {
    writeHead(code) {
      statusCode = code;
    },
    end(chunk = '') {
      rawBody += chunk;
    },
  };
  await handler(req, res);
  return { status: statusCode, data: rawBody ? JSON.parse(rawBody) : null };
}

test('POST /api/chat/suggest-replies returns max 3 suggestions <= 60 chars', async () => {
  const handler = createRequestHandler(createStore());
  const res = await invoke(handler, 'POST', '/api/chat/suggest-replies', {
    threadId: 'thread-1',
    lastMessages: [{ originalText: 'What is the price?' }],
    sellerLanguage: 'ta',
    listingContext: { price: 850 },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.suggestions.length, 3);
  for (const s of res.data.suggestions) {
    assert.ok(s.length <= 60);
  }
  assert.ok(res.data.suggestions[0].includes('850'));
});

test('GET /api/today returns max 3 tasks with route keys', async () => {
  const handler = createRequestHandler(createStore());
  const res = await invoke(handler, 'GET', '/api/today?hasShop=true&unreadCount=2');
  assert.equal(res.status, 200);
  assert.ok(res.data.tasks.length >= 1 && res.data.tasks.length <= 3);
  assert.ok(res.data.tasks[0].route);
});

test('Orders lifecycle POST /api/orders and PATCH /api/orders/:id', async () => {
  const handler = createRequestHandler(createStore());
  const createRes = await invoke(handler, 'POST', '/api/orders', {
    sellerId: 'seller-lakshmi',
    item: 'Eggless Cake',
    price: 900,
  });
  assert.equal(createRes.status, 201);
  const { order } = createRes.data;
  assert.equal(order.status, 'Placed');

  const patchRes = await invoke(handler, 'PATCH', `/api/orders/${order.id}`, {
    status: 'Preparing',
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.data.order.status, 'Preparing');
  assert.equal(patchRes.data.order.statusHistory.length, 2);
});

test('Saved sellers POST/DELETE /api/saved/:sellerId and voice review POST /api/reviews', async () => {
  const handler = createRequestHandler(createStore());
  const addRes = await invoke(handler, 'POST', '/api/saved/seller-lakshmi');
  assert.equal(addRes.status, 200);
  assert.deepEqual(addRes.data.savedSellers, ['seller-lakshmi']);

  const delRes = await invoke(handler, 'DELETE', '/api/saved/seller-lakshmi');
  assert.equal(delRes.status, 200);
  assert.deepEqual(delRes.data.savedSellers, []);

  const revRes = await invoke(handler, 'POST', '/api/reviews', {
    orderId: 'order-1',
    sellerId: 'seller-lakshmi',
    rating: 5,
    voiceTranscript: 'Super fresh cake!',
    originalLang: 'ta',
  });
  assert.equal(revRes.status, 201);
  assert.equal(revRes.data.review.voiceTranscript, 'Super fresh cake!');
});
