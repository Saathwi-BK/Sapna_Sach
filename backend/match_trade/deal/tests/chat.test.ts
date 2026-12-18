import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createChatService,
  maskPersonalData,
  type ChatRecord,
  type ChatRepository,
  type MessageRecord,
} from "../src/services/chatService";
import {
  createDealService,
  type DealRepository,
  type DealRecord,
  type OfferRecord,
} from "../src/services/dealService";
import type {
  RiskFlagInput,
  StoredRiskFlag,
} from "../src/services/safetyService";

class InMemoryRepository implements DealRepository, ChatRepository {
  readonly offers = new Map<string, OfferRecord>();
  readonly deals = new Map<string, DealRecord>();
  readonly chats = new Map<string, ChatRecord>();
  readonly messages = new Map<string, MessageRecord>();
  readonly phoneShareLogs: Array<{
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }> = [];
  readonly acceptedOfferIds = new Set<string>();
  readonly riskFlags = new Map<string, StoredRiskFlag>();
  private nextChatId = 1;
  private nextMessageId = 1;

  async createOffer(input: Omit<OfferRecord, "id" | "status" | "createdAt">) {
    const offer: OfferRecord = {
      ...input,
      id: "00000000-0000-4000-8000-000000000001",
      status: "PENDING",
      createdAt: new Date(),
    };
    this.offers.set(offer.id, offer);
    return offer;
  }

  async findOffer(offerId: string) {
    return this.offers.get(offerId) ?? null;
  }

  async findOfferByIdempotencyKey(buyerUserId: string, key: string) {
    return [...this.offers.values()].find(
      (offer) =>
        offer.buyerUserId === buyerUserId &&
        offer.idempotencyKey === key,
    ) ?? null;
  }

  async acceptPendingOffer(offerId: string) {
    const offer = this.offers.get(offerId);
    if (!offer || offer.status !== "PENDING") return null;
    offer.status = "ACCEPTED";
    this.acceptedOfferIds.add(offerId);
    const deal: DealRecord = {
      id: "00000000-0001-4000-8000-000000000001",
      offerId,
      buyerUserId: offer.buyerUserId,
      sellerUserId: offer.sellerUserId,
      acceptedAt: new Date(),
    };
    this.deals.set(offerId, deal);
    return deal;
  }

  async rejectPendingOffer(offerId: string) {
    const offer = this.offers.get(offerId);
    if (!offer || offer.status !== "PENDING") return null;
    offer.status = "REJECTED";
    return offer;
  }

  async findDealByOfferId(offerId: string) {
    return this.deals.get(offerId) ?? null;
  }

