import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createNotificationService,
  type DealNotificationType,
  type NotificationRecord,
  type NotificationRepository,
  type PushSubscriptionRecord,
} from "../src/services/notificationService";

class InMemoryNotificationRepository implements NotificationRepository {
  readonly notifications: NotificationRecord[] = [];
  readonly subscriptions: PushSubscriptionRecord[] = [];
  private nextId = 1;

  async createNotification(
    input: Omit<NotificationRecord, "id" | "createdAt">,
  ) {
    const record = {
      ...input,
      id: `00000000-0008-4000-8000-${String(this.nextId++).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.notifications.push(record);
    return record;
  }

  async findNotificationById(id: string) {
    return this.notifications.find((notification) => notification.id === id) ?? null;
  }

  async findNotificationByEvent(
    userId: string,
    type: DealNotificationType,
    relatedId: string,
  ) {
    return this.notifications.find(
      (notification) =>
        notification.userId === userId &&
        notification.type === type &&
        notification.relatedId === relatedId,
    ) ?? null;
  }

  async listNotifications(userId: string, limit: number, cursor?: string) {
    const all = this.notifications.filter(
      (notification) => notification.userId === userId,
    );
    const start = cursor
      ? all.findIndex((notification) => notification.id === cursor) + 1
      : 0;
    const page = all.slice(start, start + limit + 1);
    return { notifications: page.slice(0, limit), hasMore: page.length > limit };
  }

  async findPushSubscription(userId: string, endpoint: string) {
    return this.subscriptions.find(
      (subscription) =>
        subscription.userId === userId && subscription.endpoint === endpoint,
    ) ?? null;
  }

  async findPushSubscriptionByIdempotencyKey(userId: string, key: string) {
    return this.subscriptions.find(
      (subscription) =>
        subscription.userId === userId &&
        subscription.idempotencyKey === key,
    ) ?? null;
  }

  async createPushSubscription(
    input: Omit<PushSubscriptionRecord, "id" | "createdAt">,
  ) {
    const subscription = {
      ...input,
      id: `00000000-0009-4000-8000-${String(this.subscriptions.length + 1).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.subscriptions.push(subscription);
    return subscription;
  }

  async listPushSubscriptions(userId: string) {
    return this.subscriptions.filter(
      (subscription) => subscription.userId === userId,
    );
  }

  async deletePushSubscription(id: string) {
    const index = this.subscriptions.findIndex(
      (subscription) => subscription.id === id,
    );
    if (index >= 0) this.subscriptions.splice(index, 1);
  }
}

describe("deal notifications", () => {
  it("creates privacy-safe events and returns only the user's paginated notifications", async () => {
    const repository = new InMemoryNotificationRepository();
    const service = createNotificationService(repository);
    const types: DealNotificationType[] = [
      "NEW_OFFER",
      "OFFER_ACCEPTED",
      "OFFER_REJECTED",
      "NEW_MESSAGE",
      "REVIEW_RECEIVED",
    ];
    for (const type of types) {
      await service.notify("buyer-1", type, "00000000-0000-4000-8000-000000000001");
    }
    await service.notify(
      "buyer-1",
      "NEW_OFFER",
      "00000000-0000-4000-8000-000000000001",
    );
    expect(repository.notifications).toHaveLength(5);

    const app = createApp(undefined, undefined, undefined, service);
    const page = await request(app)
      .get("/api/trade/deal/notifications?limit=2")
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(page.status).toBe(200);
    expect(page.body.notifications).toHaveLength(2);
    expect(page.body.nextCursor).toBeTruthy();
    expect(JSON.stringify(page.headers)).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
    for (const notification of page.body.notifications as NotificationRecord[]) {
      expect(notification.message).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
    }

    const nextPage = await request(app)
      .get(`/api/trade/deal/notifications?limit=2&cursor=${page.body.nextCursor}`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(nextPage.body.notifications).toHaveLength(2);

    const outsider = await request(app)
      .get("/api/trade/deal/notifications")
      .set("Authorization", "Bearer other-user:buyer");
    expect(outsider.body.notifications).toHaveLength(0);
  });

  it("stores push subscriptions without returning endpoint keys", async () => {
    const repository = new InMemoryNotificationRepository();
    const app = createApp(
      undefined,
      undefined,
      undefined,
      createNotificationService(repository),
    );
    const body = {
      endpoint: "https://push.example.test/subscription",
      keys: { p256dh: "public-key", auth: "auth-secret" },
    };
    const missingKey = await request(app)
      .post("/api/trade/deal/notifications/subscribe")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send(body);
    expect(missingKey.status).toBe(400);

    const response = await request(app)
      .post("/api/trade/deal/notifications/subscribe")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "subscription-1")
      .send(body);
    expect(response.status).toBe(201);
    expect(response.body.id).toBeTruthy();
    expect(JSON.stringify(response.body)).not.toContain("public-key");
    expect(JSON.stringify(response.body)).not.toContain("auth-secret");
    expect(repository.subscriptions).toHaveLength(1);

    const retry = await request(app)
      .post("/api/trade/deal/notifications/subscribe")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "subscription-1")
      .send(body);
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(response.body.id);
    expect(repository.subscriptions).toHaveLength(1);
  });

  it("rejects insecure or malformed push subscription data", async () => {
    const app = createApp(
      undefined,
      undefined,
      undefined,
      createNotificationService(new InMemoryNotificationRepository()),
    );
    const response = await request(app)
      .post("/api/trade/deal/notifications/subscribe")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "subscription-2")
      .send({
        endpoint: "http://push.example.test/subscription",
        keys: { p256dh: "public-key", auth: "auth-secret" },
      });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("INVALID_SUBSCRIPTION");
  });

  it("sends only a generic title and link, and removes expired subscriptions", async () => {
    const repository = new InMemoryNotificationRepository();
    const subscription = await repository.createPushSubscription({
      userId: "buyer-1",
      endpoint: "https://push.example.test/subscription",
      p256dh: "public-key",
      auth: "auth-secret",
      idempotencyKey: "push-1",
    });
    const sent: unknown[] = [];
    const service = createNotificationService(repository, {
      async send(_subscription, payload) {
        sent.push(payload);
        return "sent";
      },
    });

    await service.notify("buyer-1", "NEW_MESSAGE", "safe-event");
    expect(sent).toEqual([
      { title: "Sapna Sach update", link: "/notifications" },
    ]);
    expect(JSON.stringify(sent)).not.toMatch(/\+?\d[\d\s-]{8,}\d/);

    const expiredService = createNotificationService(repository, {
      async send() {
        return "expired";
      },
    });
    await expiredService.notify("buyer-1", "REVIEW_RECEIVED", "another-event");
    expect(repository.subscriptions).not.toContainEqual(subscription);
  });
});
