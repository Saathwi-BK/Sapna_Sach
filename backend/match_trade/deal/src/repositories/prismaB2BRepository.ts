import { Prisma, PrismaClient } from "@prisma/client";
import {
  createB2BService,
  type B2BRepository,
  type B2BRequestRecord,
  type QuoteRecord,
} from "../services/b2bService";
import { getContactPhone } from "../services/contactPhone";
import { createShopsVerificationStub } from "../services/shopsStub";
import { createSharedTableAdaptersFromEnv } from "./sharedTableAdapters";
import { prismaClient } from "./prismaClient";

function toRequestRecord(request: {
  id: string;
  requesterUserId: string;
  idempotencyKey: string;
  category: string;
  item: string;
  quantity: string;
  neededBy: string;
  area: string;
  budget: Prisma.Decimal | null;
  status: "OPEN" | "CLOSED";
  createdAt: Date;
  updatedAt: Date;
}): B2BRequestRecord {
  return {
    ...request,
    budget: request.budget?.toString() ?? null,
  };
}

function toQuoteRecord(quote: {
  id: string;
  requestId: string;
  sellerUserId: string;
  supplierShopId: string;
  idempotencyKey: string;
  price: Prisma.Decimal;
  deliveryDate: string;
  notes: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: Date;
}): QuoteRecord {
  return { ...quote, price: quote.price.toString() };
}

export class PrismaB2BRepository implements B2BRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createRequest(
    input: Omit<B2BRequestRecord, "id" | "status" | "createdAt" | "updatedAt">,
  ) {
    const request = await this.prisma.dealB2BRequest.create({
      data: { ...input, budget: input.budget === null ? null : new Prisma.Decimal(input.budget) },
    });
    return toRequestRecord(request);
  }

  async findRequestByIdempotencyKey(userId: string, key: string) {
    const request = await this.prisma.dealB2BRequest.findUnique({
      where: { requesterUserId_idempotencyKey: { requesterUserId: userId, idempotencyKey: key } },
    });
    return request ? toRequestRecord(request) : null;
  }

  async findRequest(id: string) {
    const request = await this.prisma.dealB2BRequest.findUnique({ where: { id } });
    return request ? toRequestRecord(request) : null;
  }

  async listRequests(limit: number, cursor?: string) {
    const items = await this.prisma.dealB2BRequest.findMany({
      where: { status: "OPEN" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return {
      items: items.slice(0, limit).map(toRequestRecord),
      hasMore: items.length > limit,
    };
  }

  async createQuote(input: Omit<QuoteRecord, "id" | "status" | "createdAt">) {
    const quote = await this.prisma.dealQuote.create({
      data: { ...input, price: new Prisma.Decimal(input.price) },
    });
    return toQuoteRecord(quote);
  }

  async findQuoteByIdempotencyKey(userId: string, key: string) {
    const quote = await this.prisma.dealQuote.findUnique({
      where: { sellerUserId_idempotencyKey: { sellerUserId: userId, idempotencyKey: key } },
    });
    return quote ? toQuoteRecord(quote) : null;
  }

  async findQuote(id: string) {
    const quote = await this.prisma.dealQuote.findUnique({ where: { id } });
    return quote ? toQuoteRecord(quote) : null;
  }

  async hasQuoteFromSeller(requestId: string, sellerUserId: string) {
    const quote = await this.prisma.dealQuote.findUnique({
      where: { requestId_sellerUserId: { requestId, sellerUserId } },
      select: { id: true },
    });
    return quote !== null;
  }

  async listQuotes(requestId: string, limit: number, cursor?: string) {
    const items = await this.prisma.dealQuote.findMany({
      where: { requestId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return {
      items: items.slice(0, limit).map(toQuoteRecord),
      hasMore: items.length > limit,
    };
  }

  async getSupplierStats(shopId: string) {
    const stats = await this.prisma.shopStats.findUnique({
      where: { shopId },
      select: { ratingAvg: true, responseTimeAvg: true },
    });
    return {
      ratingAvg: stats?.ratingAvg ?? 0,
      responseTimeAvg: stats?.responseTimeAvg ?? null,
    };
  }

  async acceptQuote(quoteId: string, requesterUserId: string, idempotencyKey: string) {
    return this.prisma.$transaction(async (transaction) => {
      const quote = await transaction.dealQuote.findUnique({
        where: { id: quoteId },
        include: { request: true, deal: true },
      });
      if (!quote || quote.request.requesterUserId !== requesterUserId) return null;
      if (
        quote.status === "ACCEPTED" &&
        quote.deal?.acceptanceIdempotencyKey === idempotencyKey
      ) {
        return {
          dealId: quote.deal.id,
          buyerUserId: quote.deal.buyerUserId,
          sellerUserId: quote.deal.sellerUserId,
        };
      }
      if (quote.status !== "PENDING" || quote.request.status !== "OPEN") return null;

      const changed = await transaction.dealQuote.updateMany({
        where: { id: quoteId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (changed.count !== 1) return null;
      await transaction.dealB2BRequest.update({
        where: { id: quote.requestId },
        data: { status: "CLOSED" },
      });
      const deal = await transaction.deal.create({
        data: {
          quoteId,
          buyerUserId: quote.request.requesterUserId,
          sellerUserId: quote.sellerUserId,
          acceptanceIdempotencyKey: idempotencyKey,
        },
      });
      return {
        dealId: deal.id,
        buyerUserId: deal.buyerUserId,
        sellerUserId: deal.sellerUserId,
      };
    });
  }

  async createPhoneShareLog(input: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }) {
    await this.prisma.dealPhoneShareLog.create({ data: input });
  }
}

export function createPrismaB2BService() {
  const prisma = prismaClient;
  const sharedTables = createSharedTableAdaptersFromEnv(prisma);
  const verification = sharedTables
    ? { getVerificationLevel: sharedTables.getVerificationLevel.bind(sharedTables) }
    : createShopsVerificationStub();
  return createB2BService(
    new PrismaB2BRepository(prisma),
    sharedTables?.getContactPhone.bind(sharedTables) ?? getContactPhone,
    (shopId) => verification.getVerificationLevel(shopId),
  );
}
