import { parseBudget, parseCategory, parseDate, parseOccasion, parseQuantity } from './extractNeed.js';

export interface EventPart {
  category: string;
  label: string;
  share: number; // share of the budget, 0..1
}

export interface EventPlan {
  eventType: string;
  guests: number | null;
  eventDate: string | null;
  budget: number | null;
  parts: EventPart[];
  source: 'rules';
}

const TEMPLATES: Record<string, EventPart[]> = {
  wedding: [
    { category: 'catering', label: 'Food and catering', share: 0.4 },
    { category: 'decoration', label: 'Stage and decoration', share: 0.2 },
    { category: 'flowers', label: 'Flowers and garlands', share: 0.1 },
    { category: 'photography', label: 'Photo and video', share: 0.2 },
    { category: 'sweets', label: 'Sweets', share: 0.1 },
  ],
  birthday: [
    { category: 'bakery', label: 'Cake', share: 0.3 },
    { category: 'decoration', label: 'Balloons and decoration', share: 0.25 },
    { category: 'catering', label: 'Snacks and food', share: 0.35 },
    { category: 'gifts', label: 'Return gifts', share: 0.1 },
  ],
  housewarming: [
    { category: 'flowers', label: 'Flowers', share: 0.15 },
    { category: 'catering', label: 'Food', share: 0.55 },
    { category: 'sweets', label: 'Sweets', share: 0.15 },
    { category: 'decoration', label: 'Decoration', share: 0.15 },
  ],
  default: [
    { category: 'catering', label: 'Food', share: 0.5 },
    { category: 'decoration', label: 'Decoration', share: 0.3 },
    { category: 'bakery', label: 'Cake and sweets', share: 0.2 },
  ],
};

/** splitEventRequest (feature 20): turns "birthday for 40 people under 20k" into separate needs. */
export function splitEventRequest(text: string, now: Date = new Date()): EventPlan {
  const lower = text.toLowerCase();
  const occasion = parseOccasion(lower);
  const key = occasion && TEMPLATES[occasion] ? occasion : occasion === 'baby shower' || occasion === 'engagement' ? 'birthday' : 'default';
  const parts = (TEMPLATES[key] ?? TEMPLATES.default ?? []).map((p) => ({ ...p }));

  // Things the buyer names explicitly are always included, even if the template lacks them.
  const named = parseCategory(lower);
  if (named && !parts.some((p) => p.category === named)) {
    parts.push({ category: named, label: named, share: 0.1 });
    const total = parts.reduce((s, p) => s + p.share, 0);
    for (const p of parts) p.share = Number((p.share / total).toFixed(3));
  }

  return {
    eventType: occasion ?? 'event',
    guests: parseQuantity(lower),
    eventDate: parseDate(lower, now),
    budget: parseBudget(lower),
    parts,
    source: 'rules',
  };
}
