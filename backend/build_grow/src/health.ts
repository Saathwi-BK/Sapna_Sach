// Fixed, explainable rules. shop_stats.response_time_avg is in minutes (agreed with Part 3, 18 Dec 2026).
export function healthScore(i: { shop: any; listings: number; hasProfile: boolean; stats: any }) {
  const s = i.shop;
  const profile = (i.hasProfile ? 10 : 0) + (s ? 10 : 0) + (s?.description ? 5 : 0) + (s?.approxAreaName ? 5 : 0) + Math.min(i.listings, 5) * 2;
  const parts = [{ key: 'profile', points: profile, max: 40 }];
  const t = i.stats?.responseTimeAvg, rating = i.stats?.ratingAvg, reviews = i.stats?.reviewCount ?? 0;
  if (t != null) parts.push({ key: 'response_time', points: t <= 60 ? 30 : t <= 360 ? 20 : t <= 1440 ? 10 : 0, max: 30 });
  if (rating != null && reviews > 0) parts.push({ key: 'reviews', points: Math.round((rating / 5) * 20 + Math.min(reviews, 10)), max: 30 });
  // A new seller is not punished for data that does not exist yet.
  const total = Math.round(100 * parts.reduce((a, p) => a + p.points, 0) / parts.reduce((a, p) => a + p.max, 0));
  return { score: total, colour: total >= 70 ? 'green' : total >= 40 ? 'yellow' : 'red', parts, hasActivityData: parts.length > 1 };
}
