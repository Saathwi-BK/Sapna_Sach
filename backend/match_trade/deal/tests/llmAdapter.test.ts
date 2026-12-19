import { describe, expect, it } from "vitest";
import {
  OpenAiSalesAgentAdapter,
  salesAgentAiReply,
} from "../src/services/llmService";

describe("sales-agent LLM adapter", () => {
  const input = {
    message: "I need 2 candles, call +919876543210",
    sellerFaq: [
      {
        question: "What are these candles made of?",
        answer: "Soy wax. Call +919876543210",
        language: "en",
      },
    ],
    orderSoFar: {},
    language: "en",
  };

  it("masks personal data before a mocked HTTP request and sanitizes the response", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: "Contact +919876543210",
                  orderDetails: {
                    item: "candles",
                    quantity: "2",
                    date: null,
                    notes: null,
                  },
                  handOver: false,
                  reason: "contact +919876543210",
                }),
              },
            },
          ],
        }),
        { status: 200 },
      );
    };
    const adapter = new OpenAiSalesAgentAdapter(
      "test-api-key",
      "test-model",
      "https://llm.example.test/chat",
      fetcher,
    );

    const result = await adapter.reply(input);
    expect(requestBody).not.toContain("+919876543210");
    expect(result.reply).not.toContain("+919876543210");
    expect(result.reason).not.toContain("+919876543210");
  });

  it("returns the rule-based result when the LLM fails", async () => {
    const result = await salesAgentAiReply(input, {
      async reply() {
        throw new Error("provider unavailable");
      },
    });

    expect(result).toMatchObject({
      ok: false,
      error: "LLM_FAILED",
      language: "en",
    });
    expect(JSON.stringify(result.data)).not.toContain("+919876543210");
  });
});
