import { PrismaClient } from "@prisma/client";
import { prismaClient } from "./prismaClient";
import {
  createSalesService,
  type OrderDraftRecord,
  type SalesRepository,
  type SellerFaqRecord,
} from "../services/salesService";
import { createNotificationService } from "../services/notificationService";
import { PrismaNotificationRepository } from "./prismaNotificationRepository";

export class PrismaSalesRepository implements SalesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createFaq(
    input: Omit<SellerFaqRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<SellerFaqRecord> {
    return this.prisma.dealSellerFaq.create({ data: input });
  }

  async findFaqByIdempotencyKey(sellerUserId: string, key: string) {
    return this.prisma.dealSellerFaq.findUnique({
      where: { sellerUserId_idempotencyKey: { sellerUserId, idempotencyKey: key } },
    });
  }

  async listFaqs(sellerUserId: string, limit: number, cursor?: string) {
    const items = await this.prisma.dealSellerFaq.findMany({
      where: { sellerUserId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async updateFaq(
    sellerUserId: string,
    id: string,
    input: Partial<Pick<SellerFaqRecord, "question" | "answer" | "language">>,
  ) {
    const updated = await this.prisma.dealSellerFaq.updateMany({
      where: { id, sellerUserId },
      data: input,
    });
    return updated.count === 1
      ? this.prisma.dealSellerFaq.findUnique({ where: { id } })
      : null;
  }

  async deleteFaq(sellerUserId: string, id: string) {
    const deleted = await this.prisma.dealSellerFaq.deleteMany({
      where: { id, sellerUserId },
    });
    return deleted.count === 1;
  }

  async findChat(chatId: string) {
    return this.prisma.dealChat.findUnique({
      where: { id: chatId },
      select: { participantOneUserId: true, participantTwoUserId: true },
    });
  }

  async listSellerFaqs(sellerUserId: string, language: string) {
    return this.prisma.dealSellerFaq.findMany({
      where: { sellerUserId, language },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 100,
    });
  }

  async findOrderDraft(chatId: string): Promise<OrderDraftRecord | null> {
    const draft = await this.prisma.dealOrderDraft.findUnique({ where: { chatId } });
    if (!draft) return null;
    return {
      ...draft,
      date: draft.neededBy,
    };
  }

  async saveOrderDraft(
    input: Omit<OrderDraftRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<OrderDraftRecord> {
    const { date, ...rest } = input;
    const draft = await this.prisma.dealOrderDraft.upsert({
      where: { chatId: input.chatId },
      create: { ...rest, neededBy: date },
      update: { ...rest, neededBy: date },
    });
    return { ...draft, date: draft.neededBy };
  }
}

export function createPrismaSalesService() {
  const prisma = prismaClient;
  return createSalesService(
    new PrismaSalesRepository(prisma),
    createNotificationService(new PrismaNotificationRepository(prisma)),
  );
}
