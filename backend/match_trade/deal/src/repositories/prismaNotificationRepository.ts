import { PrismaClient } from "@prisma/client";
import { prismaClient } from "./prismaClient";
import {
  createNotificationService,
  type NotificationRecord,
  type NotificationRepository,
  type PushSubscriptionRecord,
} from "../services/notificationService";

export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createNotification(
    input: Omit<NotificationRecord, "id" | "createdAt">,
  ): Promise<NotificationRecord> {
    return this.prisma.dealNotification.create({
      data: {
        ...input,
        type: input.type,
      },
    });
  }

  async findNotificationById(id: string): Promise<NotificationRecord | null> {
    return this.prisma.dealNotification.findUnique({ where: { id } });
  }

  async findNotificationByEvent(
    userId: string,
    type: NotificationRecord["type"],
    relatedId: string,
  ): Promise<NotificationRecord | null> {
    return this.prisma.dealNotification.findUnique({
      where: { userId_type_relatedId: { userId, type, relatedId } },
    });
  }

  async listNotifications(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ notifications: NotificationRecord[]; hasMore: boolean }> {
    const notifications = await this.prisma.dealNotification.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return {
      notifications: notifications.slice(0, limit),
      hasMore: notifications.length > limit,
    };
  }

  async findPushSubscription(
    userId: string,
    endpoint: string,
  ): Promise<PushSubscriptionRecord | null> {
    return this.prisma.dealPushSubscription.findFirst({
      where: { userId, endpoint },
    });
  }

  async findPushSubscriptionByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<PushSubscriptionRecord | null> {
    return this.prisma.dealPushSubscription.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
    });
  }

  async createPushSubscription(
    input: Omit<PushSubscriptionRecord, "id" | "createdAt">,
  ): Promise<PushSubscriptionRecord> {
    return this.prisma.dealPushSubscription.create({ data: input });
  }

  async listPushSubscriptions(userId: string): Promise<PushSubscriptionRecord[]> {
    return this.prisma.dealPushSubscription.findMany({ where: { userId } });
  }

  async deletePushSubscription(id: string): Promise<void> {
    await this.prisma.dealPushSubscription.deleteMany({ where: { id } });
  }
}

export function createPrismaNotificationService() {
  return createNotificationService(
    new PrismaNotificationRepository(prismaClient),
  );
}
