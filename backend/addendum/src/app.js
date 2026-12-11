import http from 'node:http';
import {
  VALID_ORDER_STATUSES,
  buildReplySuggestions,
  buildTodayTasks,
  createStore,
} from './store.js';

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined) return req.body;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export function createRequestHandler(store = createStore()) {
  return async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      res.end();
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const path = url.pathname;
    const buyerId = req.headers?.['x-buyer-id'] || url.searchParams.get('buyerId') || 'buyer-default';

    try {
      if (req.method === 'GET' && path === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'sapne-sach-addendum' });
        return;
      }

      if (req.method === 'POST' && path === '/api/chat/suggest-replies') {
        const body = await readJsonBody(req);
        const suggestions = buildReplySuggestions({
          lastMessages: body.lastMessages,
          sellerLanguage: body.sellerLanguage,
          listingContext: body.listingContext,
        });
        sendJson(res, 200, { suggestions });
        return;
      }

      if (req.method === 'GET' && path === '/api/today') {
        const hasShop = url.searchParams.get('hasShop') !== 'false';
        const unreadCount = Number(url.searchParams.get('unreadCount') || 2);
        sendJson(res, 200, { tasks: buildTodayTasks({ hasShop, unreadCount }) });
        return;
      }

      if (req.method === 'GET' && path === '/api/orders') {
        sendJson(res, 200, { orders: Array.from(store.orders.values()) });
        return;
      }

      if (req.method === 'POST' && path === '/api/orders') {
        const body = await readJsonBody(req);
        if (!body.sellerId || !body.item || body.price === undefined) {
          sendJson(res, 400, { error: 'sellerId, item, and price are required' });
          return;
        }
        const now = new Date().toISOString();
        const order = {
          id: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          listingId: body.listingId || null,
          needId: body.needId || null,
          buyerId: body.buyerId || buyerId,
          sellerId: body.sellerId,
          item: String(body.item),
          qty: String(body.qty || '1'),
          price: Number(body.price),
          status: 'Placed',
          statusHistory: [{ status: 'Placed', at: now }],
          createdAt: now,
          isDemo: Boolean(body.isDemo),
        };
        store.orders.set(order.id, order);
        sendJson(res, 201, { order });
        return;
      }

      if (req.method === 'PATCH' && path.startsWith('/api/orders/')) {
        const orderId = path.slice('/api/orders/'.length);
        const order = store.orders.get(orderId);
        if (!order) {
          sendJson(res, 404, { error: 'Order not found' });
          return;
        }
        const body = await readJsonBody(req);
        if (!VALID_ORDER_STATUSES.includes(body.status)) {
          sendJson(res, 400, { error: 'Invalid order status' });
          return;
        }
        const at = new Date().toISOString();
        order.status = body.status;
        order.statusHistory.push({ status: body.status, at });
        sendJson(res, 200, { order });
        return;
      }

      if (req.method === 'GET' && path === '/api/saved') {
        const set = store.savedByBuyer.get(buyerId) || new Set();
        sendJson(res, 200, { savedSellers: Array.from(set) });
        return;
      }

      if ((req.method === 'POST' || req.method === 'DELETE') && path.startsWith('/api/saved/')) {
        const sellerId = decodeURIComponent(path.slice('/api/saved/'.length));
        if (!sellerId) {
          sendJson(res, 400, { error: 'sellerId is required' });
          return;
        }
        if (!store.savedByBuyer.has(buyerId)) {
          store.savedByBuyer.set(buyerId, new Set());
        }
        const set = store.savedByBuyer.get(buyerId);
        if (req.method === 'POST') set.add(sellerId);
        else set.delete(sellerId);
        sendJson(res, 200, { savedSellers: Array.from(set) });
        return;
      }

      if (req.method === 'POST' && path === '/api/reviews') {
        const body = await readJsonBody(req);
        const rating = Number(body.rating);
        if (!body.sellerId || !(rating >= 1 && rating <= 5)) {
          sendJson(res, 400, { error: 'sellerId and rating (1-5) are required' });
          return;
        }
        const review = {
          id: `rev-${Date.now()}`,
          orderId: body.orderId || null,
          sellerId: body.sellerId,
          rating,
          voiceTranscript: body.voiceTranscript || null,
          originalLang: body.originalLang || 'en',
          createdAt: new Date().toISOString(),
        };
        store.reviews.push(review);
        sendJson(res, 201, { review });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      if (err instanceof SyntaxError) {
        sendJson(res, 400, { error: 'Invalid JSON body' });
        return;
      }
      sendJson(res, 500, { error: 'Internal server error' });
    }
  };
}

export function createAddendumApp(store = createStore()) {
  return http.createServer(createRequestHandler(store));
}
