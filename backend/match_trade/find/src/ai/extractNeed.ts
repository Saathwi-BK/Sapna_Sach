import { CATEGORY_KEYWORDS } from './categories.js';
import { guessLanguage } from './language.js';
import type { StructuredNeed } from './types.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const OCCASIONS = [
  'wedding', 'birthday', 'anniversary', 'diwali', 'pongal', 'onam', 'eid', 'christmas',
  'housewarming', 'baby shower', 'engagement', 'festival', 'puja', 'farewell', 'party',
];

const iso = (d: Date): string => d.toISOString().slice(0, 10);

function addDays(now: Date, n: number): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

export function parseCategory(lower: string): string | null {
  let best: { cat: string; len: number } | null = null;
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const w of words) {
      const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (re.test(lower) && (!best || w.length > best.len)) best = { cat, len: w.length };
    }
  }
  return best?.cat ?? null;
}

export function parseBudget(lower: string): number | null {
  const mult = (u?: string): number => {
    if (!u) return 1;
    if (u === 'k' || u === 'thousand') return 1_000;
    return 100_000; // lakh
  };
  const withKeyword =
    /(?:under|below|within|upto|up to|budget(?: of| is)?|max(?:imum)?|around|about|₹|rs\.?|inr)\s*(?:rs\.?|₹|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?|l)?\b/;
  const m = withKeyword.exec(lower);
  if (m?.[1]) return Math.round(Number(m[1].replace(/,/g, '')) * mult(m[2]?.replace(/s$/, '').replace(/^l$/, 'lakh')));
  const suffix = /([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?)?\s*(?:rupees|rs\b|₹)/.exec(lower);
  if (suffix?.[1]) return Math.round(Number(suffix[1].replace(/,/g, '')) * mult(suffix[2]?.replace(/s$/, '')));
  return null;
}

export function parseQuantity(lower: string): number | null {
  const m = /(\d[\d,]*)\s*(?:people|persons|guests|pax|kg|pieces|pcs|boxes|plates|items)/.exec(lower);
  return m?.[1] ? Number(m[1].replace(/,/g, '')) : null;
}

export function parseDate(lower: string, now: Date): string | null {
  if (/\bday after tomorrow\b/.test(lower)) return iso(addDays(now, 2));
  if (/\btomorrow\b/.test(lower)) return iso(addDays(now, 1));
  if (/\btoday\b|\btonight\b/.test(lower)) return iso(addDays(now, 0));
  if (/\bnext week\b/.test(lower)) return iso(addDays(now, 7));
  const inDays = /\bin (\d{1,3}) days?\b/.exec(lower);
  if (inDays?.[1]) return iso(addDays(now, Number(inDays[1])));
  const isoMatch = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(lower);
  if (isoMatch) return isoMatch[0];
  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s*)?(${MONTHS.join('|')})[a-z]*\\b`).exec(lower);
  if (dm?.[1] && dm[2]) {
    const month = MONTHS.indexOf(dm[2]);
    let d = new Date(Date.UTC(now.getUTCFullYear(), month, Number(dm[1])));
    if (d.getUTCMonth() !== month) return null; // e.g. 31 feb
    if (d < addDays(now, 0)) d = new Date(Date.UTC(now.getUTCFullYear() + 1, month, Number(dm[1])));
    return iso(d);
  }
  return null;
}

export function parseArea(original: string): string | null {
  const m = /\b(?:in|near|around|at)\s+([A-Z][\w-]+(?:\s+[A-Z][\w-]+)?)/.exec(original);
  const area = m?.[1]?.trim();
  if (!area || MONTHS.some((mo) => area.toLowerCase().startsWith(mo))) return null;
  return area;
}

export function parseOccasion(lower: string): string | null {
  return OCCASIONS.find((o) => lower.includes(o)) ?? null;
}

/** Rule-based extractNeed. Deterministic, no network. `now` is injectable for tests. */
export function extractNeedByRules(text: string, now: Date = new Date()): StructuredNeed {
  const lower = text.toLowerCase();
  const category = parseCategory(lower);
  const budget = parseBudget(lower);
  const neededBy = parseDate(lower, now);
  const area = parseArea(text);
  const quantity = parseQuantity(lower);
  const occasion = parseOccasion(lower);

  const missing: string[] = [];
  if (!category) missing.push('category');
  if (budget === null) missing.push('budget');
  if (!neededBy) missing.push('neededBy');

  let confidence = 0.25;
  if (category) confidence += 0.35;
  if (budget !== null) confidence += 0.15;
  if (neededBy) confidence += 0.1;
  if (area) confidence += 0.05;
  if (quantity) confidence += 0.05;

  return {
    category: category ?? 'other',
    budget,
    area,
    neededBy,
    details: text.trim(),
    quantity,
    occasion,
    language: guessLanguage(text),
    confidence: Math.min(0.95, Number(confidence.toFixed(2))),
    missing,
    source: 'rules',
  };
}

/** One short question to ask when the need is too vague to match. */
export function clarifyingQuestion(n: StructuredNeed): string | null {
  if (n.missing.includes('category')) return 'What are you looking for? For example: cake, flowers, tailoring.';
  if (n.confidence < 0.5) return 'Roughly what is your budget and by when do you need it?';
  return null;
}

/** Short summary of a request for the seller (custom orders, feature 24). */
export function summariseRequest(n: StructuredNeed): string {
  const bits = [`Looking for ${n.category === 'other' ? 'something custom' : n.category}`];
  if (n.occasion) bits.push(`for a ${n.occasion}`);
  if (n.quantity) bits.push(`quantity ${n.quantity}`);
  if (n.budget !== null) bits.push(`budget about ₹${n.budget}`);
  if (n.neededBy) bits.push(`needed by ${n.neededBy}`);
  return `${bits.join(', ')}.`;
}
