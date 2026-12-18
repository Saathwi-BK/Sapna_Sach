import {
  DealServiceError,
  type AuthenticatedUser,
} from "./dealService";
import {
  createTranslationProviderFromEnv,
  translateText,
  type AiResult,
  type TranslationProvider,
} from "./translationService";
import type { ShopStatsUpdater } from "./shopStatsService";
import type { NotificationSender } from "./notificationService";
import {
  detectRisk,
  type RiskAssessment,
  type RiskFlagInput,
  type StoredRiskFlag,
} from "./safetyService";
import { maskPersonalData } from "./privacyService";
export { maskPersonalData } from "./privacyService";

export interface ChatRecord {
  id: string;
  participantOneUserId: string;
  participantTwoUserId: string;
  offerId: string | null;
  needId: string | null;
  idempotencyKey?: string | null;
  createdAt: Date;
}

export interface MessageRecord {
  id: string;
  chatId: string;
  senderUserId: string;
  text: string;
  idempotencyKey: string | null;
  createdAt: Date;
}

export interface ChatRepository {
  findOfferContext(offerId: string): Promise<{
    buyerUserId: string;
    sellerUserId: string;
    status: "PENDING" | "ACCEPTED" | "REJECTED";
  } | null>;
  findNeedOwner?(
    needId: string,
  ): Promise<{ userId: string } | null | undefined>;
  createChat(input: Omit<ChatRecord, "id" | "createdAt">): Promise<ChatRecord>;
  findChatByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<ChatRecord | null>;
  findChat(chatId: string): Promise<ChatRecord | null>;
  isOfferAccepted(offerId: string): Promise<boolean>;
  findMessageById(chatId: string, messageId: string): Promise<MessageRecord | null>;
  findMessageByIdempotencyKey(
    chatId: string,
    senderUserId: string,
    key: string,
  ): Promise<MessageRecord | null>;
  createMessage(
    input: Omit<MessageRecord, "id" | "createdAt">,
  ): Promise<MessageRecord>;
  listMessages(
    chatId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ messages: MessageRecord[]; hasMore: boolean }>;
  setTranslationConsent(
    chatId: string,
    userId: string,
    granted: boolean,
  ): Promise<void>;
  hasTranslationConsent(chatId: string, userId: string): Promise<boolean>;
  createRiskFlag?(input: RiskFlagInput): Promise<void>;
  findRiskFlag?(
    targetType: "offer" | "message",
    targetId: string,
  ): Promise<StoredRiskFlag | null>;
}

export interface CreateChatInput {
  participantUserId: string;
  offerId?: string;
  needId?: string;
  idempotencyKey?: string;
}

export interface ChatPage {
  chat: ChatRecord;
  messages: Array<
    MessageRecord & {
      originalText: string;
      translatedText?: string;
      translationError?: string;
      risk?: RiskAssessment;
    }
  >;
  nextCursor: string | null;
}

export interface ChatService {
  createChat(actor: AuthenticatedUser, input: CreateChatInput): Promise<ChatRecord>;
  sendMessage(
    chatId: string,
    actor: AuthenticatedUser,
    text: string,
    idempotencyKey?: string,
  ): Promise<MessageRecord & { risk: RiskAssessment }>;
  getChat(
    chatId: string,
    actor: AuthenticatedUser,
    limit: number,
    cursor?: string,
    toLang?: string,
  ): Promise<ChatPage>;
  setTranslationConsent(
    chatId: string,
    actor: AuthenticatedUser,
    granted: boolean,
  ): Promise<void>;
  translate(
    actor: AuthenticatedUser,
    text: string,
    fromLang: string,
    toLang: string,
  ): Promise<AiResult<string>>;
}

function isParticipant(chat: ChatRecord, userId: string): boolean {
  return (
    chat.participantOneUserId === userId ||
    chat.participantTwoUserId === userId
  );
}

function requireParticipant(chat: ChatRecord, actor: AuthenticatedUser): void {
  if (!isParticipant(chat, actor.userId)) {
    throw new DealServiceError(
      403,
      "FORBIDDEN",
      "Only chat participants can access this chat",
    );
  }
}

