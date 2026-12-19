import { RELATED } from './categories.js';
import type { Candidate, Reason, ScoredMatch, ScoringNeed } from './types.js';

export const WEIGHTS = {
  category: 0.3,
  distance: 0.25,
  budget: 0.15,
  language: 0.1,
  keywords: 0.1,
  occasion: 0.05,
  newShop: 0.05,
} as const;

const STOP = new Set(['the', 'a', 'an', 'for', 'and', 'or', 'in', 'near', 'need', 'want', 'looking', 'to', 'of', 'with', 'my', 'i', 'me', 'by', 'on', 'at', 'is', 'under', 'around']);
const DAY = 86_400_000;

function tokens(s: string): string[] {
  return s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2 && !STOP.has(t));
}

export interface ScoreOptions {
  radiusM?: number;
  limit?: number;
  minScore?: number;
  now?: Date;
}

/**
 * scoreMatches (feature 17, 68): rule-based ranking by category, location, budget,
 * language, occasion and keywords, with a small boost for new shops so a few big
 * sellers do not always win. Returns at most `limit` matches (never a catalogue).
 */
export function scoreMatches(need: ScoringNeed, candidates: Candidate[], opts: ScoreOptions = {}): ScoredMatch[] {
  const radius = opts.radiusM ?? 5000;
  const now = (opts.now ?? new Date()).getTime();
  const needTokens = new Set(tokens(need.details));
  const out: ScoredMatch[] = [];

  for (const c of candidates) {
    const reasons: Reason[] = [];
    let catScore = 0;
    if (c.category === need.category) catScore = 1;
    else if (need.category === 'other') catScore = 0.3;
    else if (RELATED[need.category]?.includes(c.category)) catScore = 0.6;
    if (catScore === 0) continue; // a shop of the wrong kind is never a match
    reasons.push({ factor: 'category', score: catScore, note: catScore === 1 ? `Sells ${c.category}` : `Related to ${need.category}` });

    const distScore = Math.max(0, 1 - c.distanceM / radius);
    if (c.distanceM > radius) continue;
    reasons.push({ factor: 'distance', score: distScore, note: `${(c.distanceM / 1000).toFixed(1)} km away` });

    let budgetScore = 0.5;
    let budgetNote = 'No budget given';
    if (need.budget !== null && c.priceMin !== null) {
      if (c.priceMin <= need.budget) {
        budgetScore = 1;
        budgetNote = `Prices start at ₹${c.priceMin}, within budget`;
      } else {
        budgetScore = Math.max(0, need.budget / c.priceMin - 0.2);
        budgetNote = `Prices start at ₹${c.priceMin}, above budget`;
      }
    } else if (need.budget !== null) {
      budgetNote = 'Seller has not listed prices yet';
    }
    reasons.push({ factor: 'budget', score: budgetScore, note: budgetNote });

    const langScore = c.languages.length === 0 ? 0.5 : c.languages.includes(need.language) ? 1 : 0.3;
    reasons.push({ factor: 'language', score: langScore, note: langScore === 1 ? `Speaks ${need.language}` : 'Language may differ' });

    const hay = new Set([...c.titles.flatMap(tokens), ...c.tags.flatMap(tokens), ...tokens(c.name)]);
    const hits = [...needTokens].filter((t) => hay.has(t)).length;
    const kwScore = needTokens.size === 0 ? 0.5 : Math.min(1, hits / Math.min(3, needTokens.size));
    reasons.push({ factor: 'keywords', score: kwScore, note: hits > 0 ? `${hits} keyword(s) match listings` : 'No keyword overlap' });

    const occScore = need.occasion ? (c.tags.includes(need.occasion) ? 1 : 0.4) : 0.5;
    reasons.push({ factor: 'occasion', score: occScore, note: need.occasion && occScore === 1 ? `Handles ${need.occasion}` : 'Occasion not specific' });

    const ageDays = (now - c.createdAt.getTime()) / DAY;
    const newScore = ageDays <= 30 ? 1 : 0;
    reasons.push({ factor: 'newShop', score: newScore, note: newScore ? 'New in your area' : '' });

    const score = reasons.reduce((sum, r) => sum + r.score * WEIGHTS[r.factor], 0);
    out.push({ candidate: c, score: Number(score.toFixed(4)), reasons: reasons.filter((r) => r.note) });
  }

  return out
    .filter((m) => m.score >= (opts.minScore ?? 0.3))
    .sort((a, b) => b.score - a.score || a.candidate.distanceM - b.candidate.distanceM)
    .slice(0, opts.limit ?? 3);
}
