import { Router } from 'express';

/**
 * Week-1 stub API: fixed sample responses so Part 1 can build screens before the database exists.
 * Enabled with STUB_MODE=true. No login or database is needed in this mode.
 */
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const shop = { shopId: 'shop_101', name: 'Lakshmi Sweets', category: 'sweets', approxDistanceM: 600 };
const match = { ...shop, priceFrom: 350, score: 0.86, why: ['Sells sweets', '0.6 km away', 'Prices start at ₹350, within budget'], aiGenerated: true };
const need = { id: id(1), category: 'sweets', budget: 2000, area: 'Jayanagar', neededBy: '2026-12-25', details: 'Sweets for 30 people for Christmas', createdAt: '2026-12-18T10:00:00Z' };
const pin = { ...shop, lat: 12.925, lng: 77.593, isNew: false };

const samples: Array<[method: 'get' | 'post' | 'patch' | 'delete' | 'put', path: string, status: number, body: unknown]> = [
  ['post', '/needs', 201, { need, extraction: { category: 'sweets', budget: 2000, source: 'rules', confidence: 0.85, missing: [] }, matches: [match], needsLocation: false }],
  ['get', '/needs', 200, { needs: [{ ...need, closed: false }] }],
  ['get', '/needs/:id', 200, { need: { ...need, closed: false, mine: true } }],
  ['patch', '/needs/:id', 200, { need }],
  ['delete', '/needs/:id', 204, null],
  ['post', '/listings', 201, { listing: { id: id(2), shopId: 'shop_101', title: 'Kaju katli 1 kg', price: 700, category: 'sweets', status: 'active', createdAt: '2026-12-18T10:00:00Z' } }],
  ['get', '/listings', 200, { listings: [{ id: id(2), shopId: 'shop_101', shopName: 'Lakshmi Sweets', title: 'Kaju katli 1 kg', price: 700, category: 'sweets', imageUrls: [], approxDistanceM: 600 }] }],
  ['patch', '/listings/:id', 200, { listing: { id: id(2), title: 'Kaju katli 1 kg', price: 680, status: 'active' } }],
  ['delete', '/listings/:id', 204, null],
  ['put', '/shop-location', 200, { shopId: 'shop_101', lat: 12.925, lng: 77.593, note: 'Stored rounded to about 100 m' }],
  ['post', '/talk-to-find', 201, { extraction: { category: 'sweets', budget: 2000, neededBy: '2026-12-25', source: 'rules', confidence: 0.85, missing: [] }, need, matches: [match, { ...match, shopId: 'shop_102', name: 'Ganesh Mithai', score: 0.74 }], clarifyingQuestion: null }],
  ['get', '/matches/:needId', 200, { matches: [match] }],
  ['get', '/new-and-nearby', 200, { shops: [{ ...shop, shopId: 'shop_150', name: 'Fresh Crumbs Bakery', category: 'bakery' }] }],
  ['get', '/map/sellers', 200, { sellers: [pin] }],
  ['get', '/map/competitors', 200, { category: 'sweets', competitors: [pin], summary: '5 sweets shops within 2 km, 2 new this month', aiGenerated: true }],
  ['get', '/map/launches', 200, { launches: [{ ...pin, isNew: true }] }],
  ['get', '/nearby/suppliers', 200, { suggestedCategories: ['wholesale-food', 'packaging'], suppliers: [{ shopId: 'sup_9', name: 'Anand Wholesale', category: 'wholesale-food', approxDistanceM: 1800, contact: 'via_app' }], aiGenerated: true }],
  ['get', '/prices/range', 200, { category: 'sweets', enoughData: true, count: 12, min: 250, p25: 400, median: 520, p75: 700, max: 1200, explanation: { position: 'typical', isEstimate: false, text: '₹500 is in the usual range for nearby sweets (₹400 to ₹700, middle about ₹520).' } }],
  ['get', '/area-scan', 200, { stats: { radiusKm: 3, competitors: 8, newThisMonth: 2, buyersAsking: 14, openNeeds: 9, medianPrice: 520, priceSamples: 12, gaps: [] }, summary: 'Within 3 km there are 8 sellers, 2 new this month. 14 buyers asked for something in the last 30 days (9 requests still open).', aiGenerated: true }],
  ['post', '/event-bundles', 201, { bundle: { id: id(3), eventType: 'birthday', guests: 40, budget: 20000, parts: [{ category: 'bakery', label: 'Cake', budgetShare: 6000, estimate: 1800, estimateIsGuess: false, matches: [match] }], quote: { estimatedTotal: 14500, withinBudget: true, note: "Based on each seller's lowest listed price. Final prices are agreed with the sellers.", aiGenerated: true } } }],
  ['post', '/custom-orders', 201, { order: { id: id(4), category: 'tailoring', summary: 'Looking for tailoring, budget about ₹1500.', aiGenerated: true } }],
  ['get', '/custom-orders', 200, { orders: [{ id: id(4), category: 'tailoring', summary: 'Looking for tailoring, budget about ₹1500.', status: 'open', responseCount: 2 }] }],
  ['get', '/custom-orders/:id', 200, { order: { id: id(4), category: 'tailoring' }, responses: [], mine: true }],
  ['post', '/custom-orders/:id/responses', 201, { response: { id: id(5) } }],
  ['patch', '/custom-orders/:id', 200, { order: { id: id(4), status: 'closed' } }],
  ['delete', '/custom-orders/:id', 204, null],
  ['post', '/group-buys', 201, { group: { id: id(6), targetQty: 20, joinedQty: 2, status: 'open' }, suggestedSellers: [shop], aiGenerated: true }],
  ['get', '/group-buys', 200, { groups: [{ id: id(6), title: 'Diwali dry fruit box', category: 'gifts', targetQty: 20, joinedQty: 11, deadline: '2026-12-30T00:00:00Z' }] }],
  ['post', '/group-buys/:id/join', 200, { group: { id: id(6), joinedQty: 12, targetQty: 20, status: 'open' } }],
  ['post', '/alerts', 201, { alert: { id: id(7), category: 'bakery', keywords: ['eggless'], maxPrice: 800, radiusM: 5000 } }],
  ['get', '/alerts', 200, { alerts: [{ id: id(7), category: 'bakery', keywords: ['eggless'], maxPrice: 800, radiusM: 5000, active: true }] }],
  ['delete', '/alerts/:id', 204, null],
  ['post', '/favourites', 201, { favourite: { shopId: 'shop_101' } }],
  ['get', '/favourites', 200, { favourites: [{ ...shop, lastDealAt: '2026-12-01T10:00:00Z' }] }],
  ['delete', '/favourites/:shopId', 204, null],
  ['get', '/favourites/:shopId/reorder', 200, { draft: { category: 'sweets', details: 'Kaju katli 1 kg', budget: 700, preferredShopId: 'shop_101', basedOnDealFrom: '2026-12-01T10:00:00Z' } }],
  ['get', '/notifications', 200, { notifications: [{ id: id(8), type: 'need_nearby', title: 'Someone nearby wants sweets', body: 'Sweets for 30 people', data: { needId: id(1) }, readAt: null, createdAt: '2026-12-18T10:05:00Z' }] }],
  ['post', '/notifications/read', 200, { marked: 1 }],
];

export function stubRouter(): Router {
  const r = Router();
  for (const [method, path, status, body] of samples) {
    r[method](path, (_req, res) => {
      res.set('x-stub', 'true');
      if (status === 204) res.status(204).end();
      else res.status(status).json(body);
    });
  }
  return r;
}

export const stubCount = samples.length;
