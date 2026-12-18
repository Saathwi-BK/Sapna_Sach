import { describe, expect, it } from "vitest";
import {
  createAnalyticsService,
  followUpMessage,
  runDealFollowUpJob,
  writeInsights,
  type WeeklyStats,
} from "../src/services/analyticsService";

describe("follow-up and impact language", () => {
  it("uses a generic feedback prompt without contact data", () => {
    const message = followUpMessage(
      { item: "handmade baskets", contactPhone: "9876543210" },
      "en",
    );
    expect(message).toContain("feedback");
    expect(message).not.toContain("9876543210");
  });

  it("writes plain insights from supplied metrics", () => {
    const stats: WeeklyStats = {
      offersReceived: 10,
      offersSent: 5,
      acceptanceRate: 0.6,
      dealsDone: 3,
      averageResponseTime: 45,
      newReviews: 2,
    };
    const output = writeInsights(stats, "en");
    expect(output.summary).toContain("3");
    expect(output.highlights).toContain("60% offer acceptance");
  });

  it("creates participant feedback notifications after the two-day cutoff", async () => {
    const now = new Date("2026-12-18T12:00:00.000Z");
    const notified: string[] = [];
    const marked: string[] = [];
    const count = await runDealFollowUpJob(
      {
        async listDealsNeedingFollowUp(cutoff) {
          expect(cutoff.toISOString()).toBe("2026-12-16T12:00:00.000Z");
          return [{ id: "deal-1", buyerUserId: "buyer", sellerUserId: "seller" }];
        },
        async markFollowUpSent(dealId) {
          marked.push(dealId);
        },
      },
      {
        async notify(userId, type) {
          notified.push(`${userId}:${type}`);
          return {};
        },
      },
      now,
    );
    expect(count).toBe(2);
    expect(notified).toEqual([
      "buyer:DEAL_FOLLOW_UP",
      "seller:DEAL_FOLLOW_UP",
    ]);
    expect(marked).toEqual(["deal-1"]);
  });

  it("labels commission savings as an estimate and applies the configured percentage", async () => {
    const previous = process.env.COMMISSION_SAVED_PERCENT;
    process.env.COMMISSION_SAVED_PERCENT = "12.5";
    try {
      const service = createAnalyticsService({
        async getWeeklyStats() {
          throw new Error("not used");
        },
        async getImpact() {
          return {
            dealsDone: 2,
            totalDealValue: [{ currency: "INR", amount: 1000 }],
          };
        },
      });
      await expect(service.impact("buyer")).resolves.toMatchObject({
        dealsDone: 2,
        estimatedCommissionSaved: [
          { currency: "INR", amount: 125, label: "estimate", percent: 12.5 },
        ],
      });
    } finally {
      if (previous === undefined) delete process.env.COMMISSION_SAVED_PERCENT;
      else process.env.COMMISSION_SAVED_PERCENT = previous;
    }
  });
});
