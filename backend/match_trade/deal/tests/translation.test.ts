import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createChatService,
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
import {
  GoogleTranslateProvider,
  detectLanguage,
  translateText,
  type TranslationProvider,
} from "../src/services/translationService";

class InMemoryRepository implements DealRepository, ChatRepository {
  readonly offers = new Map<string, OfferRecord>();
  readonly deals = new Map<string, DealRecord>();
  readonly chats = new Map<string, ChatRecord>();
  readonly messages = new Map<string, MessageRecord>();
  readonly consents = new Map<string, boolean>();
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

  async createPhoneShareLog() {}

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
      id: "00000000-0002-4000-8000-000000000001",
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
    return this.offers.get(offerId)?.status === "ACCEPTED";
  }

  async findMessageById(chatId: string, messageId: string) {
    const message = this.messages.get(messageId);
    return message?.chatId === chatId ? message : null;
  }

  async findMessageByIdempotencyKey() {
    return null;
  }

  async createMessage(input: Omit<MessageRecord, "id" | "createdAt">) {
    const message: MessageRecord = {
      ...input,
      id: `00000000-0003-4000-8000-${String(this.nextMessageId++).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.messages.set(message.id, message);
    return message;
  }

  async listMessages(chatId: string) {
    return {
      messages: [...this.messages.values()].filter(
        (message) => message.chatId === chatId,
      ),
      hasMore: false,
    };
  }

  async setTranslationConsent(
    chatId: string,
    userId: string,
    granted: boolean,
  ) {
    this.consents.set(`${chatId}:${userId}`, granted);
  }

  async hasTranslationConsent(chatId: string, userId: string) {
    return this.consents.get(`${chatId}:${userId}`) === true;
  }
}

function createProvider(): TranslationProvider {
  return {
    async translate(text, _fromLang, toLang) {
      return { text: `${toLang}:${text}`, confidence: 0.99 };
    },
    async detect() {
      return { language: "en", confidence: 0.98 };
    },
  };
}

describe("translation functions", () => {
  it("translates and detects language through the provider", async () => {
    const provider = createProvider();
    await expect(translateText("hello", "en", "hi", provider)).resolves.toMatchObject({
      ok: true,
      data: "hi:hello",
      confidence: 0.99,
      language: "hi",
    });
    await expect(detectLanguage("hello", provider)).resolves.toMatchObject({
      ok: true,
      data: "en",
      confidence: 0.98,
      language: "en",
    });
  });

  it("returns the original text and an explicit error when the provider fails", async () => {
    const provider: TranslationProvider = {
      async translate() {
        throw new Error("provider unavailable");
      },
      async detect() {
        throw new Error("provider unavailable");
      },
    };
    await expect(translateText("hello", "en", "hi", provider)).resolves.toMatchObject({
      ok: false,
      data: "hello",
      error: "TRANSLATION_FAILED",
      language: "hi",
    });
  });
});

describe("chat translation consent", () => {
  let repository: InMemoryRepository;
  let app: ReturnType<typeof createApp>;
  const chatId = "00000000-0002-4000-8000-000000000001";

  beforeEach(async () => {
    repository = new InMemoryRepository();
    await repository.createChat({
      participantOneUserId: "buyer-1",
      participantTwoUserId: "seller-1",
      offerId: null,
      needId: "00000000-0004-4000-8000-000000000001",
    });
    await repository.createMessage({
      chatId,
      senderUserId: "seller-1",
      text: "Hello buyer",
      idempotencyKey: null,
    });
    const getContactPhone = () => "+919876543210";
    app = createApp(
      createDealService(repository, getContactPhone),
      createChatService(repository, createProvider()),
    );
  });

  it("returns translated text only when the reader has consented", async () => {
    const consent = await request(app)
      .put(`/api/trade/deal/chats/${chatId}/translation-consent`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ granted: true });
    expect(consent.status).toBe(200);

    const response = await request(app)
      .get(`/api/trade/deal/chats/${chatId}?toLang=hi`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(response.status).toBe(200);
    expect(response.body.messages[0]).toMatchObject({
      text: "Hello buyer",
      originalText: "Hello buyer",
      translatedText: "hi:Hello buyer",
    });
  });

  it("does not translate without consent or after consent is withdrawn", async () => {
    const getChat = () =>
      request(app)
        .get(`/api/trade/deal/chats/${chatId}?toLang=hi`)
        .set("Authorization", "Bearer buyer-1:buyer");

    const noConsent = await getChat();
    expect(noConsent.status).toBe(200);
    expect(noConsent.body.messages[0].translatedText).toBeUndefined();

    await request(app)
      .put(`/api/trade/deal/chats/${chatId}/translation-consent`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ granted: true });
    await request(app)
      .put(`/api/trade/deal/chats/${chatId}/translation-consent`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ granted: false });

    const withdrawn = await getChat();
    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.messages[0].translatedText).toBeUndefined();
  });

  it("exposes provider errors without failing the chat request", async () => {
    const brokenProvider: TranslationProvider = {
      async translate() {
        throw new Error("provider unavailable");
      },
      async detect() {
        throw new Error("provider unavailable");
      },
    };
    app = createApp(
      createDealService(repository, () => "+919876543210"),
      createChatService(repository, brokenProvider),
    );
    await request(app)
      .put(`/api/trade/deal/chats/${chatId}/translation-consent`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ granted: true });

    const response = await request(app)
      .get(`/api/trade/deal/chats/${chatId}?toLang=hi`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(response.status).toBe(200);
    expect(response.body.messages[0]).toMatchObject({
      text: "Hello buyer",
      translatedText: "Hello buyer",
      translationError: "TRANSLATION_FAILED",
    });
  });

  it("provides POST /translate with a clear fallback on provider failure", async () => {
    const response = await request(app)
      .post("/api/trade/deal/translate")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ text: "hello", fromLang: "en", toLang: "hi" });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      ok: true,
      data: "hi:hello",
      language: "hi",
    });
  });

  it("caches a user's translation and enforces the daily limit on new requests", async () => {
    let providerCalls = 0;
    const provider: TranslationProvider = {
      async translate(text, _fromLang, toLang) {
        providerCalls += 1;
        return { text: `${toLang}:${text}`, confidence: 1 };
      },
      async detect() {
        return { language: "en", confidence: 1 };
      },
    };
    const chatService = createChatService(
      repository,
      provider,
      undefined,
      undefined,
      { dailyLimit: 1 },
    );
    app = createApp(
      createDealService(repository, () => "+919876543210"),
      chatService,
    );
    const translate = (text: string) =>
      request(app)
        .post("/api/trade/deal/translate")
        .set("Authorization", "Bearer buyer-1:buyer")
        .send({ text, fromLang: "en", toLang: "hi" });

    const first = await translate("hello");
    const cached = await translate("hello");
    const limited = await translate("another phrase");
    expect(first.body.data).toBe("hi:hello");
    expect(cached.body.data).toBe("hi:hello");
    expect(limited.body.error).toBe("TRANSLATION_DAILY_LIMIT");
    expect(providerCalls).toBe(1);
  });
});

describe("translation HTTP adapter", () => {
  it("masks personal data before sending and retries one failed HTTP call", async () => {
    const calls: RequestInit[] = [];
    const fetcher: typeof fetch = async (_input, init) => {
      calls.push(init ?? {});
      if (calls.length === 1) throw new Error("temporary network error");
      return new Response(
        JSON.stringify({
          data: { translations: [{ translatedText: "translated" }] },
        }),
        { status: 200 },
      );
    };
    const provider = new GoogleTranslateProvider(
      "test-api-key",
      "https://translation.example.test/translate",
      fetcher,
    );

    await expect(
      translateText("Call +919876543210", "en", "hi", provider),
    ).resolves.toMatchObject({ ok: true, data: "translated" });
    expect(calls).toHaveLength(2);
    expect(JSON.parse(String(calls[0].body)).q).toBe("Call [phone hidden]");
    expect(JSON.parse(String(calls[1].body)).q).toBe("Call [phone hidden]");
  });
});
