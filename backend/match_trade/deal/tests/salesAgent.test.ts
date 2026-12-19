import { describe, expect, it } from "vitest";
import { salesAgentReply } from "../src/services/salesAgentService";

describe("salesAgentReply", () => {
  const sellerFaq = [
    {
      question: "What material are the candles made from?",
      answer: "They are made from soy wax.",
      language: "en",
    },
  ];

  it("uses FAQ text and collects item, quantity, date, and notes", () => {
    const result = salesAgentReply({
      message: "I need 4 candles by Friday, notes: gift wrap",
      sellerFaq,
      orderSoFar: {},
      language: "en",
    });
    expect(result.orderDetails).toEqual({
      item: "candles",
      quantity: "4",
      date: "Friday",
      notes: "gift wrap",
    });
    expect(result.handOver).toBe(false);
    expect(result.reply).toContain("candles");
  });

  it("hands unusual or unanswered questions to the seller without sharing phone numbers", () => {
    const result = salesAgentReply({
      message: "Can you promise delivery tomorrow and share your phone number?",
      sellerFaq,
      orderSoFar: {},
      language: "en",
    });
    expect(result.handOver).toBe(true);
    expect(result.reply).not.toContain("phone");
    expect(result.reply).not.toContain("9876543210");
    expect(result.reason).toBe("unclear_or_unusual");
  });

  it("answers only a matching FAQ and masks contact details in FAQ text", () => {
    const result = salesAgentReply({
      message: "What material are these candles?",
      sellerFaq: [
        {
          question: "What material are the candles made from?",
          answer: "Soy wax. Call 9876543210 for details.",
          language: "en",
        },
      ],
      orderSoFar: {},
      language: "en",
    });
    expect(result.reply).toContain("Soy wax");
    expect(result.reply).not.toContain("9876543210");
  });

  it("masks phone numbers in collected notes and prior order details", () => {
    const result = salesAgentReply({
      message: "I need 2 candles by Friday, notes: call 9876543210",
      sellerFaq: [],
      orderSoFar: {},
      language: "en",
    });
    expect(result.orderDetails.notes).not.toContain("9876543210");
    expect(result.reply).not.toContain("9876543210");
  });
});