export function createChatService(
  repository: ChatRepository,
  translationProvider: TranslationProvider = createTranslationProviderFromEnv(),
  statsUpdater?: ShopStatsUpdater,
  notifications?: NotificationSender,
  translationOptions: { dailyLimit?: number } = {},
): ChatService {
  const dailyLimit = translationOptions.dailyLimit ?? 50;
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1) {
    throw new Error("Translation daily limit must be a positive integer");
  }
  const translationCache = new Map<string, AiResult<string>>();
  const dailyUsage = new Map<string, { day: string; count: number }>();

  async function translateForUser(
    actor: AuthenticatedUser,
    text: string,
    fromLang: string,
    toLang: string,
  ): Promise<AiResult<string>> {
    const safeText = maskPersonalData(text);
    const cacheKey = `${actor.userId}\u0000${fromLang}\u0000${toLang}\u0000${safeText}`;
    const cached = translationCache.get(cacheKey);
    if (cached) return { ...cached };

    const day = new Date().toISOString().slice(0, 10);
    const usage = dailyUsage.get(actor.userId);
    if (usage?.day === day && usage.count >= dailyLimit) {
      return {
        ok: false,
        data: safeText,
        confidence: 0,
        error: "TRANSLATION_DAILY_LIMIT",
        language: toLang,
      };
    }
    dailyUsage.set(actor.userId, {
      day,
      count: usage?.day === day ? usage.count + 1 : 1,
    });
    if (dailyUsage.size > 10_000) {
      for (const [userId, entry] of dailyUsage) {
        if (entry.day !== day) dailyUsage.delete(userId);
      }
    }

    const result = await translateText(
      safeText,
      fromLang,
      toLang,
      translationProvider,
    );
    if (result.ok) {
      if (translationCache.size >= 1000) {
        const oldestKey = translationCache.keys().next().value;
        if (oldestKey !== undefined) translationCache.delete(oldestKey);
      }
      translationCache.set(cacheKey, result);
    }
    return result;
  }

  async function recalculateParticipants(chat: ChatRecord): Promise<void> {
    if (!statsUpdater) return;
    await Promise.all(
      [...new Set([chat.participantOneUserId, chat.participantTwoUserId])].map(
        (shopId) => statsUpdater.recalculateShopStats(shopId),
      ),
    );
  }

  return {
    async createChat(actor, input) {
      const idempotencyKey = input.idempotencyKey?.trim();
      if (
        idempotencyKey !== undefined &&
        (!idempotencyKey || idempotencyKey.length > 128)
      ) {
        throw new DealServiceError(
          400,
          "INVALID_IDEMPOTENCY_KEY",
          "Idempotency-Key must contain 1 to 128 characters",
        );
      }
      const participantUserId = input.participantUserId.trim();
      const hasOffer = typeof input.offerId === "string" && input.offerId.length > 0;
      const hasNeed = typeof input.needId === "string" && input.needId.length > 0;
      if (
        !participantUserId ||
        participantUserId === actor.userId ||
        hasOffer === hasNeed
      ) {
        throw new DealServiceError(
          400,
          "INVALID_CHAT",
          "Provide another participant and exactly one offerId or needId",
        );
      }

      const offerId =
        typeof input.offerId === "string" && input.offerId.length > 0
          ? input.offerId
          : null;
      const needId =
        typeof input.needId === "string" && input.needId.length > 0
          ? input.needId
          : null;
      if (idempotencyKey) {
        const existing = await repository.findChatByIdempotencyKey(
          actor.userId,
          idempotencyKey,
        );
        if (existing) {
          if (
            existing.participantTwoUserId !== participantUserId ||
            existing.offerId !== offerId ||
            existing.needId !== needId
          ) {
            throw new DealServiceError(
              409,
              "IDEMPOTENCY_KEY_REUSED",
              "Idempotency-Key was already used for a different chat",
            );
          }
          return existing;
        }
      }
      if (offerId) {
        const offer = await repository.findOfferContext(offerId);
        if (!offer) {
          throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
        }
        if (offer.status === "REJECTED") {
          throw new DealServiceError(
            409,
            "OFFER_REJECTED",
            "A chat cannot be started for a rejected offer",
          );
        }
        const isOfferParty =
          [offer.buyerUserId, offer.sellerUserId].includes(actor.userId) &&
          [offer.buyerUserId, offer.sellerUserId].includes(participantUserId);
        if (!isOfferParty) {
          throw new DealServiceError(
            403,
            "FORBIDDEN",
            "Offer chats are limited to the offer participants",
          );
        }
      }
      if (needId && repository.findNeedOwner) {
        const need = await repository.findNeedOwner(needId);
        if (need === null) {
          throw new DealServiceError(404, "NEED_NOT_FOUND", "Need not found");
        }
        if (
          need &&
          ![actor.userId, participantUserId].includes(need.userId)
        ) {
          throw new DealServiceError(
            403,
            "FORBIDDEN",
            "Need chats are limited to the need owner and their chosen participant",
          );
        }
      }

      return repository.createChat({
        participantOneUserId: actor.userId,
        participantTwoUserId: participantUserId,
        offerId,
        needId,
        idempotencyKey: idempotencyKey ?? null,
      });
    },

    async sendMessage(chatId, actor, text, idempotencyKey) {
      const chat = await repository.findChat(chatId);
      if (!chat) {
        throw new DealServiceError(404, "CHAT_NOT_FOUND", "Chat not found");
      }
      requireParticipant(chat, actor);

      const cleanText = text.trim();
      if (!cleanText || cleanText.length > 2000) {
        throw new DealServiceError(
          400,
          "INVALID_MESSAGE",
          "Message text must contain 1 to 2000 characters",
        );
      }
      const key = idempotencyKey?.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(
          400,
          "IDEMPOTENCY_KEY_REQUIRED",
          "Provide an Idempotency-Key header",
        );
      }

      const existing = await repository.findMessageByIdempotencyKey(
        chatId,
        actor.userId,
        key,
      );
      if (existing) {
        const storedFlag =
          (await repository.findRiskFlag?.("message", existing.id)) ?? null;
        const risk: RiskAssessment = storedFlag
          ? {
              ...storedFlag,
              warning:
                storedFlag.risk === "high"
                  ? "Pause and keep communication in the app. Do not send money or payment details before an accepted deal."
                  : "Take care: keep communication in the app and do not share payment or contact details before an accepted deal.",
            }
          : { risk: "low", reasons: [], warning: null };
        await recalculateParticipants(chat);
        if (notifications) {
          const recipientUserId =
            actor.userId === chat.participantOneUserId
              ? chat.participantTwoUserId
              : chat.participantOneUserId;
          await notifications.notify(recipientUserId, "NEW_MESSAGE", existing.id);
        }
        return { ...existing, risk };
      }

      const offerAccepted =
        chat.offerId !== null &&
        (await repository.isOfferAccepted(chat.offerId));
      const assessment = offerAccepted
        ? { risk: "low" as const, reasons: [], warning: null }
        : detectRisk(cleanText);
      const safeText = offerAccepted ? cleanText : maskPersonalData(cleanText);
      const message = await repository.createMessage({
        chatId,
        senderUserId: actor.userId,
        text: safeText,
        idempotencyKey: key,
      });
      if (assessment.risk !== "low") {
        await repository.createRiskFlag?.({
          targetType: "message",
          targetId: message.id,
          actorUserId: actor.userId,
          risk: assessment.risk,
          reasons: assessment.reasons,
        });
      }
      await recalculateParticipants(chat);
      if (notifications) {
        const recipientUserId =
          actor.userId === chat.participantOneUserId
            ? chat.participantTwoUserId
            : chat.participantOneUserId;
        await notifications.notify(recipientUserId, "NEW_MESSAGE", message.id);
      }
      return { ...message, risk: assessment };
    },

    async getChat(chatId, actor, limit, cursor, toLang) {
      const chat = await repository.findChat(chatId);
      if (!chat) {
        throw new DealServiceError(404, "CHAT_NOT_FOUND", "Chat not found");
      }
      requireParticipant(chat, actor);
      if (cursor && !(await repository.findMessageById(chatId, cursor))) {
        throw new DealServiceError(
          400,
          "INVALID_CURSOR",
          "Cursor must identify a message in this chat",
        );
      }

      const page = await repository.listMessages(chatId, limit, cursor);
      const canTranslate =
        toLang !== undefined &&
        (await repository.hasTranslationConsent(chatId, actor.userId));
      const messages = await Promise.all(
        page.messages.map(async (message) => {
          const storedFlag =
            (await repository.findRiskFlag?.("message", message.id)) ?? null;
          const risk: RiskAssessment = storedFlag
            ? {
                ...storedFlag,
                warning:
                  storedFlag.risk === "high"
                    ? "Pause and keep communication in the app. Do not send money or payment details before an accepted deal."
                    : "Take care: keep communication in the app and do not share payment or contact details before an accepted deal.",
              }
            : { risk: "low", reasons: [], warning: null };
          const output = { ...message, originalText: message.text, risk };
          if (!canTranslate || toLang === undefined) return output;
          const translation = await translateForUser(
            actor,
            message.text,
            "auto",
            toLang,
          );
          return {
            ...output,
            translatedText: maskPersonalData(translation.data),
            ...(translation.error ? { translationError: translation.error } : {}),
          };
        }),
      );
      return {
        chat,
        messages,
        nextCursor:
          page.hasMore && page.messages.length > 0
            ? page.messages[page.messages.length - 1].id
            : null,
      };
    },

    async setTranslationConsent(chatId, actor, granted) {
      const chat = await repository.findChat(chatId);
      if (!chat) {
        throw new DealServiceError(404, "CHAT_NOT_FOUND", "Chat not found");
      }
      requireParticipant(chat, actor);
      await repository.setTranslationConsent(chatId, actor.userId, granted);
    },

    async translate(actor, text, fromLang, toLang) {
      return translateForUser(actor, text, fromLang, toLang);
    },
  };
}
