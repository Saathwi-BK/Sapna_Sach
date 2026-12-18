import { PrismaClient } from "@prisma/client";
import { prismaClient } from "./prismaClient";
import {
  createDisputeService,
  type DisputeMessageRecord,
  type DisputeRecord,
  type DisputeRepository,
  type DisputeStatus,
} from "../services/disputeService";

export class PrismaDisputeRepository implements DisputeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findDealParticipants(dealId: string) {
    return this.prisma.deal.findUnique({
      where: { id: dealId },
      select: { buyerUserId: true, sellerUserId: true },
    });
  }

  async createDispute(
    input: Omit<DisputeRecord, "id" | "status" | "createdAt" | "updatedAt">,
  ): Promise<DisputeRecord> {
    return this.prisma.dealDispute.create({ data: input });
  }

  async findDisputeByIdempotencyKey(userId: string, key: string) {
    return this.prisma.dealDispute.findUnique({
      where: { openedByUserId_idempotencyKey: { openedByUserId: userId, idempotencyKey: key } },
    });
  }

  async findDispute(id: string) {
    return this.prisma.dealDispute.findUnique({ where: { id } });
  }

  async listMessages(disputeId: string, limit: number, cursor?: string) {
    const items = await this.prisma.dealDisputeMessage.findMany({
      where: { disputeId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async findMessageByIdempotencyKey(disputeId: string, userId: string, key: string) {
    return this.prisma.dealDisputeMessage.findUnique({
      where: { disputeId_senderUserId_idempotencyKey: { disputeId, senderUserId: userId, idempotencyKey: key } },
    });
  }

  async createMessage(
    input: Omit<DisputeMessageRecord, "id" | "createdAt">,
  ): Promise<DisputeMessageRecord> {
    return this.prisma.dealDisputeMessage.create({ data: input });
  }

  async updateStatus(id: string, status: DisputeStatus) {
    const updated = await this.prisma.dealDispute.updateMany({
      where: { id },
      data: { status },
    });
    return updated.count === 1
      ? this.prisma.dealDispute.findUnique({ where: { id } })
      : null;
  }
}

export function createPrismaDisputeService() {
  return createDisputeService(new PrismaDisputeRepository(prismaClient));
}
