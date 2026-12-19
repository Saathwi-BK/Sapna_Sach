import { DealServiceError, type AuthenticatedUser } from "./dealService";
import { maskPersonalData } from "./chatService";
import { followUpMessage } from "./analyticsService";
import { createWebPushSenderFromEnv } from "./webPushSender";

export type DealNotificationType =
  | "NEW_OFFER"
  | "OFFER_ACCEPTED"
  | "OFFER_REJECTED"
  | "NEW_MESSAGE"
  | "REVIEW_RECEIVED"
  | "DEAL_FOLLOW_UP";

export interface NotificationRecord {
  id: string;
  userId: string;
  type: DealNotificationType;
  message: string;
  relatedId: string | null;
  createdAt: Date;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  idempotencyKey: string;
  createdAt: Date;
}

export interface CreatePushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  idempotencyKey: string;
}

export interface NotificationRepository {
  createNotification(
    input: Omit<NotificationRecord, "id" | "createdAt">,
  ): Promise<NotificationRecord>;
  findNotificationById(id: string): Promise<NotificationRecord | null>;
  findNotificationByEvent(
    userId: string,
    type: DealNotificationType,
    relatedId: string,
  ): Promise<NotificationRecord | null>;
  listNotifications(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ notifications: NotificationRecord[]; hasMore: boolean }>;
  findPushSubscription(
    userId: string,
    endpoint: string,
  ): Promise<PushSubscriptionRecord | null>;
  findPushSubscriptionByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<PushSubscriptionRecord | null>;
  createPushSubscription(
    input: Omit<PushSubscriptionRecord, "id" | "createdAt">,
  ): Promise<PushSubscriptionRecord>;
  listPushSubscriptions(userId: string): Promise<PushSubscriptionRecord[]>;
  deletePushSubscription(id: string): Promise<void>;
}

export interface PushPayload {
  title: string;
  link: string;
}

export interface PushSender {
  send(
    subscription: PushSubscriptionRecord,
    payload: PushPayload,
  ): Promise<"sent" | "expired">;
}

export interface NotificationPage {
  notifications: NotificationRecord[];
  nextCursor: string | null;
}

export interface NotificationSender {
  notify(
    userId: string,
    type: DealNotificationType,
    relatedId?: string,
  ): Promise<NotificationRecord>;
}

export interface NotificationService extends NotificationSender {
  getNotifications(
    actor: AuthenticatedUser,
    limit: number,
    cursor?: string,
  ): Promise<NotificationPage>;
  subscribe(
    actor: AuthenticatedUser,
    input: CreatePushSubscriptionInput,
  ): Promise<PushSubscriptionRecord>;
}

const notificationMessages: Record<DealNotificationType, string> = {
  NEW_OFFER: "You received a new offer.",
  OFFER_ACCEPTED: "Your offer was accepted.",
  OFFER_REJECTED: "Your offer was rejected.",
  NEW_MESSAGE: "You received a new chat message.",
  REVIEW_RECEIVED: "You received a new review.",
  DEAL_FOLLOW_UP: followUpMessage({}, "en"),
};

export function createNotificationService(
  repository: NotificationRepository,
  pushSender: PushSender | undefined = createWebPushSenderFromEnv(),
): NotificationService {
  return {
    async notify(userId, type, relatedId) {
      if (!userId.trim()) {
        throw new DealServiceError(
          400,
          "INVALID_NOTIFICATION_RECIPIENT",
          "Notification recipient is required",
        );
      }
      if (relatedId) {
        const existing = await repository.findNotificationByEvent(
          userId,
          type,
          relatedId,
        );
        if (existing) return existing;
      }
      const notification = await repository.createNotification({
        userId,
        type,
        message: maskPersonalData(notificationMessages[type]),
        relatedId: relatedId ?? null,
      });
      if (pushSender) {
        const subscriptions = await repository.listPushSubscriptions(userId);
        const payload: PushPayload = {
          title: "Sapna Sach update",
          link: "/notifications",
        };
        await Promise.all(
          subscriptions.map(async (subscription) => {
            const result = await pushSender.send(subscription, payload);
            if (result === "expired") {
              await repository.deletePushSubscription(subscription.id);
            }
          }),
        );
      }
      return notification;
    },

    async getNotifications(actor, limit, cursor) {
      if (cursor) {
        const notification = await repository.findNotificationById(cursor);
        if (!notification || notification.userId !== actor.userId) {
          throw new DealServiceError(
            400,
            "INVALID_CURSOR",
            "Cursor must identify one of your notifications",
          );
        }
      }
      const page = await repository.listNotifications(actor.userId, limit, cursor);
      return {
        notifications: page.notifications,
        nextCursor:
          page.hasMore && page.notifications.length > 0
            ? page.notifications[page.notifications.length - 1].id
            : null,
      };
    },

    async subscribe(actor, input) {
      let endpoint: URL;
      try {
        endpoint = new URL(input.endpoint);
      } catch {
        throw new DealServiceError(
          400,
          "INVALID_SUBSCRIPTION",
          "A secure push endpoint and keys are required",
        );
      }
      if (
        endpoint.protocol !== "https:" ||
        !input.p256dh.trim() ||
        !input.auth.trim() ||
        input.p256dh.length > 512 ||
        input.auth.length > 512
      ) {
        throw new DealServiceError(
          400,
          "INVALID_SUBSCRIPTION",
          "A secure push endpoint and keys are required",
        );
      }
      const previous = await repository.findPushSubscriptionByIdempotencyKey(
        actor.userId,
        input.idempotencyKey,
      );
      if (previous) {
        if (previous.endpoint !== endpoint.toString()) {
          throw new DealServiceError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency-Key was already used for a different subscription",
          );
        }
        return previous;
      }
      const existing = await repository.findPushSubscription(
        actor.userId,
        endpoint.toString(),
      );
      if (existing) return existing;
      return repository.createPushSubscription({
        userId: actor.userId,
        endpoint: endpoint.toString(),
        p256dh: input.p256dh,
        auth: input.auth,
        idempotencyKey: input.idempotencyKey,
      });
    },
  };
}
