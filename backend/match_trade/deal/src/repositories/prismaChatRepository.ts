import { Prisma, PrismaClient } from "@prisma/client";
import {
  createChatService,
  type ChatRecord,
  type ChatRepository,
  type MessageRecord,
} from "../services/chatService";
import { createShopStatsService } from "../services/shopStatsService";
import { PrismaShopStatsRepository } from "./prismaShopStatsRepository";
import { createNotificationService } from "../services/notificationService";
import { PrismaNotificationRepository } from "./prismaNotificationRepository";
import type {
  RiskFlagInput,
  StoredRiskFlag,
} from "../services/safetyService";
import { parseRiskReasons } from "../services/safetyService";
import { recordUserBehaviour } from "./prismaBehaviourTracker";
import {
  createSharedTableAdaptersFromEnv,
  type SharedTableAdapters,
} from "./sharedTableAdapters";
import { prismaClient } from "./prismaClient";

export class PrismaChatRepository implements ChatRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly sharedTables?: SharedTableAdapters,
  ) {}

  async findOfferContext(offerId: string) {
    return this.prisma.dealOffer.findUnique({
      where: { id: offerId },
      select: {
        buyerUserId: true,
        sellerUserId: true,
        status: true,
      },
    });
  }

  async findNeedOwner(
    needId: string,
  ): Promise<{ userId: string } | null | undefined> {
    if (!this.sharedTables) return undefined;
    const need = await this.sharedTables.findNeedById(needId);
    return need ? { userId: need.userId } : null;
  }

  async createChat(
    input: Omit<ChatRecord, "id" | "createdAt">,
  ): Promise<ChatRecord> {
    return this.prisma.dealChat.create({ data: input });
  }

  async findChatByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<ChatRecord | null> {
    return this.prisma.dealChat.findUnique({
      where: {
        participantOneUserId_idempotencyKey: {
          participantOneUserId: userId,
          idempotencyKey: key,
        },
      },
    });
  }

  async findChat(chatId: string): Promise<ChatRecord | null> {
    return this.prisma.dealChat.findUnique({ where: { id: chatId } });
  }

  async isOfferAccepted(offerId: string): Promise<boolean> {
    const offer = await this.prisma.dealOffer.findUnique({
      where: { id: offerId },
      select: { status: true },
    });
    return offer?.status === "ACCEPTED";
  }

  async findMessageById(
    chatId: string,
    messageId: string,
  ): Promise<MessageRecord | null> {
    const message = await this.prisma.dealMessage.findUnique({
      where: { id: messageId },
    });
    return message?.chatId === chatId ? message : null;
  }

  async findMessageByIdempotencyKey(
    chatId: string,
    senderUserId: string,
    key: string,
  ): Promise<MessageRecord | null> {
    return this.prisma.dealMessage.findFirst({
      where: { chatId, senderUserId, idempotencyKey: key },
    });
  }

  async createMessage(
    input: Omit<MessageRecord, "id" | "createdAt">,
  ): Promise<MessageRecord> {
    try {
      return await this.prisma.dealMessage.create({ data: input });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        input.idempotencyKey
      ) {
        const existing = await this.findMessageByIdempotencyKey(
          input.chatId,
          input.senderUserId,
          input.idempotencyKey,
        );
        if (existing) return existing;
        throw error;
      }
      throw error;
    }
  }

  async listMessages(
    chatId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ messages: MessageRecord[]; hasMore: boolean }> {
    const messages = await this.prisma.dealMessage.findMany({
      where: { chatId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return {
      messages: messages.slice(0, limit),
      hasMore: messages.length > limit,
    };
  }

  async setTranslationConsent(
    chatId: string,
    userId: string,
    granted: boolean,
  ): Promise<void> {
    const now = new Date();
    await this.prisma.dealConsent.upsert({
      where: { chatId_userId: { chatId, userId } },
      create: {
        chatId,
        userId,
        grantedAt: granted ? now : null,
        withdrawnAt: granted ? null : now,
      },
      update: {
        grantedAt: granted ? now : undefined,
        withdrawnAt: granted ? null : now,
      },
    });
  }

  async hasTranslationConsent(chatId: string, userId: string): Promise<boolean> {
    const consent = await this.prisma.dealConsent.findUnique({
      where: { chatId_userId: { chatId, userId } },
      select: { grantedAt: true, withdrawnAt: true },
    });
    return (
      consent?.grantedAt !== null &&
      consent?.grantedAt !== undefined &&
      (consent.withdrawnAt === null ||
        consent.grantedAt.getTime() > consent.withdrawnAt.getTime())
    );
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

export function createPrismaChatService() {
  const prisma = prismaClient;
  return createChatService(
    new PrismaChatRepository(prisma, createSharedTableAdaptersFromEnv(prisma)),
    undefined,
    createShopStatsService(new PrismaShopStatsRepository(prisma)),
    createNotificationService(new PrismaNotificationRepository(prisma)),
  );
}
