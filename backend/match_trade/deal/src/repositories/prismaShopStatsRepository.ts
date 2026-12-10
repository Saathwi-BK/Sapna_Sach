import { PrismaClient } from "@prisma/client";
import {
  type ShopStatsInput,
  type ShopStatsRecord,
  type ShopStatsRepository,
} from "../services/shopStatsService";

export class PrismaShopStatsRepository implements ShopStatsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async loadShopStatsInput(shopId: string): Promise<ShopStatsInput> {
    const chats = await this.prisma.dealChat.findMany({
      where: {
        OR: [
          { participantOneUserId: shopId },
          { participantTwoUserId: shopId },
        ],
      },
      select: {
        id: true,
        participantOneUserId: true,
        participantTwoUserId: true,
        messages: { select: { senderUserId: true, createdAt: true } },
      },
    });
    const messages = chats.flatMap((chat) =>
      chat.messages.map((message) => ({
        conversationId: chat.id,
        senderShopId: message.senderUserId,
        recipientShopId:
          message.senderUserId === chat.participantOneUserId
            ? chat.participantTwoUserId
            : chat.participantOneUserId,
        createdAt: message.createdAt,
      })),
    );
    const offers = await this.prisma.dealOffer.findMany({
      where: { sellerUserId: shopId },
      select: { createdAt: true, updatedAt: true, status: true },
    });
    const ratings = await this.prisma.dealRating.findMany({
      where: { shopId },
      select: { score: true },
    });
    const [reviewCount, dealsDone] = await Promise.all([
      this.prisma.dealReview.count({ where: { shopId } }),
      this.prisma.deal.count({
        where: {
          doneAt: { not: null },
          OR: [{ buyerUserId: shopId }, { sellerUserId: shopId }],
        },
      }),
    ]);

    const lastActiveDates = [
      ...chats.flatMap((chat) =>
        chat.messages
          .filter((message) => message.senderUserId === shopId)
          .map((message) => message.createdAt),
      ),
      ...offers
        .filter((offer) => offer.status !== "PENDING")
        .map((offer) => offer.updatedAt),
    ];
    const lastActive =
      lastActiveDates.length > 0
        ? lastActiveDates.reduce((latest, date) =>
            date.getTime() > latest.getTime() ? date : latest,
          )
        : null;

    return {
      messages,
      offersReceived: offers.map((offer) => ({
        createdAt: offer.createdAt,
        respondedAt: offer.status === "PENDING" ? null : offer.updatedAt,
      })),
      ratings: ratings.map((rating) => rating.score),
      reviewCount,
      dealsDone,
      lastActive,
    };
  }

  async saveShopStats(stats: ShopStatsRecord): Promise<ShopStatsRecord> {
    return this.prisma.shopStats.upsert({
      where: { shopId: stats.shopId },
      create: stats,
      update: {
        responseTimeAvg: stats.responseTimeAvg,
        ratingAvg: stats.ratingAvg,
        reviewCount: stats.reviewCount,
        dealsDone: stats.dealsDone,
        offersReceived: stats.offersReceived,
        lastActive: stats.lastActive,
      },
    });
  }
}
