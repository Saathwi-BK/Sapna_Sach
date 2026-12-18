import {
  DealServiceError,
  hasUserRole,
  type AuthenticatedUser,
} from "./dealService";
import {
  type SalesAgentOutput,
  type SalesOrderDetails,
  type SellerFaqEntry,
} from "./salesAgentService";
import { maskPersonalData } from "./privacyService";
import {
  createSalesAgentLlmAdapterFromEnv,
  salesAgentAiReply,
  type SalesAgentLlmAdapter,
} from "./llmService";
import type { NotificationSender } from "./notificationService";

export interface SellerFaqRecord extends SellerFaqEntry {
  id: string;
  sellerUserId: string;
  shopId: string;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderDraftRecord extends SalesOrderDetails {
  id: string;
  chatId: string;
  sellerUserId: string;
  buyerUserId: string;
  idempotencyKey: string;
  handOver: boolean;
  handOverReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SalesRepository {
  createFaq(input: Omit<SellerFaqRecord, "id" | "createdAt" | "updatedAt">): Promise<SellerFaqRecord>;
  findFaqByIdempotencyKey(sellerUserId: string, key: string): Promise<SellerFaqRecord | null>;
  listFaqs(sellerUserId: string, limit: number, cursor?: string): Promise<{ items: SellerFaqRecord[]; hasMore: boolean }>;
  updateFaq(sellerUserId: string, id: string, input: Partial<Pick<SellerFaqRecord, "question" | "answer" | "language">>): Promise<SellerFaqRecord | null>;
  deleteFaq(sellerUserId: string, id: string): Promise<boolean>;
  findChat(chatId: string): Promise<{ participantOneUserId: string; participantTwoUserId: string } | null>;
  listSellerFaqs(sellerUserId: string, language: string): Promise<SellerFaqRecord[]>;
  findOrderDraft(chatId: string): Promise<OrderDraftRecord | null>;
  saveOrderDraft(input: Omit<OrderDraftRecord, "id" | "createdAt" | "updatedAt">): Promise<OrderDraftRecord>;
}

export interface SalesService {
  createFaq(actor: AuthenticatedUser, input: {
    shopId: string;
    question: string;
    answer: string;
    language: string;
    idempotencyKey: string;
  }): Promise<SellerFaqRecord>;
  listFaqs(actor: AuthenticatedUser, limit: number, cursor?: string): Promise<{ items: SellerFaqRecord[]; nextCursor: string | null }>;
  updateFaq(actor: AuthenticatedUser, id: string, input: Partial<Pick<SellerFaqRecord, "question" | "answer" | "language">>): Promise<SellerFaqRecord>;
  deleteFaq(actor: AuthenticatedUser, id: string): Promise<void>;
  reply(
    actor: AuthenticatedUser,
    chatId: string,
    input: { message: string; language: string; idempotencyKey: string },
  ): Promise<SalesAgentOutput>;
}

function requireSeller(actor: AuthenticatedUser): void {
  if (!hasUserRole(actor, "seller")) {
    throw new DealServiceError(403, "FORBIDDEN", "Only sellers can manage shop FAQs");
  }
}

export function createSalesService(
  repository: SalesRepository,
  notifications?: NotificationSender,
  llmAdapter: SalesAgentLlmAdapter | undefined = createSalesAgentLlmAdapterFromEnv(),
): SalesService {
  const aiCache = new Map<string, SalesAgentOutput>();
  const dailyUsage = new Map<string, { day: string; count: number }>();
  async function requireParticipant(actor: AuthenticatedUser, chatId: string) {
    const chat = await repository.findChat(chatId);
    if (!chat) throw new DealServiceError(404, "CHAT_NOT_FOUND", "Chat not found");
    if (
      actor.userId !== chat.participantOneUserId &&
      actor.userId !== chat.participantTwoUserId
    ) {
      throw new DealServiceError(403, "FORBIDDEN", "Only chat participants can use the sales agent");
    }
    if (actor.role === "admin") {
      throw new DealServiceError(403, "FORBIDDEN", "Only chat participants can use the sales agent");
    }
    const buyerUserId = actor.role === "seller" || actor.role === "both" ? (
      chat.participantOneUserId === actor.userId
        ? chat.participantTwoUserId
        : chat.participantOneUserId
    ) : actor.userId;
    const sellerUserId = actor.role === "buyer" ? (
      chat.participantOneUserId === actor.userId
        ? chat.participantTwoUserId
        : chat.participantOneUserId
    ) : actor.userId;
    return { buyerUserId, sellerUserId };
  }

  return {
    async createFaq(actor, input) {
      requireSeller(actor);
      const key = input.idempotencyKey.trim();
      const question = input.question.trim();
      const answer = input.answer.trim();
      const language = input.language.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      if (!input.shopId.trim() || !question || question.length > 500 || !answer || answer.length > 2000 || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(language)) {
        throw new DealServiceError(400, "INVALID_FAQ", "FAQ fields are invalid");
      }
      const existing = await repository.findFaqByIdempotencyKey(actor.userId, key);
      if (existing) {
        if (
          existing.shopId !== input.shopId ||
          existing.question !== question ||
          existing.answer !== answer ||
          existing.language !== language
        ) {
          throw new DealServiceError(409, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key was already used for a different FAQ");
        }
        return existing;
      }
      return repository.createFaq({
        sellerUserId: actor.userId,
        shopId: input.shopId.trim(),
        idempotencyKey: key,
        question,
        answer,
        language,
      });
    },

    async listFaqs(actor, limit, cursor) {
      requireSeller(actor);
      const result = await repository.listFaqs(actor.userId, limit, cursor);
      return {
        items: result.items,
        nextCursor:
          result.hasMore && result.items.length > 0
            ? result.items[result.items.length - 1].id
            : null,
      };
    },

    async updateFaq(actor, id, input) {
      requireSeller(actor);
      const update = {
        ...(input.question === undefined ? {} : { question: input.question.trim() }),
        ...(input.answer === undefined ? {} : { answer: input.answer.trim() }),
        ...(input.language === undefined ? {} : { language: input.language.trim() }),
      };
      if (
        Object.keys(update).length === 0 ||
        update.question === "" ||
        (update.question !== undefined && update.question.length > 500) ||
        update.answer === "" ||
        (update.answer !== undefined && update.answer.length > 2000) ||
        (update.language !== undefined && !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(update.language))
      ) {
        throw new DealServiceError(400, "INVALID_FAQ", "FAQ fields are invalid");
      }
      const faq = await repository.updateFaq(actor.userId, id, update);
      if (!faq) throw new DealServiceError(404, "FAQ_NOT_FOUND", "FAQ not found");
      return faq;
    },

    async deleteFaq(actor, id) {
      requireSeller(actor);
      if (!(await repository.deleteFaq(actor.userId, id))) {
        throw new DealServiceError(404, "FAQ_NOT_FOUND", "FAQ not found");
      }
    },

    async reply(actor, chatId, input) {
      const key = input.idempotencyKey.trim();
      const message = input.message.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      if (!message || message.length > 2000 || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(input.language)) {
        throw new DealServiceError(400, "INVALID_SALES_AGENT_REQUEST", "Message or language is invalid");
      }
      const { buyerUserId, sellerUserId } = await requireParticipant(actor, chatId);
      const [sellerFaq, existingDraft] = await Promise.all([
        repository.listSellerFaqs(sellerUserId, input.language),
        repository.findOrderDraft(chatId),
      ]);
      const safeInput = {
        message,
        sellerFaq,
        orderSoFar: existingDraft ?? {},
        language: input.language,
      };
      const cacheKey = `${actor.userId}\u0000${JSON.stringify({
        ...safeInput,
        message: maskPersonalData(message),
        sellerFaq: sellerFaq.map((entry) => ({
          ...entry,
          question: maskPersonalData(entry.question),
          answer: maskPersonalData(entry.answer),
        })),
        orderSoFar: Object.fromEntries(
          Object.entries(safeInput.orderSoFar).map(([key, value]) => [
            key,
            typeof value === "string" ? maskPersonalData(value) : value,
          ]),
        ),
      })}`;
      const cached = aiCache.get(cacheKey);
      let result: SalesAgentOutput;
      if (cached) {
        result = cached;
      } else {
        const day = new Date().toISOString().slice(0, 10);
        const usage = dailyUsage.get(actor.userId);
        const withinDailyLimit = usage?.day !== day || usage.count < 50;
        if (withinDailyLimit) {
          dailyUsage.set(actor.userId, {
            day,
            count: usage?.day === day ? usage.count + 1 : 1,
          });
        }
        const aiResult = await salesAgentAiReply(
          safeInput,
          withinDailyLimit ? llmAdapter : undefined,
        );
        result = aiResult.data;
        if (withinDailyLimit) {
          if (aiCache.size >= 1000) {
            const oldestKey = aiCache.keys().next().value;
            if (oldestKey !== undefined) aiCache.delete(oldestKey);
          }
          aiCache.set(cacheKey, result);
        }
      }
      if (Object.values(result.orderDetails).some((value) => value !== null) || result.handOver) {
        await repository.saveOrderDraft({
          chatId,
          sellerUserId,
          buyerUserId,
          idempotencyKey: key,
          ...result.orderDetails,
          handOver: result.handOver,
          handOverReason: result.handOver ? result.reason : null,
        });
      }
      if (result.handOver && notifications) {
        await notifications.notify(sellerUserId, "NEW_MESSAGE", chatId);
      }
      return result;
    },
  };
}
