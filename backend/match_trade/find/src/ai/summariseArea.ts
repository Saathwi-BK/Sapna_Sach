export interface AreaStats {
  radiusKm: number;
  category?: string | null;
  competitors: number;
  newThisMonth: number;
  buyersAsking: number; // distinct buyers with needs in the last 30 days
  openNeeds: number;
  medianPrice: number | null;
  priceSamples: number;
  gaps: Array<{ category: string; needs: number; sellers: number }>;
}

/** summariseArea (feature 8): plain-language summary from real counts. Nothing is invented. */
export function summariseArea(s: AreaStats): string {
  const what = s.category ? `${s.category} ` : '';
  const parts: string[] = [];
  parts.push(
    `Within ${s.radiusKm} km there ${s.competitors === 1 ? 'is' : 'are'} ${s.competitors} ${what}seller${s.competitors === 1 ? '' : 's'}` +
      (s.newThisMonth > 0 ? `, ${s.newThisMonth} new this month.` : '.'),
  );
  parts.push(
    s.buyersAsking > 0
      ? `${s.buyersAsking} buyer${s.buyersAsking === 1 ? '' : 's'} asked for something in the last 30 days (${s.openNeeds} request${s.openNeeds === 1 ? '' : 's'} still open).`
      : 'No buyer requests in the last 30 days.',
  );
  if (s.medianPrice !== null && s.priceSamples >= 5) {
    parts.push(`Typical listed price is about ₹${Math.round(s.medianPrice)} (from ${s.priceSamples} listings).`);
  } else if (s.priceSamples > 0) {
    parts.push(`Only ${s.priceSamples} priced listing(s) here, so a price guide would be unreliable.`);
  }
  const gap = s.gaps[0];
  if (gap) {
    parts.push(
      `Possible gap: ${gap.needs} request${gap.needs === 1 ? '' : 's'} for ${gap.category} but only ${gap.sellers} seller${gap.sellers === 1 ? '' : 's'}.`,
    );
  }
  parts.push('This summary is generated from counts of data on the platform; it is a guide, not a guarantee.');
  return parts.join(' ');
}

/** Short line for the competitors map (feature 44), e.g. "5 sweets shops within 2 km, 2 new this month". */
export function summariseCompetitors(n: { count: number; newThisMonth: number; radiusKm: number; category: string }): string {
  const shops = `${n.count} ${n.category} shop${n.count === 1 ? '' : 's'} within ${n.radiusKm} km`;
  return n.newThisMonth > 0 ? `${shops}, ${n.newThisMonth} new this month` : shops;
}
