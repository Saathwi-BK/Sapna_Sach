import { describe, expect, it } from "vitest";
import {
  calculateShopStats,
  createShopStatsService,
  getResponseTimeLabel,
  type ShopStatsInput,
  type ShopStatsRecord,
} from "../src/services/shopStatsService";

describe("shop statistics", () => {
  it("calculates averages from offer responses and chat reply turns", () => {
    const input: ShopStatsInput = {
      messages: [
        {
          conversationId: "chat-1",
          senderShopId: "shop-1",
          recipientShopId: "buyer-1",
          createdAt: new Date("2026-01-01T10:00:00Z"),
        },
        {
          conversationId: "chat-1",
          senderShopId: "buyer-1",
          recipientShopId: "shop-1",
          createdAt: new Date("2026-01-01T10:30:00Z"),
        },
        {
          conversationId: "chat-1",
          senderShopId: "buyer-1",
          recipientShopId: "shop-1",
          createdAt: new Date("2026-01-01T11:00:00Z"),
        },
        {
          conversationId: "chat-1",
          senderShopId: "shop-1",
          recipientShopId: "buyer-1",
          createdAt: new Date("2026-01-01T11:15:00Z"),
        },
      ],
      offersReceived: [
        {
          createdAt: new Date("2026-01-01T08:00:00Z"),
          respondedAt: new Date("2026-01-01T08:30:00Z"),
        },
        {
          createdAt: new Date("2026-01-01T09:00:00Z"),
          respondedAt: null,
        },
      ],
      ratings: [5, 3],
      reviewCount: 2,
      dealsDone: 4,
      lastActive: new Date("2026-01-01T11:15:00Z"),
    };

    expect(calculateShopStats("shop-1", input)).toEqual({
      shopId: "shop-1",
      responseTimeAvg: 37.5,
      ratingAvg: 4,
      reviewCount: 2,
      dealsDone: 4,
      offersReceived: 2,
      lastActive: new Date("2026-01-01T11:15:00Z"),
    });
  });

  it("does not count unanswered messages and provides the one-hour label", () => {
    const input: ShopStatsInput = {
      messages: [
        {
          conversationId: "chat-1",
          senderShopId: "shop-1",
          recipientShopId: "buyer-1",
          createdAt: new Date("2026-01-01T10:00:00Z"),
        },
      ],
      offersReceived: [],
      ratings: [],
      reviewCount: 0,
      dealsDone: 0,
      lastActive: null,
    };
    expect(calculateShopStats("shop-1", input).responseTimeAvg).toBeNull();
    expect(getResponseTimeLabel(45)).toBe("usually replies within 1 hour");
    expect(getResponseTimeLabel(90)).toBe("usually replies within 2 hours");
    expect(getResponseTimeLabel(null)).toBe("No response-time data yet");
  });

  it("persists recalculated shop statistics", async () => {
    const saved: ShopStatsRecord[] = [];
    const service = createShopStatsService({
      async loadShopStatsInput() {
        return {
          messages: [],
          offersReceived: [],
          ratings: [4],
          reviewCount: 1,
          dealsDone: 1,
          lastActive: null,
        };
      },
      async saveShopStats(stats) {
        saved.push(stats);
        return stats;
      },
    });

    await service.recalculateShopStats("shop-1");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      shopId: "shop-1",
      ratingAvg: 4,
      reviewCount: 1,
      dealsDone: 1,
    });
  });
});
