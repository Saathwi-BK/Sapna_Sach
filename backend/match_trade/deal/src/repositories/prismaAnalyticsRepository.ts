import { PrismaClient } from "@prisma/client";
import { prismaClient } from "./prismaClient";
import {
  createAnalyticsService,
  runDealFollowUpJob,
  type AnalyticsRepository,
  type FollowUpRepository,
} from "../services/analyticsService";
import { createNotificationService } from "../services/notificationService";
import { PrismaNotificationRepository } from "./prismaNotificationRepository";

export class PrismaAnalyticsRepository implements AnalyticsRepository, FollowUpRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getWeeklyStats(userId: string, since: Date) {
    const [offersReceived, offersSent, offers, dealsDone, newReviews, stats] =
      await Promise.all([
        this.prisma.dealOffer.count({
          where: { sellerUserId: userId, createdAt: { gte: since } },
        }),
        this.prisma.dealOffer.count({
          where: { buyerUserId: userId, createdAt: { gte: since } },
        }),
        this.prisma.dealOffer.findMany({
          where: {
            createdAt: { gte: since },
            OR: [{ buyerUserId: userId }, { sellerUserId: userId }],
          },
          select: { status: true },
        }),
        this.prisma.deal.count({
          where: {
            doneAt: { gte: since },
            OR: [{ buyerUserId: userId }, { sellerUserId: userId }],
          },
        }),
        this.prisma.dealReview.count({
          where: { shopId: userId, createdAt: { gte: since } },
        }),
        this.prisma.shopStats.findUnique({
          where: { shopId: userId },
          select: { responseTimeAvg: true },
        }),
      ]);
    const acceptedOffers = offers.filter((offer) => offer.status === "ACCEPTED").length;
    return {
      offersReceived,
      offersSent,
      acceptanceRate: offers.length === 0 ? 0 : acceptedOffers / offers.length,
      dealsDone,
      averageResponseTime: stats?.responseTimeAvg ?? null,
      newReviews,
    };
  }

  async getImpact(userId: string) {
    const deals = await this.prisma.deal.findMany({
      where: {
        doneAt: { not: null },
        OR: [{ buyerUserId: userId }, { sellerUserId: userId }],
      },
      select: {
        offer: { select: { price: true, currency: true } },
        quote: { select: { price: true } },
      },
    });
    const values = new Map<string, number>();
    for (const deal of deals) {
      if (deal.offer) {
        values.set(
          deal.offer.currency,
          (values.get(deal.offer.currency) ?? 0) + Number(deal.offer.price),
        );
      } else if (deal.quote) {
        values.set("INR", (values.get("INR") ?? 0) + Number(deal.quote.price));
      }
    }
    return {
      dealsDone: deals.length,
      totalDealValue: [...values.entries()].map(([currency, amount]) => ({
        currency,
        amount,
      })),
    };
  }

  async listDealsNeedingFollowUp(cutoff: Date, limit: number) {
    return this.prisma.deal.findMany({
      where: { doneAt: { lte: cutoff }, followUpSentAt: null },
      orderBy: [{ doneAt: "asc" }, { id: "asc" }],
      take: limit,
      select: { id: true, buyerUserId: true, sellerUserId: true },
    });
  }

  async markFollowUpSent(dealId: string, sentAt: Date) {
    await this.prisma.deal.updateMany({
      where: { id: dealId, followUpSentAt: null },
      data: { followUpSentAt: sentAt },
    });
  }
}

export function createPrismaAnalyticsService() {
  return createAnalyticsService(new PrismaAnalyticsRepository(prismaClient));
}

export function createPrismaFollowUpJob() {
  const prisma = prismaClient;
  const repository = new PrismaAnalyticsRepository(prisma);
  const notifications = createNotificationService(new PrismaNotificationRepository(prisma));
  return () => runDealFollowUpJob(repository, notifications);
}
