import { extractNeedWithLlm } from '../llm.js';
import { extractNeedByRules } from './extractNeed.js';
import { maskPersonalData } from './maskPersonalData.js';
import type { StructuredNeed } from './types.js';

export * from './types.js';
export { maskPersonalData } from './maskPersonalData.js';
export { clarifyingQuestion, summariseRequest } from './extractNeed.js';
export { scoreMatches } from './scoreMatches.js';
export { splitEventRequest } from './splitEventRequest.js';
export { summariseArea, summariseCompetitors } from './summariseArea.js';
export { explainPrice } from './explainPrice.js';
export { matchAlerts } from './matchAlerts.js';
export { pickNewAndNearby } from './rotation.js';
export { suggestSuppliers } from './suggestSuppliers.js';

/**
 * extractNeed: masks personal data first, then tries the LLM (if a key is set),
 * and falls back to the rule-based extractor. The result says which one was used.
 */
export async function extractNeed(rawText: string, now: Date = new Date()): Promise<StructuredNeed> {
  const { text } = maskPersonalData(rawText);
  const rules = extractNeedByRules(text, now);
  const llm = await extractNeedWithLlm(text, now.toISOString().slice(0, 10));
  if (!llm) return rules;
  const category = llm.category || rules.category;
  const merged: StructuredNeed = {
    ...rules,
    category,
    budget: llm.budget ?? rules.budget,
    area: llm.area ?? rules.area,
    neededBy: llm.neededBy ?? rules.neededBy,
    quantity: llm.quantity ?? rules.quantity,
    occasion: llm.occasion ?? rules.occasion,
    source: 'llm',
  };
  merged.missing = [
    ...(merged.category === 'other' ? ['category'] : []),
    ...(merged.budget === null ? ['budget'] : []),
    ...(merged.neededBy ? [] : ['neededBy']),
  ];
  merged.confidence = Math.max(rules.confidence, merged.category === 'other' ? 0.3 : 0.7);
  return merged;
}
export type { AlertRow, NewPost } from './matchAlerts.js';
export type { AreaStats } from './summariseArea.js';
export type { PriceRange, PriceExplanation } from './explainPrice.js';
export type { EventPlan, EventPart } from './splitEventRequest.js';
export type { RotationCandidate } from './rotation.js';
