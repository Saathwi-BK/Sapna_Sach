import { describe, expect, it } from 'vitest';
import {
  explainPrice, matchAlerts, maskPersonalData, pickNewAndNearby, scoreMatches, splitEventRequest,
  suggestSuppliers, summariseArea, summariseCompetitors,
} from '../src/ai/index.js';
import type { Candidate } from '../src/ai/index.js';
import { clarifyingQuestion, extractNeedByRules } from '../src/ai/extractNeed.js';

const NOW = new Date('2026-12-18T10:00:00Z');

describe('maskPersonalData', () => {
  it('hides phone numbers in several formats', () => {
    for (const t of ['call 9876543210 now', 'call +91 98765 43210', 'call 98765-43210', 'call 098 7654 3210']) {
      const r = maskPersonalData(t);
      expect(r.text).toContain('[phone hidden]');
      expect(r.masked).toContain('phone');
    }
  });
  it('hides emails and chat links', () => {
    const r = maskPersonalData('mail me a.b@example.com or wa.me/919876543210');
    expect(r.text).not.toContain('example.com');
    expect(r.text).not.toContain('wa.me');
    expect(r.masked.sort()).toEqual(['email', 'link']);
  });
  it('keeps prices and short numbers', () => {
    expect(maskPersonalData('budget 5000 for 30 people on 25 dec').text).toBe('budget 5000 for 30 people on 25 dec');
  });
});

describe('extractNeedByRules', () => {
  it('extracts category, budget, date, area, quantity', () => {
    const n = extractNeedByRules('Need sweets for 30 people near Jayanagar under 2000 by 25 dec', NOW);
    expect(n).toMatchObject({ category: 'sweets', budget: 2000, neededBy: '2026-12-25', area: 'Jayanagar', quantity: 30 });
    expect(n.missing).toEqual([]);
    expect(n.source).toBe('rules');
  });
  it('understands k and lakh', () => {
    expect(extractNeedByRules('cake budget 5k', NOW).budget).toBe(5000);
    expect(extractNeedByRules('decoration under 1.5 lakh', NOW).budget).toBe(150000);
  });
  it('handles relative dates', () => {
    expect(extractNeedByRules('flowers tomorrow', NOW).neededBy).toBe('2026-12-19');
    expect(extractNeedByRules('flowers in 3 days', NOW).neededBy).toBe('2026-12-21');
  });
  it('rolls a past day-month to next year', () => {
    expect(extractNeedByRules('cake on 5 jan', NOW).neededBy).toBe('2027-01-05');
    expect(extractNeedByRules('cake on 5 mar', new Date('2026-12-18T00:00:00Z')).neededBy).toBe('2027-03-05');
  });
  it('rejects impossible dates', () => {
    expect(extractNeedByRules('cake on 31 feb', NOW).neededBy).toBeNull();
  });
  it('flags a vague request and asks one question', () => {
    const n = extractNeedByRules('I want something nice', NOW);
    expect(n.category).toBe('other');
    expect(n.missing).toContain('category');
    expect(clarifyingQuestion(n)).toMatch(/looking for/i);
  });
  it('detects non-English scripts', () => {
    expect(extractNeedByRules('ನನಗೆ cake ಬೇಕು', NOW).language).toBe('kn');
  });
});

const cand = (o: Partial<Candidate>): Candidate => ({
  shopId: 's1', ownerId: 'o1', name: 'Shop', category: 'sweets', distanceM: 500, languages: ['en'], tags: [],
  titles: [], priceMin: 300, priceMax: 800, createdAt: new Date('2025-01-01'), ...o,
});
const need = { category: 'sweets', budget: 2000, language: 'en', occasion: null, details: 'sweets for guests' };

