import { build, find } from './api';

// A signed-in person's OWN products.
// The market server (what buyers see) is the main list; products added in the products editor live only there.
// Products saved during shop setup are in both, so the Part 2 list is used only when the market list is empty.
export async function loadMyProducts(shopId) {
  const fromMarket = async () => {
    if (!shopId) return [];
    const r = await find.get(`/listings?shopId=${encodeURIComponent(shopId)}&limit=50`);
    return (r?.listings || []).map((l) => ({
      id: l.id,
      title: l.title || '',
      price: l.price ?? '',
      photoUrl: l.imageUrls?.[0] || '',
      description: l.description || '',
    }));
  };
  const fromBuild = async () => {
    const rows = await build.get('/shop/listings');
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      id: r.id,
      title: r.data?.title || '',
      price: r.data?.price ?? '',
      photoUrl: r.data?.photoUrl || '',
      description: r.data?.description || '',
    }));
  };
  const market = await fromMarket().catch(() => []);
  if (market.length) return market;
  return fromBuild().catch(() => []);
}
