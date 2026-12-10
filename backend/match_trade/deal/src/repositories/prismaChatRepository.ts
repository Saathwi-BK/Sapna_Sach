import { Prisma, PrismaClient } from "@prisma/client";
import {
  createChatService,
  type ChatRecord,
  type ChatRepository,
  type MessageRecord,
} from "../services/chatService";

export class PrismaChatRepository implements ChatRepository {
  constructor(private readonly prisma: PrismaClient) {}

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

  async createChat(
    input: Omit<ChatRecord, "id" | "createdAt">,
  ): Promise<ChatRecord> {
    return this.prisma.dealChat.create({ data: input });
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
}

export function createPrismaChatService() {
  return createChatService(
    new PrismaChatRepository(new PrismaClient()),
  );
}