describe('scoreMatches', () => {
  it('ranks closer, in-budget, same-category shops first', () => {
    const out = scoreMatches(need, [
      cand({ shopId: 'far', distanceM: 4500 }),
      cand({ shopId: 'near', distanceM: 300 }),
      cand({ shopId: 'pricey', distanceM: 300, priceMin: 9000 }),
    ], { now: NOW });
    expect(out.map((m) => m.candidate.shopId)).toEqual(['near', 'pricey', 'far'].filter((x) => out.some((m) => m.candidate.shopId === x)));
    expect(out[0]?.candidate.shopId).toBe('near');
  });
  it('never returns a wrong-category shop or one outside the radius', () => {
    const out = scoreMatches(need, [cand({ category: 'plumbing' }), cand({ shopId: 'out', distanceM: 9000 })], { radiusM: 5000, now: NOW });
    expect(out).toHaveLength(0);
  });
  it('gives partial credit to related categories', () => {
    const out = scoreMatches(need, [cand({ category: 'bakery' })], { now: NOW });
    expect(out[0]?.reasons.find((r) => r.factor === 'category')?.score).toBe(0.6);
  });
  it('caps results (match, not catalogue)', () => {
    const many = Array.from({ length: 30 }, (_, i) => cand({ shopId: `s${i}`, distanceM: 100 + i }));
    expect(scoreMatches(need, many, { limit: 3, now: NOW })).toHaveLength(3);
  });
  it('boosts a new shop slightly but does not beat a clearly better one', () => {
    const fresh = cand({ shopId: 'new', distanceM: 2000, createdAt: new Date('2026-12-10') });
    const old = cand({ shopId: 'old', distanceM: 2000 });
    const out = scoreMatches(need, [old, fresh], { now: NOW });
    expect(out[0]?.candidate.shopId).toBe('new');
    const best = cand({ shopId: 'best', distanceM: 100 });
    expect(scoreMatches(need, [fresh, best], { now: NOW })[0]?.candidate.shopId).toBe('best');
  });
  it('scores are between 0 and 1', () => {
    for (const m of scoreMatches(need, [cand({})], { now: NOW })) {
      expect(m.score).toBeGreaterThan(0);
      expect(m.score).toBeLessThanOrEqual(1);
    }
  });
});

describe('splitEventRequest', () => {
  it('splits a birthday into several needs whose shares add up to 1', () => {
    const p = splitEventRequest('Birthday party for 40 guests under 20k on 2027-01-10', NOW);
    expect(p).toMatchObject({ eventType: 'birthday', guests: 40, budget: 20000, eventDate: '2027-01-10' });
    expect(p.parts.map((x) => x.category)).toEqual(expect.arrayContaining(['bakery', 'decoration', 'catering']));
    expect(p.parts.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 5);
  });
  it('adds a part the buyer names explicitly and renormalises', () => {
    const p = splitEventRequest('housewarming, we also need a photographer', NOW);
    expect(p.parts.some((x) => x.category === 'photography')).toBe(true);
    expect(p.parts.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 2);
  });
  it('falls back to a default plan', () => {
    expect(splitEventRequest('small get together', NOW).parts.length).toBeGreaterThan(1);
  });
});

describe('explainPrice', () => {
  const range = { count: 20, min: 100, p25: 400, median: 500, p75: 700, max: 1200 };
  it('places a price below / typical / above', () => {
    expect(explainPrice(300, range, 'sweets').position).toBe('below');
    expect(explainPrice(500, range, 'sweets').position).toBe('typical');
    expect(explainPrice(900, range, 'sweets').position).toBe('above');
  });
  it('labels a guess when data is thin and refuses when almost none', () => {
    expect(explainPrice(500, { ...range, count: 5 }, 'sweets')).toMatchObject({ isEstimate: true });
    expect(explainPrice(500, { ...range, count: 5 }, 'sweets').text).toMatch(/rough guess/);
    const none = explainPrice(500, null, 'sweets');
    expect(none.position).toBe('unknown');
    expect(none.text).toMatch(/guess/);
  });
});

