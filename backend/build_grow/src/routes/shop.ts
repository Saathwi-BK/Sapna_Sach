// Features 3, 4, 5, 6, 47, 62, 63, 66. Owns writes to the shared shops table.
import { z } from 'zod';
import sharp from 'sharp';
import { LANGUAGE_CODES } from '../../ai/functions.ts';
import { maskPersonalData, maskDeep } from '../../ai/mask.ts';
import { renderLogo } from '../../ai/poster.ts';
import { route, bad, notFound, sniff, saveFile, getDoc, putDoc, addItem, listItems, userLanguage, myShop, type Ctx } from '../lib.ts';
import { refreshShopBadges } from './trust.ts';

const price = z.object({ name: z.string().min(1).max(100), price: z.number().nonnegative().nullable() });
const profile = z.object({ skills: z.array(z.string().max(80)).max(30), work: z.string().max(500), prices: z.array(price).max(50), problems: z.array(z.string().max(300)).max(20) });
const business = z.object({ businessName: z.string().min(2).max(80), category: z.string().min(2).max(40), yearsRunning: z.number().int().min(0).max(100), about: z.string().max(1000) });
const shop = z.object({
  name: z.string().min(2).max(80), category: z.string().min(2).max(40), description: z.string().max(1000).default(''),
  languages: z.array(z.enum(LANGUAGE_CODES)).min(1).max(10), status: z.enum(['draft', 'published', 'paused']).default('draft'),
});
const location = z.object({
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  // Area name only: no house numbers or full address.
  areaName: z.string().min(2).max(60).regex(/^(?:[^\d\n#/]|\d{1,2}(?:st|nd|rd|th)\b)+$/i, 'Give only the area and city name'),
});
const payment = z.object({
  upiId: z.string().regex(/^[\w.-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/, 'This UPI ID does not look right').optional(),
  showUpi: z.boolean().default(false), delivery: z.boolean().default(false), pickup: z.boolean().default(true), note: z.string().max(300).default(''),
});
const brandKit = z.object({ name: z.string().min(2).max(60), colours: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).length(3), story: z.string().max(2000) });
const page = z.object({ headline: z.string().max(100), about: z.string().max(1500), services: z.array(price).max(50) });

// About a 1.1 km grid: returns the cell centre, so repeated edits cannot narrow down the exact point.
export const approximate = (n: number) => Number((Math.floor(n * 100) / 100 + 0.005).toFixed(3));

function draftInput({ deps, user, body, file }: Ctx) {
  if (!file && !body.text) throw bad('Send a photo, a voice note or some text');
  const t = file ? sniff(file.buffer)! : null;
  return async () => deps.ai.draftShopFromInput(user.id, { text: body.text, language: await userLanguage(deps.db, user.id) }, t ? { mime: t.mime, data: file!.buffer } : undefined);
}
async function requireShop(c: Ctx) {
  const s = await myShop(c.deps.db, c.user.id);
  if (!s) throw bad('Create your shop first');
  return s;
}
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'shop';

const shopSample = { id: '00000000-0000-4000-8000-000000000002', ownerId: '00000000-0000-4000-8000-000000000001', name: 'Home Pickles', category: 'food', description: 'Homemade pickles', languages: ['en', 'kn'], status: 'published', createdAt: '2026-12-01T00:00:00.000Z', approxLat: 12.975, approxLng: 77.595, approxAreaName: 'Jayanagar', verificationLevel: 1, badges: [] };
const draftSample = { name: 'Home Pickles', category: 'food', description: 'Homemade pickles', items: [{ name: 'Mango pickle 500g', price: 150 }], confidence: 'low', aiGuess: true, label: 'AI guess, please check', sample: true };

export const shopRoutes = [
  route({ method: 'post', path: '/profile/extract', features: [3], summary: 'Draft a skill profile from speech text (not saved)', body: z.object({ text: z.string().min(2).max(3000) }),
    sample: { skills: ['pickle making'], work: 'Home food', prices: [], problems: [], aiGuess: true, label: 'AI guess, please check', sample: true },
    handler: async ({ deps, user, body }) => deps.ai.extractProfile(user.id, body.text, await userLanguage(deps.db, user.id)) }),
  route({ method: 'put', path: '/profile', features: [3], summary: 'Save the confirmed skill profile', body: profile, sample: { skills: ['pickle making'], work: 'Home food', prices: [], problems: [] },
    handler: async ({ deps, user, body }) => putDoc(deps.db, user.id, 'profile', body) }),
  route({ method: 'get', path: '/profile', features: [3], summary: 'Get my skill profile', sample: null, handler: async ({ deps, user }) => getDoc(deps.db, user.id, 'profile') }),
  route({ method: 'put', path: '/business-profile', features: [63], summary: 'Save profile of an existing business', body: business, sample: { businessName: 'Home Pickles', category: 'food', yearsRunning: 3, about: '' },
    handler: async ({ deps, user, body }) => putDoc(deps.db, user.id, 'business', body) }),
  route({ method: 'get', path: '/business-profile', features: [63], summary: 'Get business profile', sample: null, handler: async ({ deps, user }) => getDoc(deps.db, user.id, 'business') }),
  route({ method: 'post', path: '/shop/draft', features: [4, 63, 66], summary: 'Photo, voice or text to a shop draft (not saved)', upload: { kinds: ['image', 'audio', 'video'], required: false },
    body: z.object({ text: z.string().max(3000).optional() }), sample: draftSample, handler: async c => draftInput(c)() }),
  route({ method: 'post', path: '/uploads/image', features: [4, 66], summary: 'Upload a public shop photo (do not use for documents)', upload: { kinds: ['image'], required: true }, sample: { id: '00000000-0000-4000-8000-000000000003', url: 'https://example.com/photo.jpg' },
    handler: async ({ deps, user, file }) => {
      // Re-encode: this drops EXIF data, including the GPS position where the photo was taken.
      const clean = await sharp(file!.buffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()
        .catch(() => { throw bad('This photo could not be read'); });
      return saveFile(deps, user.id, 'shop_photo', clean, 'image/jpeg', 'jpg', true);
    } }),
  route({ method: 'put', path: '/shop', features: [4], summary: 'Create or edit my shop (phone numbers are removed from public text)', body: shop, sample: shopSample,
    handler: async ({ deps, user, body }) => {
      await userLanguage(deps.db, user.id); // refuses a still-valid token of a deleted account
      await deps.db.query(`insert into shops ("ownerId",name,category,description,languages,status) values ($1,$2,$3,$4,$5,$6)
        on conflict ("ownerId") do update set name=excluded.name, category=excluded.category, description=excluded.description, languages=excluded.languages, status=excluded.status`,
        [user.id, maskPersonalData(body.name), maskPersonalData(body.category), maskPersonalData(body.description), body.languages, body.status]);
      const [loc] = await deps.db.query<{ lat: number; lng: number }>('select lat,lng from build_private_locations where user_id=$1', [user.id]);
      const saved = await getDoc<{ areaName: string }>(deps.db, user.id, 'area');
      if (loc) await deps.db.query(`update shops set "approxLat"=$2,"approxLng"=$3,"approxAreaName"=$4 where "ownerId"=$1`, [user.id, approximate(loc.lat), approximate(loc.lng), saved?.areaName ?? null]);
      await refreshShopBadges(deps.db, user.id);
      return myShop(deps.db, user.id);
    } }),
  route({ method: 'get', path: '/shop', features: [4], summary: 'Get my shop', sample: shopSample, handler: async ({ deps, user }) => myShop(deps.db, user.id) }),
  route({ method: 'put', path: '/shop/location', features: [47], summary: 'Save exact location privately; share only the approximate area', body: location, sample: { approxLat: 12.975, approxLng: 77.595, approxAreaName: 'Jayanagar' },
    handler: async ({ deps, user, body }) => {
      await deps.db.query(`insert into build_private_locations (user_id,lat,lng) values ($1,$2,$3) on conflict (user_id) do update set lat=excluded.lat, lng=excluded.lng`, [user.id, body.lat, body.lng]);
      await putDoc(deps.db, user.id, 'area', { areaName: body.areaName });
      const out = { approxLat: approximate(body.lat), approxLng: approximate(body.lng), approxAreaName: body.areaName };
      await deps.db.query(`update shops set "approxLat"=$2,"approxLng"=$3,"approxAreaName"=$4 where "ownerId"=$1 and status<>'deleted'`, [user.id, out.approxLat, out.approxLng, out.approxAreaName]);
      return out;
    } }),
  route({ method: 'post', path: '/shop/listings', features: [4], summary: 'Add a listing with category and price', body: z.object({ title: z.string().min(1).max(100), category: z.string().max(40), price: z.number().nonnegative().nullable(), photoUrl: z.string().url().max(500).optional() }),
    sample: { id: '00000000-0000-4000-8000-000000000004', data: { title: 'Mango pickle', category: 'food', price: 150 } },
    handler: async c => { await requireShop(c); return addItem(c.deps.db, c.user.id, 'listing', { ...c.body, title: maskPersonalData(c.body.title) }); } }),
  route({ method: 'get', path: '/shop/listings', features: [4], summary: 'My listings', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'listing', 200) }),
  route({ method: 'delete', path: '/shop/listings/:id', features: [4], summary: 'Remove a listing', sample: { ok: true },
    handler: async ({ deps, user, params }) => {
      const r = await deps.db.query(`delete from build_items where id=$1 and user_id=$2 and kind='listing' returning id`, [params.id, user.id]);
      if (!r.length) throw notFound('Listing');
      return { ok: true };
    } }),
  route({ method: 'post', path: '/brand-kit/generate', features: [5], summary: 'Suggest names, colours and story, with a template logo', body: z.object({ about: z.string().min(2).max(1000) }),
    sample: { names: ['Ghar Ka Swad'], colours: ['#8A2D1C', '#F4B942', '#2F6B3A'], story: 'Made at home.', logoSvg: '<svg/>', aiGuess: true, label: 'AI guess, please check', sample: true },
    handler: async ({ deps, user, body }) => {
      const k = await deps.ai.generateBrandKit(user.id, { about: body.about, language: await userLanguage(deps.db, user.id) });
      return { ...k, logoSvg: renderLogo(k.names[0], k.colours) };
    } }),
  route({ method: 'put', path: '/brand-kit', features: [5], summary: 'Save the chosen brand kit and logo file', body: brandKit, sample: { name: 'Ghar Ka Swad', colours: ['#8A2D1C', '#F4B942', '#2F6B3A'], story: '', logoUrl: 'https://example.com/logo.svg' },
    handler: async ({ deps, user, body }) => {
      const logo = await saveFile(deps, user.id, 'logo', Buffer.from(renderLogo(body.name, body.colours)), 'image/svg+xml', 'svg', true);
      return putDoc(deps.db, user.id, 'brandkit', { ...body, logoUrl: logo.url });
    } }),
  route({ method: 'get', path: '/brand-kit', features: [5], summary: 'Get my brand kit', sample: null, handler: async ({ deps, user }) => getDoc(deps.db, user.id, 'brandkit') }),
  route({ method: 'put', path: '/payment-details', features: [62, 71], summary: 'Own UPI and delivery details. The app never handles money', body: payment, sample: { upiId: 'name@bank', showUpi: false, delivery: true, pickup: true, note: '' },
    handler: async ({ deps, user, body }) => putDoc(deps.db, user.id, 'payment', body) }),
  route({ method: 'get', path: '/payment-details', features: [62, 71], summary: 'Get my UPI and delivery details', sample: null, handler: async ({ deps, user }) => getDoc(deps.db, user.id, 'payment') }),
  route({ method: 'post', path: '/shop/page/draft', features: [6], summary: 'Draft page text and services from my profile', sample: { headline: 'Home Pickles', about: 'Homemade pickles', services: [], aiGuess: true, label: 'AI guess, please check', sample: true },
    handler: async c => {
      const s = await requireShop(c);
      const p = await getDoc(c.deps.db, c.user.id, 'profile');
      // Built from the user's own confirmed data, so nothing is invented.
      const d = await c.deps.ai.draftShopFromInput(c.user.id, { text: JSON.stringify({ shop: { name: s.name, category: s.category, description: s.description }, profile: p }), language: await userLanguage(c.deps.db, c.user.id) });
      return { headline: d.name, about: d.description, services: d.items, aiGuess: d.aiGuess, label: d.label, sample: d.sample };
    } }),
  route({ method: 'put', path: '/shop/page', features: [6, 70], summary: 'Publish page. Phone is shown only if showContact is true', body: page.extend({ showContact: z.boolean().default(false) }), sample: { slug: 'home-pickles-1a2b3c', url: 'http://localhost:3000/s/home-pickles-1a2b3c' },
    handler: async c => {
      const s = await requireShop(c);
      const { showContact, ...content } = c.body;
      const clean = maskDeep(content);
      const [r] = await c.deps.db.query<{ slug: string }>(`insert into build_shop_pages (shop_id,user_id,slug,page,show_contact) values ($1,$2,$3,$4,$5)
        on conflict (shop_id) do update set page=excluded.page, show_contact=excluded.show_contact returning slug`,
        [s.id, c.user.id, `${slugify(s.name)}-${s.id.slice(0, 6)}`, JSON.stringify(clean), showContact]);
      return { slug: r.slug, url: `${c.deps.config.webUrl}/s/${r.slug}` };
    } }),
  route({ method: 'get', path: '/shop/page/stats', features: [6], summary: 'View count', sample: { slug: 'home-pickles-1a2b3c', views: 12 },
    handler: async ({ deps, user }) => (await deps.db.query('select slug, views from build_shop_pages where user_id=$1', [user.id]))[0] ?? null }),
  route({ method: 'get', path: '/public/shops/:slug', features: [6, 47, 62], auth: 'none', summary: 'Public shop page (published shops only)', sample: { name: 'Home Pickles', category: 'food', headline: 'Home Pickles', about: '', services: [], photos: [], areaName: 'Jayanagar', badges: [], contact: null, payment: { upiId: null, delivery: true, pickup: true, note: '' } },
    handler: async ({ deps, params }) => {
      const [r] = await deps.db.query(`update build_shop_pages p set views=views+1 from shops s, build_users u
        where p.slug=$1 and s.id=p.shop_id and s.status='published' and u.id=p.user_id
        returning p.user_id, p.page, p.show_contact, u.phone, s.name, s.category, s."approxAreaName", s.badges`, [params.slug]);
      if (!r) throw notFound('Shop');
      const pay = await getDoc(deps.db, r.user_id, 'payment');
      const photos = await deps.db.query<{ path: string }>(`select path from build_files where user_id=$1 and purpose='shop_photo' order by created_at desc limit 10`, [r.user_id]);
      // Many UPI IDs contain a phone number: hide those unless the owner shares contact.
      const upiOk = pay?.showUpi && (r.show_contact || !/\d{10}/.test(pay.upiId ?? ''));
      return {
        name: r.name, category: r.category, ...r.page, areaName: r.approxAreaName, badges: r.badges,
        photos: await Promise.all(photos.map(p => deps.storage.url(p.path, true))),
        contact: r.show_contact && r.phone ? { call: `tel:${r.phone}`, whatsapp: `https://wa.me/${r.phone.slice(1)}` } : null,
        payment: pay ? { upiId: upiOk ? pay.upiId : null, delivery: pay.delivery, pickup: pay.pickup, note: maskPersonalData(pay.note) } : null,
      };
    } }),
];
