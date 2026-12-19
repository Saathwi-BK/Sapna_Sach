import { z } from 'zod';
import { config } from './config.js';
import { CATEGORY_KEYWORDS } from './ai/categories.js';

const LlmNeed = z.object({
  category: z.string(),
  budget: z.number().nonnegative().nullable(),
  area: z.string().nullable(),
  neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  quantity: z.number().int().positive().nullable(),
  occasion: z.string().nullable(),
});
export type LlmNeedResult = z.infer<typeof LlmNeed>;

/**
 * Optional LLM extraction using tool calling. Returns null on any problem
 * (no key, timeout, bad output) so callers fall back to the rule-based extractor.
 * The text passed in must already be masked by maskPersonalData.
 */
export async function extractNeedWithLlm(maskedText: string, today: string): Promise<LlmNeedResult | null> {
  if (!config.anthropicApiKey) return null;
  const categories = Object.keys(CATEGORY_KEYWORDS);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'content-type': 'application/json',
        'x-api-key': config.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.llmModel,
        max_tokens: 400,
        tool_choice: { type: 'tool', name: 'record_need' },
        tools: [
          {
            name: 'record_need',
            description: `Record the buyer's need. Today is ${today}. Use null when a value is not stated; never guess.`,
            input_schema: {
              type: 'object',
              properties: {
                category: { type: 'string', enum: [...categories, 'other'] },
                budget: { type: ['number', 'null'], description: 'Rupees' },
                area: { type: ['string', 'null'] },
                neededBy: { type: ['string', 'null'], description: 'YYYY-MM-DD' },
                quantity: { type: ['integer', 'null'] },
                occasion: { type: ['string', 'null'] },
              },
              required: ['category', 'budget', 'area', 'neededBy', 'quantity', 'occasion'],
            },
          },
        ],
        messages: [{ role: 'user', content: maskedText }],
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { content?: Array<{ type: string; input?: unknown }> };
    const tool = body.content?.find((c) => c.type === 'tool_use');
    const parsed = LlmNeed.safeParse(tool?.input);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