  async createPhoneShareLog(entry: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }) {
    this.phoneShareLogs.push(entry);
  }

  async findOfferContext(offerId: string) {
    const offer = this.offers.get(offerId);
    return offer
      ? {
          buyerUserId: offer.buyerUserId,
          sellerUserId: offer.sellerUserId,
          status: offer.status,
        }
      : null;
  }

  async createChat(input: Omit<ChatRecord, "id" | "createdAt">) {
    const chat: ChatRecord = {
      ...input,
      id: `00000000-0002-4000-8000-${String(this.nextChatId++).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.chats.set(chat.id, chat);
    return chat;
  }

  async findChat(chatId: string) {
    return this.chats.get(chatId) ?? null;
  }

  async findChatByIdempotencyKey(userId: string, key: string) {
    return [...this.chats.values()].find(
      (chat) =>
        chat.participantOneUserId === userId &&
        chat.idempotencyKey === key,
    ) ?? null;
  }

  async isOfferAccepted(offerId: string) {
    return this.acceptedOfferIds.has(offerId);
  }

  async findMessageById(chatId: string, messageId: string) {
    const message = this.messages.get(messageId);
    return message?.chatId === chatId ? message : null;
  }

  async findMessageByIdempotencyKey(
    chatId: string,
    senderUserId: string,
    key: string,
  ) {
    return (
      [...this.messages.values()].find(
        (message) =>
          message.chatId === chatId &&
          message.senderUserId === senderUserId &&
          message.idempotencyKey === key,
      ) ?? null
    );
  }

  async createMessage(input: Omit<MessageRecord, "id" | "createdAt">) {
    const message: MessageRecord = {
      ...input,
      id: `00000000-0003-4000-8000-${String(this.nextMessageId++).padStart(12, "0")}`,
      createdAt: new Date(Date.now() + this.nextMessageId),
    };
    this.messages.set(message.id, message);
    return message;
  }

  async listMessages(
    chatId: string,
    limit: number,
    cursor?: string,
  ) {
    const messages = [...this.messages.values()]
      .filter((message) => message.chatId === chatId)
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
    const cursorIndex = cursor
      ? messages.findIndex((message) => message.id === cursor)
      : -1;
    if (cursor && cursorIndex === -1) {
      throw new Error("Cursor message not found");
    }
    const start = cursorIndex + 1;
    const page = messages.slice(start, start + limit + 1);
    return {
      messages: page.slice(0, limit),
      hasMore: page.length > limit,
    };
  }

  async createRiskFlag(input: RiskFlagInput) {
    this.riskFlags.set(`${input.targetType}:${input.targetId}`, {
      risk: input.risk,
      reasons: input.reasons,
    });
  }

  async findRiskFlag(targetType: "offer" | "message", targetId: string) {
    return this.riskFlags.get(`${targetType}:${targetId}`) ?? null;
  }
}

describe("chat privacy and access", () => {
  let repository: InMemoryRepository;
  let app: ReturnType<typeof createApp>;
  let chatId: string;
  let statsUpdates: string[];
  let notificationUpdates: Array<{ userId: string; type: string }>;

  beforeEach(async () => {
    repository = new InMemoryRepository();
    statsUpdates = [];
    notificationUpdates = [];
    const offer = await repository.createOffer({
      buyerUserId: "buyer-1",
      sellerUserId: "seller-1",
      productName: "Handmade baskets",
      price: "250.00",
      currency: "INR",
    });
    app = createApp(
      createDealService(repository, () => "+919876543210"),
      createChatService(repository, undefined, {
        async recalculateShopStats(shopId) {
          statsUpdates.push(shopId);
          return {
            shopId,
            responseTimeAvg: null,
            ratingAvg: 0,
            reviewCount: 0,
            dealsDone: 0,
            offersReceived: 0,
            lastActive: null,
          };
        },
      }, {
        async notify(userId, type, relatedId) {
          notificationUpdates.push({ userId, type });
          return {
            id: "00000000-000a-4000-8000-000000000001",
            userId,
            type,
            message: "You received a new chat message.",
            relatedId: relatedId ?? null,
            createdAt: new Date(),
          };
        },
      }),
    );
    const created = await request(app)
      .post("/api/trade/deal/chats")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "chat-setup")
      .send({ participantUserId: "seller-1", offerId: offer.id });
    expect(created.status).toBe(201);
    chatId = created.body.id as string;
  });

  it.each([
    ["9876543210", "[phone hidden]"],
    ["+919876543210", "[phone hidden]"],
    ["+91 98765 43210", "[phone hidden]"],
    ["98765-43210", "[phone hidden]"],
    ["9-8-7-6-5-4-3-2-1-0", "[phone hidden]"],
  ])("masks Indian phone format %s", (phone, replacement) => {
    expect(maskPersonalData(`Call me at ${phone}`)).toBe(
      `Call me at ${replacement}`,
    );
  });

  it("stores SQL and script-like message text as plain JSON text", async () => {
    const maliciousText = `x'); DROP TABLE deal_messages; -- <script>alert("x")</script>`;
    const response = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "message-untrusted-text")
      .send({ text: maliciousText });

    expect(response.status).toBe(201);
    expect(response.body.text).toBe(maliciousText);
    const read = await request(app)
      .get(`/api/trade/deal/chats/${chatId}`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(read.status).toBe(200);
    expect(read.body.messages[0].text).toBe(maliciousText);
  });

  it("masks email and a labeled address before persisting a pending-offer message", async () => {
    const text =
      "write to seller@example.in or address: 12 MG Road, Bengaluru 560001";
    const response = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "message-1")
      .send({ text });

    expect(response.status).toBe(201);
    expect(response.body.text).not.toContain("seller@example.in");
    expect(response.body.text).not.toContain("12 MG Road");
    expect(repository.messages.values().next().value?.text).toBe(response.body.text);
  });

  it("requires and honors idempotency keys for chat creation and message creation", async () => {
    const missingChatKey = await request(app)
      .post("/api/trade/deal/chats")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ participantUserId: "seller-1", needId: "00000000-0004-4000-8000-000000000001" });
    expect(missingChatKey.status).toBe(400);

    const retryChat = await request(app)
      .post("/api/trade/deal/chats")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "chat-setup")
      .send({ participantUserId: "seller-1", offerId: "00000000-0000-4000-8000-000000000001" });
    expect(retryChat.status).toBe(201);
    expect(retryChat.body.id).toBe(chatId);
    expect(repository.chats.size).toBe(1);

    const missingMessageKey = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ text: "Hello" });
    expect(missingMessageKey.status).toBe(400);
    expect(missingMessageKey.body.error).toBe("IDEMPOTENCY_KEY_REQUIRED");
  });

  it("limits chat access to participants and paginates messages", async () => {
    const first = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "page-first")
      .send({ text: "First" });
    await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "page-second")
      .send({ text: "Second" });

    const page = await request(app)
      .get(`/api/trade/deal/chats/${chatId}?limit=1`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(page.status).toBe(200);
    expect(page.body.messages).toHaveLength(1);
    expect(page.body.messages[0].id).toBe(first.body.id);
    expect(page.body.nextCursor).toBe(first.body.id);

    const outsider = await request(app)
      .get(`/api/trade/deal/chats/${chatId}`)
      .set("Authorization", "Bearer outsider:buyer");
    expect(outsider.status).toBe(403);
  });

  it("does not create a duplicate message when an idempotency key is retried", async () => {
    const send = () =>
      request(app)
        .post(`/api/trade/deal/chats/${chatId}/messages`)
        .set("Authorization", "Bearer buyer-1:buyer")
        .set("Idempotency-Key", "retry-1")
        .send({ text: "Hello" });

    const first = await send();
    const retry = await send();
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(first.body.id);
    expect(repository.messages.size).toBe(1);
  });

  it("recalculates both participants' shop statistics after a message", async () => {
    const response = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "stats-message")
      .send({ text: "Hello" });

    expect(response.status).toBe(201);
    expect(statsUpdates.sort()).toEqual(["buyer-1", "seller-1"]);
    expect(notificationUpdates).toEqual([
      { userId: "seller-1", type: "NEW_MESSAGE" },
    ]);
  });

  it("persists risk flags and returns safety warnings to both chat participants", async () => {
    const sent = await request(app)
      .post(`/api/trade/deal/chats/${chatId}/messages`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "risk-message")
      .send({ text: "Pehle paise bhejo, phir order confirm" });

    expect(sent.status).toBe(201);
    expect(sent.body.risk).toBe("medium");
    expect(sent.body.warning).toContain("keep communication in the app");
    expect(repository.riskFlags.get(`message:${sent.body.id}`)?.reasons).toContain(
      "advance_payment",
    );

    const received = await request(app)
      .get(`/api/trade/deal/chats/${chatId}`)
      .set("Authorization", "Bearer seller-1:seller");
    expect(received.body.messages[0].warning).toContain(
      "keep communication in the app",
    );
  });
});
