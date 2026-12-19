import { fetchWithTimeoutAndRetry } from "./aiHttp";
import type { AiResult } from "./translationService";
import { maskPersonalData } from "./privacyService";
import {
  salesAgentReply,
  type SalesAgentInput,
  type SalesAgentOutput,
} from "./salesAgentService";

export interface SalesAgentLlmAdapter {
  reply(input: SalesAgentInput): Promise<SalesAgentOutput>;
}

function isSalesAgentOutput(value: unknown): value is SalesAgentOutput {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Record<string, unknown>;
  if (
    typeof result.reply !== "string" ||
    typeof result.handOver !== "boolean" ||
    typeof result.reason !== "string" ||
    typeof result.orderDetails !== "object" ||
    result.orderDetails === null
  ) {
    return false;
  }
  const order = result.orderDetails as Record<string, unknown>;
  return ["item", "quantity", "date", "notes"].every(
    (key) => order[key] === null || typeof order[key] === "string",
  );
}

function sanitizeOutput(output: SalesAgentOutput): SalesAgentOutput {
  return {
    reply: maskPersonalData(output.reply),
    handOver: output.handOver,
    reason: maskPersonalData(output.reason),
    orderDetails: {
      item: output.orderDetails.item
        ? maskPersonalData(output.orderDetails.item)
        : null,
      quantity: output.orderDetails.quantity
        ? maskPersonalData(output.orderDetails.quantity)
        : null,
      date: output.orderDetails.date
        ? maskPersonalData(output.orderDetails.date)
        : null,
      notes: output.orderDetails.notes
        ? maskPersonalData(output.orderDetails.notes)
        : null,
    },
  };
}

export class OpenAiSalesAgentAdapter implements SalesAgentLlmAdapter {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly endpoint = "https://api.openai.com/v1/chat/completions",
    private readonly fetcher: typeof fetch = globalThis.fetch,
  ) {}

  async reply(input: SalesAgentInput): Promise<SalesAgentOutput> {
    const safeInput = {
      message: maskPersonalData(input.message),
      language: input.language,
      sellerFaq: input.sellerFaq.map((entry) => ({
        question: maskPersonalData(entry.question),
        answer: maskPersonalData(entry.answer),
        language: entry.language,
      })),
      orderSoFar: Object.fromEntries(
        Object.entries(input.orderSoFar).map(([key, value]) => [
          key,
          typeof value === "string" ? maskPersonalData(value) : value,
        ]),
      ),
    };
    const response = await fetchWithTimeoutAndRetry(
      this.endpoint,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "Answer only from the provided seller FAQ. Return JSON with reply, orderDetails (item, quantity, date, notes), handOver, and reason. Never request or reveal phone numbers, addresses, or payment details.",
            },
            { role: "user", content: JSON.stringify(safeInput) },
          ],
        }),
      },
      this.fetcher,
    );
    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("choices" in payload) ||
      !Array.isArray(payload.choices) ||
      typeof payload.choices[0] !== "object" ||
      payload.choices[0] === null ||
      !("message" in payload.choices[0]) ||
      typeof payload.choices[0].message !== "object" ||
      payload.choices[0].message === null ||
      !("content" in payload.choices[0].message) ||
      typeof payload.choices[0].message.content !== "string"
    ) {
      throw new Error("LLM provider returned an invalid response");
    }
    let output: unknown;
    try {
      output = JSON.parse(payload.choices[0].message.content);
    } catch {
      throw new Error("LLM provider returned invalid JSON");
    }
    if (!isSalesAgentOutput(output)) {
      throw new Error("LLM provider returned an invalid sales-agent response");
    }
    return sanitizeOutput(output);
  }
}

export function createSalesAgentLlmAdapterFromEnv():
  | SalesAgentLlmAdapter
  | undefined {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return undefined;
  const model = process.env.LLM_MODEL;
  if (!model) {
    throw new Error("LLM_MODEL is required when LLM_API_KEY is configured");
  }
  return new OpenAiSalesAgentAdapter(apiKey, model);
}

export async function salesAgentAiReply(
  input: SalesAgentInput,
  adapter?: SalesAgentLlmAdapter,
): Promise<AiResult<SalesAgentOutput>> {
  const safeInput: SalesAgentInput = {
    ...input,
    message: maskPersonalData(input.message),
    sellerFaq: input.sellerFaq.map((entry) => ({
      ...entry,
      question: maskPersonalData(entry.question),
      answer: maskPersonalData(entry.answer),
    })),
  };
  const fallback = sanitizeOutput(salesAgentReply(safeInput));
  if (!adapter) {
    return {
      ok: true,
      data: fallback,
      confidence: 0.6,
      error: null,
      language: input.language,
    };
  }
  try {
    return {
      ok: true,
      data: sanitizeOutput(await adapter.reply(safeInput)),
      confidence: 0.9,
      error: null,
      language: input.language,
    };
  } catch {
    return {
      ok: false,
      data: fallback,
      confidence: 0,
      error: "LLM_FAILED",
      language: input.language,
    };
  }
}
