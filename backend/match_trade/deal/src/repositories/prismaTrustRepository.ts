import { PrismaClient } from "@prisma/client";
import {
  createTrustService,
  type RatingRecord,
  type ReviewRecord,
  type TrustDeal,
  type TrustRepository,
} from "../services/trustService";
import type { ShopStatsRecord } from "../services/shopStatsService";
import { createShopStatsService } from "../services/shopStatsService";
import { PrismaShopStatsRepository } from "./prismaShopStatsRepository";
import { createNotificationService } from "../services/notificationService";
import { PrismaNotificationRepository } from "./prismaNotificationRepository";
import { createShopsVerificationStub } from "../services/shopsStub";
import { createSharedTableAdaptersFromEnv } from "./sharedTableAdapters";
import { prismaClient } from "./prismaClient";

function toTrustDeal(deal: {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
  buyerDoneAt: Date | null;
  sellerDoneAt: Date | null;
  doneAt: Date | null;
}): TrustDeal {
  return {
    id: deal.id,
    buyerUserId: deal.buyerUserId,
    sellerUserId: deal.sellerUserId,
    buyerDoneAt: deal.buyerDoneAt,
    sellerDoneAt: deal.sellerDoneAt,
    doneAt: deal.doneAt,
  };
}

export class PrismaTrustRepository implements TrustRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findTrustDeal(dealId: string): Promise<TrustDeal | null> {
    const deal = await this.prisma.deal.findUnique({ where: { id: dealId } });
    return deal ? toTrustDeal(deal) : null;
  }

  async confirmDone(dealId: string, userId: string): Promise<TrustDeal | null> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.deal.findUnique({
        where: { id: dealId },
      });
      if (!current) return null;

      const updated = await transaction.deal.update({
        where: { id: dealId },
        data:
          userId === current.buyerUserId
            ? { buyerDoneAt: current.buyerDoneAt ?? new Date() }
            : { sellerDoneAt: current.sellerDoneAt ?? new Date() },
      });
      const complete = updated.buyerDoneAt !== null && updated.sellerDoneAt !== null;
      const result =
        complete && updated.doneAt === null
          ? await transaction.deal.update({
              where: { id: dealId },
              data: { doneAt: new Date() },
            })
          : updated;
      return toTrustDeal(result);
    });
  }

  async findReview(
    dealId: string,
    reviewerUserId: string,
  ): Promise<ReviewRecord | null> {
    return this.prisma.dealReview.findUnique({
      where: { dealId_reviewerUserId: { dealId, reviewerUserId } },
    });
  }

  async findReviewByIdempotencyKey(
    reviewerUserId: string,
    key: string,
  ): Promise<ReviewRecord | null> {
    return this.prisma.dealReview.findUnique({
      where: { reviewerUserId_idempotencyKey: { reviewerUserId, idempotencyKey: key } },
    });
  }

  async findReviewById(reviewId: string): Promise<ReviewRecord | null> {
    return this.prisma.dealReview.findUnique({ where: { id: reviewId } });
  }

  async createReview(
    input: Omit<ReviewRecord, "id" | "createdAt">,
  ): Promise<ReviewRecord> {
    return this.prisma.dealReview.create({ data: input });
  }

  async listReviews(
    shopId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ reviews: ReviewRecord[]; hasMore: boolean }> {
    const reviews = await this.prisma.dealReview.findMany({
      where: { shopId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return { reviews: reviews.slice(0, limit), hasMore: reviews.length > limit };
  }

  async findRating(
    dealId: string,
    raterUserId: string,
  ): Promise<RatingRecord | null> {
    return this.prisma.dealRating.findUnique({
      where: { dealId_raterUserId: { dealId, raterUserId } },
    });
  }

  async findRatingByIdempotencyKey(
    raterUserId: string,
    key: string,
  ): Promise<RatingRecord | null> {
    return this.prisma.dealRating.findUnique({
      where: { raterUserId_idempotencyKey: { raterUserId, idempotencyKey: key } },
    });
  }

  async createRating(
    input: Omit<RatingRecord, "id" | "createdAt">,
  ): Promise<RatingRecord> {
    return this.prisma.dealRating.create({ data: input });
  }

  async findShopStats(shopId: string): Promise<ShopStatsRecord | null> {
    return this.prisma.shopStats.findUnique({ where: { shopId } });
  }
}

export function createPrismaTrustService() {
  const prisma = prismaClient;
  const sharedTables = createSharedTableAdaptersFromEnv(prisma);
  return createTrustService(
    new PrismaTrustRepository(prisma),
    createShopStatsService(new PrismaShopStatsRepository(prisma)),
    sharedTables
      ? { getVerificationLevel: sharedTables.getVerificationLevel.bind(sharedTables) }
      : createShopsVerificationStub(),
    createNotificationService(new PrismaNotificationRepository(prisma)),
  );
}
