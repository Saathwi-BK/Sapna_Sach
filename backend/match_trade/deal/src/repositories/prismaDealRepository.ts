import { PrismaClient, type DealOffer } from "@prisma/client";
import { getContactPhone } from "../services/contactPhone";
import { createShopStatsService } from "../services/shopStatsService";
import { PrismaShopStatsRepository } from "./prismaShopStatsRepository";
import { createNotificationService } from "../services/notificationService";
import { PrismaNotificationRepository } from "./prismaNotificationRepository";
import {
  createDealService,
  type DealRecord,
  type DealRepository,
  type OfferRecord,
} from "../services/dealService";
import type {
  RiskFlagInput,
  StoredRiskFlag,
} from "../services/safetyService";
import { parseRiskReasons } from "../services/safetyService";
import { recordUserBehaviour } from "./prismaBehaviourTracker";
import { createSharedTableAdaptersFromEnv } from "./sharedTableAdapters";
import { prismaClient } from "./prismaClient";

function toOfferRecord(offer: DealOffer): OfferRecord {
  return {
    id: offer.id,
    buyerUserId: offer.buyerUserId,
    sellerUserId: offer.sellerUserId,
    productName: offer.productName,
    price: offer.price.toString(),
    currency: offer.currency,
    idempotencyKey: offer.idempotencyKey,
    needId: offer.needId,
    status: offer.status,
    createdAt: offer.createdAt,
  };
}

export class PrismaDealRepository implements DealRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createOffer(
    input: Omit<OfferRecord, "id" | "status" | "createdAt">,
  ): Promise<OfferRecord> {
    const offer = await this.prisma.dealOffer.create({ data: input });
    await recordUserBehaviour(this.prisma, input.buyerUserId);
    return toOfferRecord(offer);
  }

  async findOffer(offerId: string): Promise<OfferRecord | null> {
    const offer = await this.prisma.dealOffer.findUnique({
      where: { id: offerId },
    });
    return offer ? toOfferRecord(offer) : null;
  }

  async findOfferByIdempotencyKey(
    buyerUserId: string,
    key: string,
  ): Promise<OfferRecord | null> {
    const offer = await this.prisma.dealOffer.findUnique({
      where: { buyerUserId_idempotencyKey: { buyerUserId, idempotencyKey: key } },
    });
    return offer ? toOfferRecord(offer) : null;
  }

  async acceptPendingOffer(
    offerId: string,
    idempotencyKey: string,
  ): Promise<DealRecord | null> {
    return this.prisma.$transaction(async (transaction) => {
      const offer = await transaction.dealOffer.findUnique({
        where: { id: offerId },
      });
      if (!offer || offer.status !== "PENDING") {
        return null;
      }

      const updated = await transaction.dealOffer.updateMany({
        where: { id: offerId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (updated.count !== 1) {
        return null;
      }

      const deal = await transaction.deal.create({
        data: {
          offerId,
          buyerUserId: offer.buyerUserId,
          sellerUserId: offer.sellerUserId,
          acceptanceIdempotencyKey: idempotencyKey,
        },
      });
      return {
        id: deal.id,
        offerId,
        buyerUserId: deal.buyerUserId,
        sellerUserId: deal.sellerUserId,
        acceptedAt: deal.acceptedAt,
        acceptanceIdempotencyKey: deal.acceptanceIdempotencyKey,
      };
    });
  }

  async rejectPendingOffer(offerId: string): Promise<OfferRecord | null> {
    const updated = await this.prisma.dealOffer.updateMany({
      where: { id: offerId, status: "PENDING" },
      data: { status: "REJECTED" },
    });
    if (updated.count !== 1) {
      return null;
    }

    return this.findOffer(offerId);
  }

  async findDealByOfferId(offerId: string): Promise<DealRecord | null> {
    const deal = await this.prisma.deal.findUnique({
      where: { offerId },
    });
    return deal && deal.offerId
      ? {
          id: deal.id,
          offerId: deal.offerId,
          buyerUserId: deal.buyerUserId,
          sellerUserId: deal.sellerUserId,
          acceptedAt: deal.acceptedAt,
          acceptanceIdempotencyKey: deal.acceptanceIdempotencyKey,
        }
      : null;
  }

  async createPhoneShareLog(entry: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }): Promise<void> {
    await this.prisma.dealPhoneShareLog.create({ data: entry });
  }

  async createRiskFlag(input: RiskFlagInput): Promise<void> {
    await this.prisma.dealRiskFlag.create({
      data: {
        ...input,
        risk: input.risk === "high" ? "HIGH" : "MEDIUM",
      },
    });
    await recordUserBehaviour(this.prisma, input.actorUserId, {
      targetType: input.targetType,
      targetId: input.targetId,
    });
  }

  async findRiskFlag(
    targetType: "offer" | "message",
    targetId: string,
  ): Promise<StoredRiskFlag | null> {
    const flag = await this.prisma.dealRiskFlag.findFirst({
      where: { targetType, targetId },
      orderBy: { createdAt: "desc" },
      select: { risk: true, reasons: true },
    });
    if (!flag) return null;
    return {
      risk: flag.risk === "HIGH" ? "high" : "medium",
      reasons: parseRiskReasons(flag.reasons),
    };
  }
}

export function createPrismaDealService() {
  const prisma = prismaClient;
  const sharedTables = createSharedTableAdaptersFromEnv(prisma);
  return createDealService(
    new PrismaDealRepository(prisma),
    sharedTables?.getContactPhone.bind(sharedTables) ?? getContactPhone,
    createShopStatsService(new PrismaShopStatsRepository(prisma)),
    createNotificationService(new PrismaNotificationRepository(prisma)),
    sharedTables
      ? async (needId) => {
          const need = await sharedTables.findNeedById(needId);
          return need ? { userId: need.userId } : null;
        }
      : undefined,
  );
}
