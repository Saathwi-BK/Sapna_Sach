import jwt from 'jsonwebtoken';
import { closeDb, query } from '../src/db.js';

/**
 * Seed data for local development and demos: 60 sample sellers across 3 Bengaluru areas,
 * about 150 listings, and a few test accounts. Safe to run again (it upserts).
 * Needs the dev stubs: npm run migrate:dev
 */
let seedState = 42;
const rnd = (): number => {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
};
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)] as T;

const AREAS = [
  { name: 'Jayanagar', lat: 12.9250, lng: 77.5938 },
  { name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { name: 'Malleshwaram', lat: 13.0035, lng: 77.5646 },
];
const KINDS: Array<{ category: string; names: string[]; items: Array<[string, number, number]>; tags: string[] }> = [
  { category: 'sweets', names: ['Lakshmi Sweets', 'Ganesh Mithai', 'Sri Krishna Sweets', 'Anand Mithai'], items: [['Kaju katli 1 kg', 650, 900], ['Mysore pak 500 g', 250, 400], ['Laddu box', 300, 500]], tags: ['diwali', 'wedding', 'festival'] },
  { category: 'bakery', names: ['Fresh Crumbs Bakery', 'Cake Corner', 'Oven Door'], items: [['Chocolate cake 1 kg', 500, 900], ['Eggless cupcakes box', 300, 600], ['Birthday cake custom', 700, 1500]], tags: ['birthday', 'anniversary'] },
  { category: 'flowers', names: ['Petal Pot', 'Mallige Flowers', 'Bloom Stall'], items: [['Rose bouquet', 250, 600], ['Jasmine garland', 80, 200]], tags: ['wedding', 'puja'] },
  { category: 'tailoring', names: ['Ideal Tailors', 'Stitch Studio', 'Sapna Boutique'], items: [['Blouse stitching', 300, 600], ['Alteration', 100, 250]], tags: ['wedding'] },
  { category: 'catering', names: ['Annapoorna Catering', 'Home Feast', 'Spice Route Caterers'], items: [['Veg meals per plate', 120, 250], ['Biryani per kg', 400, 700]], tags: ['wedding', 'birthday', 'housewarming'] },
  { category: 'decoration', names: ['Balloon Bazaar', 'Festive Decor'], items: [['Birthday balloon decor', 1500, 4000], ['Stage decoration', 8000, 20000]], tags: ['birthday', 'wedding'] },
  { category: 'photography', names: ['Candid Clicks', 'Lens Story'], items: [['Event photography half day', 5000, 9000]], tags: ['wedding', 'birthday'] },
  { category: 'gifts', names: ['Gift Garden', 'Hamper House'], items: [['Return gift set of 10', 600, 1500]], tags: ['birthday', 'festival'] },
];

const shopIds: Array<{ id: string; owner: string }> = [];
let n = 0;
for (const area of AREAS) {
  for (let i = 0; i < 20; i++) {
    const kind = KINDS[i % KINDS.length]!;
    n++;
    const id = `shop_${100 + n}`;
    const owner = `seller_${100 + n}`;
    const shopLat = area.lat + (rnd() - 0.5) * 0.03;
    const shopLng = area.lng + (rnd() - 0.5) * 0.03;
    const ageDays = rnd() < 0.2 ? Math.floor(rnd() * 25) : 40 + Math.floor(rnd() * 600); // about 1 in 5 is new
    await query(
      `INSERT INTO shops (id, owner_id, name, category, kind, languages, tags, created_at)
       VALUES ($1,$2,$3,$4,'retail',$5,$6, now() - ($7 || ' days')::interval)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category`,
      [id, owner, `${pick(kind.names)} ${area.name}`, kind.category, rnd() < 0.5 ? ['en', 'kn'] : ['en', 'hi'], kind.tags, String(ageDays)],
    );
    await query(
      `INSERT INTO find_shop_locations (shop_id, geog) VALUES ($1, ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography)
       ON CONFLICT (shop_id) DO UPDATE SET geog = EXCLUDED.geog`,
      [id, Math.round(shopLat * 1000) / 1000, Math.round(shopLng * 1000) / 1000],
    );
    shopIds.push({ id, owner });
    await query(`DELETE FROM find_listings WHERE shop_id = $1`, [id]);
    for (const [title, lo, hi] of kind.items) {
      await query(`INSERT INTO find_listings (seller_id, shop_id, title, price, category) VALUES ($1,$2,$3,$4,$5)`, [owner, id, title, Math.round(lo + rnd() * (hi - lo)), kind.category]);
    }
  }
}
// A few suppliers for the "nearby suppliers" screen.
for (const [i, area] of AREAS.entries()) {
  const id = `sup_${i + 1}`;
  await query(
    `INSERT INTO shops (id, owner_id, name, category, kind) VALUES ($1,$2,$3,$4,'supplier') ON CONFLICT (id) DO NOTHING`,
    [id, `supplier_${i + 1}`, `${area.name} Wholesale`, i % 2 === 0 ? 'wholesale-food' : 'packaging'],
  );
  await query(
    `INSERT INTO find_shop_locations (shop_id, geog) VALUES ($1, ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography) ON CONFLICT (shop_id) DO NOTHING`,
    [id, area.lat, area.lng],
  );
}
console.log(`Seeded ${shopIds.length} shops across ${AREAS.length} areas.`);

const secret = process.env.JWT_SECRET;
if (secret) {
  const tok = (sub: string, role: string, shopId?: string): string => jwt.sign({ sub, role, ...(shopId ? { shopId } : {}) }, secret, { algorithm: 'HS256', expiresIn: '30d' });
  const first = shopIds[0]!;
  console.log('\nTest accounts (Bearer tokens, valid 30 days):');
  console.log('buyer  buyer_test      ', tok('buyer_test', 'buyer'));
  console.log('seller', first.owner, tok(first.owner, 'seller', first.id));
} else {
  console.log('Set JWT_SECRET to also print test tokens.');
}
await closeDb();
