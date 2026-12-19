import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { detectRisk } from "../src/services/safetyService";

describe("detectRisk", () => {
  it.each([
    ["send money first and I will ship", "advance_payment"],
    ["Please pay advance before I start", "advance_payment"],
    ["Pehle paise bhejo, phir order confirm", "advance_payment"],
    ["Advance de do pehle", "advance_payment"],
    ["Send your UPI ID before we accept the deal", "early_upi"],
    ["QR scan karo deal accept hone se pehle", "early_upi"],
    ["Let's continue on WhatsApp instead", "off_app_link"],
    ["Chat me WhatsApp par aao", "off_app_link"],
    ["Offer valid only now, hurry or lose it", "pressure"],
    ["Jaldi karo, abhi nahi toh kabhi nahi", "pressure"],
    ["Call me at 9876543210 before the deal is accepted", "early_phone"],
  ])("detects risk in %s", (text, reason) => {
    const result = detectRisk(text);
    expect(result.risk).not.toBe("low");
    expect(result.reasons).toContain(reason);
    expect(result.warning).toBeTruthy();
  });

  it("returns low risk for ordinary trade conversation", () => {
    expect(detectRisk("Can you share the colors and sizes?")).toEqual({
      risk: "low",
      reasons: [],
      warning: null,
    });
  });

  it("combines reasons and raises severe payment/UPI attempts to high", () => {
    const result = detectRisk("Pehle paise bhejo, send UPI QR now");
    expect(result.risk).toBe("high");
    expect(result.reasons).toEqual(
      expect.arrayContaining(["advance_payment", "early_upi"]),
    );
  });

  it("provides translation-ready safety tips without authentication", async () => {
    const response = await request(createApp()).get(
      "/api/trade/deal/safety-tips",
    );
    expect(response.status).toBe(200);
    expect(response.body.tips).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "keep_chat_in_app",
          en: expect.any(String),
        }),
      ]),
    );
  });
});
