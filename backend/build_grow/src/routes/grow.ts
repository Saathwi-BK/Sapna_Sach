// Features 13, 14, 15, 16, 30, 32, 33, 34
import { z } from 'zod';
import { route, bad, notFound, HttpError, saveFile, getDoc, putDoc, addItem, listItems, userLanguage, myShop, trustedList, type Deps } from '../lib.ts';
import { renderPoster } from '../../ai/poster.ts';
import { healthScore } from '../health.ts';
import { LANGUAGES, LANGUAGE_CODES } from '../../ai/functions.ts';

const ai = { aiGuess: true, label: 'AI guess, please check', sample: true };
const platform = z.enum(['whatsapp_business', 'instagram', 'facebook', 'google_business']);
export const GUIDES: Record<string, { key: string; text: string }[]> = {
  whatsapp_business: ['Install WhatsApp Business', 'Register your business number', 'Add name and category', 'Paste your description', 'Add your products'].map((text, i) => ({ key: `s${i + 1}`, text })),
  instagram: ['Create an account', 'Switch to a professional account', 'Paste your bio', 'Add a profile photo', 'Post your first product'].map((text, i) => ({ key: `s${i + 1}`, text })),
  facebook: ['Create a Page', 'Choose a category', 'Paste your About text', 'Add photos', 'Publish your first post'].map((text, i) => ({ key: `s${i + 1}`, text })),
  google_business: ['Open Google Business Profile', 'Add your business name', 'Choose service area (do not show home address)', 'Complete Google verification', 'Add photos and hours'].map((text, i) => ({ key: `s${i + 1}`, text })),
};
const PLATFORM_NAMES: Record<string, string> = { whatsapp_business: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', google_business: 'Google Business' };
// Phase 2 alternative to auto-posting: remind, then the owner shares with the phone's own share sheet.
const SHARE_STEPS: Record<string, string[]> = {
  whatsapp_business: ['Tap Share to WhatsApp', 'Choose a chat or your Status', 'Send'],
  instagram: ['Tap Copy text', 'Open Instagram and add your photo', 'Paste the text and post'],
  facebook: ['Tap Copy text', 'Open your Facebook Page', 'Paste the text, add a photo and post'],
  google_business: ['Tap Copy text', 'Open Google Business Profile, Add update', 'Paste the text and post'],
};
const cost = z.object({ product: z.string().min(1).max(100), materials: z.array(z.object({ name: z.string().max(80), cost: z.number().nonnegative() })).min(1).max(50), labourHours: z.number().nonnegative(), hourlyRate: z.number().nonnegative(), otherCosts: z.number().nonnegative().default(0), units: z.number().int().positive(), marginPercent: z.number().min(0).max(500) });
export function calculateCost(i: z.infer<typeof cost>) {
  const r = (n: number) => Math.round(n * 100) / 100;
  const materials = i.materials.reduce((s, m) => s + m.cost, 0), labour = i.labourHours * i.hourlyRate;
  const total = materials + labour + i.otherCosts, perUnit = total / i.units;
  return { materials: r(materials), labour: r(labour), totalCost: r(total), costPerUnit: r(perUnit), suggestedPricePerUnit: r(perUnit * (1 + i.marginPercent / 100)) };
}
// shop_stats is created and written by Part 3, keyed by the seller's user id (Part 3's
// "shopId" = shops."ownerId"; one shop per user). The real shop id is accepted too.
// Until Part 3 has run its migration the
// table may not exist: then the score uses profile data only, like for a new seller.
async function shopStats(d: Deps, shopId: string) {
  try {
    const [r] = await d.db.query(`select response_time_avg as "responseTimeAvg", rating_avg as "ratingAvg", review_count as "reviewCount"
      from shop_stats where shop_id in ($1::text, (select "ownerId"::text from shops where id = $1::uuid))
      order by (shop_id = $1::text) desc limit 1`, [shopId]);
    return r ?? null;
  } catch (e) {
    if ((e as { code?: string }).code === '42P01') return null; // table does not exist yet
    throw e;
  }
}
async function context(d: Deps, userId: string) {
  const shop = await myShop(d.db, userId);
  const stats = shop ? await shopStats(d, shop.id) : null;
  return { shop, stats: stats ?? null, profile: await getDoc(d.db, userId, 'profile'), language: await userLanguage(d.db, userId) };
}
async function score(d: Deps, userId: string) {
  const c = await context(d, userId);
  const [{ n }] = await d.db.query<{ n: number }>(`select count(*)::int as n from build_items where user_id=$1 and kind='listing'`, [userId]);
  return { ...c, health: healthScore({ shop: c.shop, listings: n, hasProfile: !!c.profile, stats: c.stats }) };
}

export const growRoutes = [
  route({ method: 'post', path: '/ads', features: [13], summary: 'Ad text plus a template poster (SVG); saved as draft', body: z.object({ product: z.string().min(2).max(200), price: z.number().nonnegative().optional(), offer: z.string().max(200).optional(), festival: z.string().max(60).optional(), style: z.enum(['bold', 'light']).default('bold') }),
    sample: { id: '00000000-0000-4000-8000-000000000009', posterUrl: 'https://example.com/poster.svg', posterHeadline: 'Fresh Pickles', posterText: '', caption: '', whatsappText: '', reelScript: '', festivalOffer: '', ...ai },
    handler: async ({ deps, user, body }) => {
      const brand = await getDoc(deps.db, user.id, 'brandkit'), shop = await myShop(deps.db, user.id);
      const ad = await deps.ai.generateAd(user.id, { ...body, brand: brand && { name: brand.name, story: brand.story }, language: await userLanguage(deps.db, user.id) });
      const svg = renderPoster({ headline: ad.posterHeadline, text: ad.posterText, shopName: brand?.name ?? shop?.name ?? '', template: body.style, colours: brand?.colours });
      const poster = await saveFile(deps, user.id, 'poster', Buffer.from(svg), 'image/svg+xml', 'svg', true);
      const item = await addItem(deps.db, user.id, 'ad', { ...ad, posterUrl: poster.url, input: body });
      return { id: item.id, posterUrl: poster.url, ...ad };
    } }),
  route({ method: 'get', path: '/ads', features: [13], summary: 'My saved ads', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'ad') }),
  route({ method: 'get', path: '/festivals', features: [14], summary: 'Upcoming festivals and seasons (admin-entered dates)', sample: [{ id: '00000000-0000-4000-8000-000000000011', name: 'Sample festival', date: '2027-01-15', categories: ['food'] }],
    handler: async ({ deps }) => deps.db.query(`select id, name, date::text as date, categories from build_festivals where date>=current_date order by date limit 20`) }),
  route({ method: 'put', path: '/admin/festivals', features: [14], auth: 'admin', summary: 'Add or edit a festival date', body: z.object({ name: z.string().min(2).max(80), date: z.string().date(), categories: z.array(z.string().max(40)).max(20).default([]) }), sample: { ok: true },
    handler: async ({ deps, body }) => { await deps.db.query('insert into build_festivals (name,date,categories) values ($1,$2,$3) on conflict (name,date) do update set categories=excluded.categories', [body.name, body.date, body.categories]); return { ok: true }; } }),
  route({ method: 'post', path: '/festivals/:id/offers', features: [14], summary: 'Offer ideas for this festival and my business', sample: { offers: ['Gift pack'], ...ai },
    handler: async ({ deps, user, params }) => {
      const [f] = await deps.db.query('select name, date::text as date from build_festivals where id=$1', [params.id]);
      if (!f) throw notFound('Festival');
      const s = await myShop(deps.db, user.id);
      return deps.ai.generateOffers(user.id, { festival: f, category: s?.category ?? 'general', language: await userLanguage(deps.db, user.id) });
    } }),
  route({ method: 'post', path: '/festivals/:id/remind', features: [14], summary: 'Remind me N days before', body: z.object({ daysBefore: z.number().int().min(1).max(60) }), sample: { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const [f] = await deps.db.query('select name, date::text as date from build_festivals where id=$1', [params.id]);
      if (!f) throw notFound('Festival');
      const due = new Date(new Date(`${f.date}T09:00:00+05:30`).getTime() - body.daysBefore * 86_400_000);
      await deps.db.query('insert into build_reminders (user_id,message,due_at) values ($1,$2,$3)', [user.id, `${f.name} is coming. Plan your offer.`, due.toISOString()]);
      return { ok: true };
    } }),
  route({ method: 'get', path: '/notifications', features: [10, 14, 34], summary: 'In-app notifications (also sent as Web Push if the browser subscribed)', sample: [], handler: async ({ deps, user }) => deps.db.query('select id,message,read,created_at from build_notifications where user_id=$1 order by created_at desc limit 50', [user.id]) }),
  route({ method: 'post', path: '/notifications/read', features: [10, 14, 34], summary: 'Mark all read', sample: { ok: true }, handler: async ({ deps, user }) => { await deps.db.query('update build_notifications set read=true where user_id=$1', [user.id]); return { ok: true }; } }),
  route({ method: 'get', path: '/social/guides', features: [15], summary: 'Setup steps per platform and my ticks', sample: { guides: GUIDES, done: {} },
    handler: async ({ deps, user }) => ({ guides: GUIDES, done: (await getDoc(deps.db, user.id, 'social')) ?? {} }) }),
  route({ method: 'put', path: '/social/guides/:platform', features: [15], summary: 'Save finished steps', body: z.object({ done: z.array(z.string().max(5)).max(10) }), sample: { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const p = platform.safeParse(params.platform); if (!p.success) throw notFound('Platform');
      await putDoc(deps.db, user.id, 'social', { ...(await getDoc(deps.db, user.id, 'social')), [p.data]: body.done });
      return { ok: true };
    } }),
  route({ method: 'post', path: '/social/text', features: [15], summary: 'Pre-filled profile text with copy fields', body: z.object({ platform }), sample: { displayName: 'Home Pickles', bio: '', about: '', ...ai },
    handler: async ({ deps, user, body }) => { const s = await myShop(deps.db, user.id); if (!s) throw bad('Create your shop first'); return deps.ai.generateSocialSetupText(user.id, { platform: body.platform, business: { name: s.name, category: s.category, description: s.description }, language: await userLanguage(deps.db, user.id) }); } }),
  route({ method: 'post', path: '/social/posts', features: [16], summary: 'Phase 2: draft a post for a date (owner approves, then shares when reminded)', body: z.object({ platform, topic: z.string().min(2).max(300), scheduledAt: z.string().datetime({ offset: true }) }), sample: { id: '00000000-0000-4000-8000-000000000012', data: { status: 'draft' } },
    handler: async ({ deps, user, body }) => {
      const ad = await deps.ai.generateAd(user.id, { product: body.topic, language: await userLanguage(deps.db, user.id) });
      return addItem(deps.db, user.id, 'social_post', { ...body, text: ad.caption, status: 'draft', aiGuess: true, sample: ad.sample });
    } }),
  route({ method: 'get', path: '/social/posts', features: [16], summary: 'Phase 2: my post queue', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'social_post') }),
  route({ method: 'post', path: '/social/posts/:id/approve', features: [16], summary: 'Approve: at the scheduled time the owner gets a reminder and shares in one tap. Nothing is auto-posted',
    sample: { status: 'approved', willAutoPost: false, remindAt: '2099-01-01T10:00:00.000Z' },
    handler: async ({ deps, user, params }) => {
      const [p] = await deps.db.query<{ data: any }>(`update build_items set data=jsonb_set(data,'{status}','"approved"') where id=$1 and user_id=$2 and kind='social_post' and data->>'status'='draft' returning data`, [params.id, user.id]);
      if (!p) throw notFound('Draft post');
      const remindAt = new Date(Math.max(Date.now(), new Date(p.data.scheduledAt).getTime())).toISOString();
      await deps.db.query('insert into build_reminders (user_id,message,due_at) values ($1,$2,$3)',
        [user.id, `Time to share your ${PLATFORM_NAMES[p.data.platform] ?? 'social'} post. Open Sapna Sach and tap Share.`, remindAt]);
      return { status: 'approved', willAutoPost: false, remindAt };
    } }),
  route({ method: 'get', path: '/social/posts/:id/share', features: [16], summary: 'Text and links to share an approved post in one tap (use the phone share sheet for photos)',
    sample: { platform: 'instagram', text: 'Taste of home.', whatsappUrl: 'https://wa.me/?text=Taste%20of%20home.', steps: ['Tap Share', 'Choose Instagram', 'Paste the text'] },
    handler: async ({ deps, user, params }) => {
      const [p] = await deps.db.query<{ data: any }>(`select data from build_items where id=$1 and user_id=$2 and kind='social_post' and data->>'status' in ('approved','shared')`, [params.id, user.id]);
      if (!p) throw notFound('Approved post');
      return { platform: p.data.platform, text: p.data.text, whatsappUrl: `https://wa.me/?text=${encodeURIComponent(p.data.text)}`, steps: SHARE_STEPS[p.data.platform] ?? [] };
    } }),
  route({ method: 'post', path: '/social/posts/:id/shared', features: [16], summary: 'Owner says they posted it', sample: { status: 'shared' },
    handler: async ({ deps, user, params }) => {
      const r = await deps.db.query(`update build_items set data=jsonb_set(data,'{status}','"shared"') where id=$1 and user_id=$2 and kind='social_post' and data->>'status'='approved' returning id`, [params.id, user.id]);
      if (!r.length) throw notFound('Approved post');
      return { status: 'shared' };
    } }),
  route({ method: 'post', path: '/assistant/chat', features: [30], summary: 'Business helper; reads my data and the trusted list', body: z.object({ message: z.string().min(1).max(2000), language: z.enum(LANGUAGE_CODES).optional() }), sample: { answer: 'Start with your costs.', nextStep: 'Open the cost calculator', ...ai },
    handler: async ({ deps, user, body }) => {
      const c = await context(deps, user.id), trusted = await trustedList(deps.db);
      const history = (await listItems(deps.db, user.id, 'chat', 6)).reverse().map((r: any) => r.data);
      const out = await deps.ai.adviseBusiness(user.id, { question: body.message, history, language: LANGUAGES.find(l => l.code === (body.language ?? c.language))?.name ?? 'English',
        business: { shop: c.shop && { name: c.shop.name, category: c.shop.category, description: c.shop.description }, profile: c.profile, stats: c.stats },
        trustedLinks: trusted.map(t => ({ title: t.title, url: t.url })) }, trusted.map(t => t.url));
      await addItem(deps.db, user.id, 'chat', { question: body.message, answer: out.answer });
      return out;
    } }),
  route({ method: 'get', path: '/assistant/history', features: [30], summary: 'Chat history', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'chat') }),
  route({ method: 'post', path: '/cost-calculator', features: [32], summary: 'Exact arithmetic; AI only explains it', body: cost.extend({ explain: z.boolean().default(false) }), sample: { materials: 500, labour: 200, totalCost: 700, costPerUnit: 70, suggestedPricePerUnit: 91, explanation: null },
    handler: async ({ deps, user, body }) => {
      const { explain, ...input } = body, result = calculateCost(input);
      const explanation = explain ? await deps.ai.suggestCostItems(user.id, { input, result, language: await userLanguage(deps.db, user.id) }).catch(() => null) : null;
      await addItem(deps.db, user.id, 'calculation', { input, result });
      return { ...result, explanation };
    } }),
  route({ method: 'get', path: '/cost-calculator/history', features: [32], summary: 'Saved calculations', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'calculation', 20) }),
  route({ method: 'get', path: '/health-score', features: [33], summary: 'Score out of 100 from fixed rules, with its parts', sample: { score: 55, colour: 'yellow', parts: [{ key: 'profile', points: 30, max: 40 }], hasActivityData: false },
    handler: async ({ deps, user }) => (await score(deps, user.id)).health }),
  route({ method: 'post', path: '/coach/tips', features: [33, 34, 67], summary: 'Explain the score and make 1-2 weekly goals', sample: { explanation: 'Add photos.', tips: [{ tip: 'Add photos', goal: 'Add 3 photos' }], ...ai },
    handler: async ({ deps, user }) => {
      const s = await score(deps, user.id);
      const out = await deps.ai.writeHealthTips(user.id, { health: s.health, category: s.shop?.category ?? null, language: s.language });
      for (const t of out.tips) await addItem(deps.db, user.id, 'goal', { ...t, done: false });
      return out;
    } }),
  route({ method: 'get', path: '/coach/goals', features: [34], summary: 'My goals', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'goal', 20) }),
  route({ method: 'patch', path: '/coach/goals/:id', features: [34], summary: 'Tick a goal', body: z.object({ done: z.boolean() }), sample: { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const r = await deps.db.query(`update build_items set data=jsonb_set(data,'{done}',to_jsonb($3::boolean)) where id=$1 and user_id=$2 and kind='goal' returning id`, [params.id, user.id, body.done]);
      if (!r.length) throw notFound('Goal');
      return { ok: true };
    } }),
  route({ method: 'put', path: '/coach/weekly', features: [34], summary: 'Turn the weekly coach reminder on or off', body: z.object({ enabled: z.boolean() }), sample: { enabled: true },
    handler: async ({ deps, user, body }) => putDoc(deps.db, user.id, 'coach_weekly', body) }),
];
