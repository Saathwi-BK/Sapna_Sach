import { createHash } from 'node:crypto';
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
/** Stable uuid from a name, so seeding twice gives the same ids (Part 2 uses uuid ids). */
const uid = (name: string): string =>
  createHash('md5').update(name).digest('hex').replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, '$1-$2-4$3-8$4-$5');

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
    const id = uid(`shop_${100 + n}`);
    const owner = uid(`seller_${100 + n}`);
    const shopLat = area.lat + (rnd() - 0.5) * 0.03;
    const shopLng = area.lng + (rnd() - 0.5) * 0.03;
    const ageDays = rnd() < 0.2 ? Math.floor(rnd() * 25) : 40 + Math.floor(rnd() * 600); // about 1 in 5 is new
    await query(
      `INSERT INTO shops (id, "ownerId", name, category, languages, status, "createdAt")
       VALUES ($1,$2,$3,$4,$5,'published', now() - ($6 || ' days')::interval)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category`,
      [id, owner, `${pick(kind.names)} ${area.name}`, kind.category, rnd() < 0.5 ? ['en', 'kn'] : ['en', 'hi'], String(ageDays)],
    );
    await query(
      `INSERT INTO find_shop_profiles (shop_id, kind, tags) VALUES ($1,'retail',$2)
       ON CONFLICT (shop_id) DO UPDATE SET tags = EXCLUDED.tags, updated_at = now()`,
      [id, kind.tags],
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
  const id = uid(`sup_${i + 1}`);
  await query(
    `INSERT INTO shops (id, "ownerId", name, category, status) VALUES ($1,$2,$3,$4,'published') ON CONFLICT (id) DO NOTHING`,
    [id, uid(`supplier_${i + 1}`), `${area.name} Wholesale`, i % 2 === 0 ? 'wholesale-food' : 'packaging'],
  );
  await query(`INSERT INTO find_shop_profiles (shop_id, kind) VALUES ($1,'supplier') ON CONFLICT (shop_id) DO NOTHING`, [id]);
  await query(
    `INSERT INTO find_shop_locations (shop_id, geog) VALUES ($1, ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography) ON CONFLICT (shop_id) DO NOTHING`,
    [id, area.lat, area.lng],
  );
}
console.log(`Seeded ${shopIds.length} shops across ${AREAS.length} areas.`);

const secret = process.env.AUTH_JWT_SECRET ?? process.env.JWT_SECRET;
if (secret) {
  // Part 2 token format: role "user" or "admin"; a seller is a user who owns a shop.
  const tok = (sub: string): string => jwt.sign({ role: 'user' }, secret, { algorithm: 'HS256', subject: sub, issuer: 'sapna-sach', expiresIn: '30d' });
  const first = shopIds[0]!;
  console.log('\nTest accounts (Bearer tokens, valid 30 days):');
  console.log('buyer  (no shop)', tok(uid('buyer_test')));
  console.log('seller (owns', first.id + ')', tok(first.owner));
} else {
  console.log('Set AUTH_JWT_SECRET to also print test tokens.');
}
await closeDb();
