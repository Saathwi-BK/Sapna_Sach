/**
 * Turns real backend data into the shapes the screens already use (see data/demoData.js), so
 * the existing screens show real data without being rewritten.
 *
 * Ids in live mode:
 *   seller.id    = Half A shopId (Part 2 shops.id)
 *   seller.userId = the shop owner's user id (Half A sellerUserId); Half B offers, chats,
 *                   reviews and ratings use this one.
 */
import { build, deal, find, currentPosition } from './api';

const CATEGORY_LABELS = {
  bakery: 'Bakery & Cakes',
  sweets: 'Sweets',
  pickles: 'Pickles & Snacks',
  tailoring: 'Tailoring',
  handicrafts: 'Handicrafts',
  beauty: 'Beauty & Mehendi',
  catering: 'Catering',
};
export const categoryLabel = (c) => CATEGORY_LABELS[c] || (c ? c[0].toUpperCase() + c.slice(1) : 'Other');

const timeAgo = (iso) => {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
};

const placeholderPhoto = (title) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#FFF8EC"/><text x="200" y="160" font-size="22" text-anchor="middle" fill="#3730A3" font-family="sans-serif">${String(title).slice(0, 28).replace(/[<&>]/g, '')}</text></svg>`
  )}`;

export function mapSeller(s) {
  return {
    id: s.shopId,
    userId: s.sellerUserId,
    slug: s.shopId,
    name: s.name,
    shopName: s.name,
    city: '',
    lat: s.lat,
    lng: s.lng,
    languages: s.languages || ['en'],
    categories: [categoryLabel(s.category)],
    isNew: Boolean(s.isNew),
    foundingUntilDays: s.isNew ? 7 : 0,
    brandColors: { primary: '#F59E0B', accent: '#3730A3', bg: '#FFF8EC' },
    story: '',
    phone: '',
    rating: s.ratingAvg ?? 0,
    reviewCount: s.reviewCount ?? 0,
    priceRange: '',
    distanceKm: s.approxDistanceM != null ? Math.round(s.approxDistanceM / 100) / 10 : null,
    whyReasons: s.reasons || [],
    isDemo: false,
  };
}

export function mapListing(l) {
  return {
    id: l.id,
    sellerId: l.shopId,
    sellerUserId: l.sellerUserId,
    title: l.title,
    category: categoryLabel(l.category),
    price: Number(l.price),
    photoUrl: l.imageUrls?.[0] || placeholderPhoto(l.title),
    description: l.description || '',
    city: '',
    language: 'en',
    createdAt: String(l.createdAt || '').slice(0, 10),
    distanceKm: l.approxDistanceM != null ? Math.round(l.approxDistanceM / 100) / 10 : null,
    isDemo: false,
  };
}

export function mapNeed(n, user) {
  return {
    id: n.id,
    buyerId: user?.id,
    buyerName: user?.name || 'You',
    text: n.details || categoryLabel(n.category),
    extracted: {
      item: categoryLabel(n.category),
      qty: '',
      date: n.neededBy || '',
      budget: n.budget != null ? `₹${n.budget}` : '',
      city: n.area || '',
      language: 'en',
    },
    offerCount: 0,
    closed: Boolean(n.closed),
    createdAt: timeAgo(n.createdAt),
    isDemo: false,
  };
}

const OFFER_STATUS = { PENDING: 'pending', ACCEPTED: 'accepted', REJECTED: 'declined' };

export function mapOffer(o, sellersByUser) {
  const shop = sellersByUser.get(o.sellerUserId);
  return {
    id: o.id,
    listingId: null,
    listingTitle: o.productName,
    listedPrice: Number(o.price),
    fromId: o.buyerUserId,
    fromName: 'Buyer',
    toId: shop?.id || o.sellerUserId,
    toUserId: o.sellerUserId,
    toName: shop?.shopName || 'Seller',
    price: Number(o.price),
    note: '',
    status: OFFER_STATUS[o.status] || 'pending',
    dealId: o.dealId,
    needId: o.needId,
    createdAt: timeAgo(o.createdAt),
    isDemo: false,
  };
}

export function mapDeal(d, sellersByUser) {
  const shop = sellersByUser.get(d.sellerUserId);
  const status = d.doneAt ? 'Delivered' : d.buyerDoneAt || d.sellerDoneAt ? 'Ready' : 'Accepted';
  const history = [{ status: 'Accepted', at: timeAgo(d.acceptedAt) }];
  if (d.doneAt) history.push({ status: 'Delivered', at: timeAgo(d.doneAt) });
  return {
    id: d.id,
    dealId: d.id,
    listingId: null,
    buyerId: d.buyerUserId,
    buyerName: 'Buyer',
    sellerId: shop?.id || d.sellerUserId,
    sellerUserId: d.sellerUserId,
    sellerName: shop?.shopName || 'Seller',
    item: d.productName || 'Order',
    qty: '1',
    price: Number(d.price || 0),
    status,
    statusHistory: history,
    createdAt: timeAgo(d.acceptedAt),
    isDemo: false,
  };
}

const settle = async (p) => {
  try {
    return await p;
  } catch (e) {
    console.warn('Live load failed:', e?.message || e);
    return null;
  }
};

/** Loads everything the main screens show. Each part is best effort: one backend down does not blank the app. */
export async function loadLiveState() {
  const pos = await currentPosition();
  const near = `lat=${pos.lat}&lng=${pos.lng}&radiusKm=10`;
  const [me, shop, sellers, listings, needs, offers, deals, favs] = await Promise.all([
    settle(build.get('/me')),
    settle(build.get('/shop')),
    settle(find.get(`/map/sellers?${near}&limit=30`)),
    settle(find.get(`/listings?${near}&limit=50`)),
    settle(find.get('/needs?scope=mine')),
    settle(deal.get('/me/offers')),
    settle(deal.get('/me/deals')),
    settle(find.get('/favourites')),
  ]);

  const sellerList = (sellers?.sellers || []).map(mapSeller);
  for (const f of favs?.favourites || []) {
    if (!sellerList.some((s) => s.id === f.shopId)) sellerList.push(mapSeller({ ...f, name: f.name }));
  }
  const sellersByUser = new Map(sellerList.filter((s) => s.userId).map((s) => [s.userId, s]));

  const user = me
    ? {
        id: me.id,
        name: me.name || me.email || 'Friend',
        // stage: 'beginner' (wants to start), 'selling' (already sells), 'buyer'. Empty = not chosen yet.
        stage: me.profile?.stage || '',
        roleMode: shop ? 'seller' : me.profile?.stage === 'buyer' || me.userType === 'buyer' ? 'buyer' : me.userType ? 'dreamer' : 'dreamer',
        skill: me.profile?.skill || '',
        charge: me.profile?.charge || '',
        challenge: me.profile?.challenge || '',
        city: me.profile?.city || shop?.approxAreaName || '',
        shopCategory: shop?.category || '',
        email: me.email || '',
        phone: me.phone || '',
        hasShop: Boolean(shop),
        shopId: shop?.id || null,
        phoneVerified: Boolean(me.phoneVerified),
        isLive: true,
      }
    : null;

  if (shop && !sellerList.some((s) => s.id === shop.id)) {
    sellerList.unshift(
      mapSeller({ shopId: shop.id, sellerUserId: me?.id, name: shop.name, category: shop.category, lat: shop.approxLat, lng: shop.approxLng, languages: shop.languages })
    );
  }

  return {
    user,
    sellers: sellerList,
    listings: (listings?.listings || []).map(mapListing),
    needs: (needs?.needs || []).map((n) => mapNeed(n, user)),
    offers: (offers?.offers || []).map((o) => mapOffer(o, sellersByUser)),
    orders: (deals?.deals || []).map((d) => mapDeal(d, sellersByUser)),
    savedSellers: (favs?.favourites || []).map((f) => f.shopId),
  };
}
