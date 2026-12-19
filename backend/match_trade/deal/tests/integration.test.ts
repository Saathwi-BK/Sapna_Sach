import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createChatService,
  type TranslationProvider,
} from "../src/services/chatService";
import { createDealService } from "../src/services/dealService";
import { PrismaChatRepository } from "../src/repositories/prismaChatRepository";
import { PrismaDealRepository } from "../src/repositories/prismaDealRepository";
import { PrismaShopStatsRepository } from "../src/repositories/prismaShopStatsRepository";
import { PrismaTrustRepository } from "../src/repositories/prismaTrustRepository";
import { createShopStatsService } from "../src/services/shopStatsService";
import { createTrustService } from "../src/services/trustService";

const databaseUrl = process.env.TEST_DATABASE_URL;
const runId = `deal-integration-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const buyerId = `${runId}-buyer`;
const sellerId = `${runId}-seller`;
let prisma: PrismaClient | undefined;

const translationProvider: TranslationProvider = {
  async translate(text, _fromLang, toLang) {
    return { text: `${toLang}:${text}`, confidence: 1 };
  },
  async detect() {
    return { language: "en", confidence: 1 };
  },
};

describe.skipIf(!databaseUrl)("database integration", () => {
  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.dealChat.deleteMany({
      where: {
        OR: [
          { participantOneUserId: { startsWith: runId } },
          { participantTwoUserId: { startsWith: runId } },
        ],
      },
    });
    await prisma.deal.deleteMany({
      where: {
        OR: [
          { buyerUserId: { startsWith: runId } },
          { sellerUserId: { startsWith: runId } },
        ],
      },
    });
    await prisma.dealOffer.deleteMany({
      where: { buyerUserId: { startsWith: runId } },
    });
    await prisma.shopStats.deleteMany({
      where: { shopId: { startsWith: runId } },
    });
    await prisma.$disconnect();
  });

  it("persists offers and only exposes contact after acceptance", async () => {
    const service = createDealService(
      new PrismaDealRepository(prisma!),
      async () => "+15551234567",
    );
    const offer = await service.createOffer(
      { userId: buyerId, role: "buyer" },
      {
        sellerUserId: sellerId,
        productName: "Integration basket",
        price: 250,
        idempotencyKey: `${runId}-offer`,
      },
    );

    expect(offer.status).toBe("PENDING");
    expect(JSON.stringify(offer)).not.toContain("+15551234567");
    await expect(
      service.getContact(offer.id, { userId: buyerId, role: "buyer" }),
    ).rejects.toMatchObject({ status: 409 });

    const accepted = await service.acceptOffer(
      offer.id,
      { userId: sellerId, role: "seller" },
      `${runId}-accept`,
    );
    expect(accepted.contactPhone).toBe("+15551234567");
    expect(
      await prisma!.dealPhoneShareLog.count({ where: { dealId: accepted.deal.id } }),
    ).toBe(1);
    await expect(
      service.getContact(offer.id, { userId: `${runId}-other`, role: "buyer" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("persists chat messages and applies the configured translation provider", async () => {
    const service = createChatService(
      new PrismaChatRepository(prisma!),
      translationProvider,
    );
    const chat = await service.createChat(
      { userId: buyerId, role: "buyer" },
      {
        participantUserId: sellerId,
        needId: "00000000-0000-4000-8000-000000000021",
        idempotencyKey: `${runId}-chat`,
      },
    );
    const message = await service.sendMessage(
      chat.id,
      { userId: buyerId, role: "buyer" },
      "Basket details please",
      `${runId}-message`,
    );
    await service.setTranslationConsent(
      chat.id,
      { userId: buyerId, role: "buyer" },
      true,
    );

    const page = await service.getChat(
      chat.id,
      { userId: buyerId, role: "buyer" },
      20,
      undefined,
      "hi",
    );
    expect(page.messages).toHaveLength(1);
    expect(page.messages[0].id).toBe(message.id);
    expect(page.messages[0].translatedText).toBe("hi:Basket details please");
  });

  it("persists completed-deal reviews and recalculates shop_stats", async () => {
    const deal = await prisma!.deal.create({
      data: {
        buyerUserId: buyerId,
        sellerUserId: sellerId,
        buyerDoneAt: new Date(),
        sellerDoneAt: new Date(),
        doneAt: new Date(),
      },
    });
    const stats = createShopStatsService(new PrismaShopStatsRepository(prisma!));
    const service = createTrustService(
      new PrismaTrustRepository(prisma!),
      stats,
    );
    const review = await service.createReview(
      { userId: buyerId, role: "buyer" },
      deal.id,
      sellerId,
      "Good quality basket",
      `${runId}-review`,
    );
    await service.createRating(
      { userId: buyerId, role: "buyer" },
      deal.id,
      5,
      `${runId}-rating`,
    );

    expect(review.text).toBe("Good quality basket");
    await expect(
      prisma!.shopStats.findUniqueOrThrow({ where: { shopId: sellerId } }),
    ).resolves.toMatchObject({ reviewCount: 1, ratingAvg: 5 });
  });
});