describe('summariseArea / summariseCompetitors', () => {
  it('reports real counts and an honesty note', () => {
    const s = summariseArea({ radiusKm: 2, category: 'sweets', competitors: 5, newThisMonth: 2, buyersAsking: 3, openNeeds: 2, medianPrice: 500, priceSamples: 9, gaps: [{ category: 'flowers', needs: 6, sellers: 1 }] });
    expect(s).toContain('5 sweets sellers');
    expect(s).toContain('2 new this month');
    expect(s).toContain('Possible gap');
    expect(s).toMatch(/guide, not a guarantee/);
  });
  it('does not quote a price from very few listings', () => {
    const s = summariseArea({ radiusKm: 2, competitors: 1, newThisMonth: 0, buyersAsking: 0, openNeeds: 0, medianPrice: 500, priceSamples: 2, gaps: [] });
    expect(s).not.toContain('₹500');
    expect(s).toContain('unreliable');
  });
  it('matches the example in the spec', () => {
    expect(summariseCompetitors({ count: 5, newThisMonth: 2, radiusKm: 2, category: 'sweet' })).toBe('5 sweet shops within 2 km, 2 new this month');
  });
});

describe('matchAlerts', () => {
  const base = { id: 'a', userId: 'u', category: 'bakery', keywords: [] as string[], maxPrice: null as number | null, distanceM: 1000, radiusM: 5000 };
  const post = { category: 'bakery', title: 'Eggless Chocolate Cake', price: 600 };
  it('matches on category, price, keyword and distance', () => {
    expect(matchAlerts(post, [base])).toHaveLength(1);
    expect(matchAlerts(post, [{ ...base, maxPrice: 500 }])).toHaveLength(0);
    expect(matchAlerts(post, [{ ...base, keywords: ['eggless'] }])).toHaveLength(1);
    expect(matchAlerts(post, [{ ...base, keywords: ['vegan'] }])).toHaveLength(0);
    expect(matchAlerts(post, [{ ...base, distanceM: 9000 }])).toHaveLength(0);
    expect(matchAlerts(post, [{ ...base, category: 'flowers' }])).toHaveLength(0);
  });
  it('ignores an alert with no filters', () => {
    expect(matchAlerts(post, [{ ...base, category: null }])).toHaveLength(0);
  });
});

describe('pickNewAndNearby', () => {
  const mk = (id: string, imps: number, ageDays = 5) => ({ shopId: id, createdAt: new Date(NOW.getTime() - ageDays * 86_400_000), distanceM: 1000, impressions: imps });
  it('only picks shops launched in the window', () => {
    const out = pickNewAndNearby([mk('a', 0), mk('old', 0, 90)], { weekKey: 'w', viewerKey: 'u', now: NOW });
    expect(out.map((x) => x.shopId)).toEqual(['a']);
  });
  it('favours shops shown less often', () => {
    const out = pickNewAndNearby([mk('seen', 50), mk('fresh', 0)], { weekKey: 'w', viewerKey: 'u', limit: 1, now: NOW });
    expect(out[0]?.shopId).toBe('fresh');
  });
  it('is stable within a week for the same viewer', () => {
    const input = Array.from({ length: 8 }, (_, i) => mk(`s${i}`, 1));
    const a = pickNewAndNearby(input, { weekKey: 'w1', viewerKey: 'u', now: NOW }).map((x) => x.shopId);
    const b = pickNewAndNearby(input, { weekKey: 'w1', viewerKey: 'u', now: NOW }).map((x) => x.shopId);
    expect(a).toEqual(b);
  });
});

describe('suggestSuppliers', () => {
  it('suggests supplier categories for what a sweet shop buys', () => {
    expect(suggestSuppliers('sweets')).toEqual(expect.arrayContaining(['wholesale-food', 'packaging']));
    expect(suggestSuppliers(null, 'need flour')).toEqual(['wholesale-food']);
    expect(suggestSuppliers('plumbing')).toEqual([]);
  });
});
