import { SUPPLIER_MAP } from './categories.js';
import { parseCategory } from './extractNeed.js';

/** Likely supplier categories for what a seller buys (feature 46). `buys` can be a shop category or free text. */
export function suggestSuppliers(sellerCategory: string | null, buys?: string): string[] {
  const out = new Set<string>();
  if (buys) {
    const c = parseCategory(buys.toLowerCase());
    if (c) out.add(c);
  }
  if (sellerCategory) for (const s of SUPPLIER_MAP[sellerCategory] ?? []) out.add(s);
  return [...out];
}
