import { Router, type Request, type RequestHandler, type Response } from "express";
import { authenticate } from "../middleware/auth";
import {
  DealServiceError,
  type AuthenticatedUser,
} from "../services/dealService";
import type { ChatService, CreateChatInput } from "../services/chatService";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

function getAuthenticatedUser(request: Request): AuthenticatedUser {
  if (!request.authUser) {
    throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
  }
  return request.authUser;
}

function parseCreateChatInput(body: unknown): CreateChatInput | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  const input = body as Record<string, unknown>;
  if (
    typeof input.participantUserId !== "string" ||
    (input.offerId !== undefined && typeof input.offerId !== "string") ||
    (input.needId !== undefined && typeof input.needId !== "string")
  ) {
    return null;
  }
  return {
    participantUserId: input.participantUserId,
    offerId: input.offerId as string | undefined,
    needId: input.needId as string | undefined,
  };
}

function parseLimit(value: unknown): number | null {
  if (value === undefined) return 20;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : null;
}

export function createChatRouter(chatService: ChatService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/chats",
    asyncRoute(async (request, response) => {
      const input = parseCreateChatInput(request.body);
      if (!input) {
        response.status(400).json({
          error: "INVALID_CHAT",
          message: "participantUserId and a valid offerId or needId are required",
        });
        return;
      }
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      if (
        (input.offerId !== undefined && !uuidPattern.test(input.offerId)) ||
        (input.needId !== undefined && !uuidPattern.test(input.needId))
      ) {
        response.status(400).json({
          error: "INVALID_CHAT_CONTEXT",
          message: "offerId and needId must be UUIDs",
        });
        return;
      }

      const chat = await chatService.createChat(
        getAuthenticatedUser(request),
        { ...input, idempotencyKey },
      );
      response.status(201).json({
        id: chat.id,
        participantOneUserId: chat.participantOneUserId,
        participantTwoUserId: chat.participantTwoUserId,
        offerId: chat.offerId,
        needId: chat.needId,
        createdAt: chat.createdAt,
      });
    }),
  );

  router.post(
    "/chats/:id/messages",
    asyncRoute(async (request, response) => {
      const chatId = request.params.id;
      if (typeof chatId !== "string" || !uuidPattern.test(chatId)) {
        response.status(400).json({
          error: "INVALID_CHAT_ID",
          message: "Chat ID must be a UUID",
        });
        return;
      }
      if (
        typeof request.body !== "object" ||
        request.body === null ||
        Array.isArray(request.body) ||
        typeof request.body.text !== "string"
      ) {
        response.status(400).json({
          error: "INVALID_MESSAGE",
          message: "Message text is required",
        });
        return;
      }
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }

      const message = await chatService.sendMessage(
        chatId,
        getAuthenticatedUser(request),
        request.body.text,
        idempotencyKey,
      );
      response.status(201).json({
        id: message.id,
        chatId: message.chatId,
        senderUserId: message.senderUserId,
        text: message.text,
        risk: message.risk.risk,
        warning: message.risk.warning,
        createdAt: message.createdAt,
      });
    }),
  );

  router.get(
    "/chats/:id",
    asyncRoute(async (request, response) => {
      const chatId = request.params.id;
      if (typeof chatId !== "string" || !uuidPattern.test(chatId)) {
        response.status(400).json({
          error: "INVALID_CHAT_ID",
          message: "Chat ID must be a UUID",
        });
        return;
      }
      const limit = parseLimit(request.query.limit);
      const cursor = request.query.cursor;
      const toLang = request.query.toLang;
      if (
        limit === null ||
        (cursor !== undefined &&
          (typeof cursor !== "string" || !uuidPattern.test(cursor))) ||
        (toLang !== undefined &&
          (typeof toLang !== "string" || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(toLang)))
      ) {
        response.status(400).json({
          error: "INVALID_PAGINATION",
          message: "Use a valid limit, cursor, and target language",
        });
        return;
      }

      const result = await chatService.getChat(
        chatId,
        getAuthenticatedUser(request),
        limit,
        typeof cursor === "string" ? cursor : undefined,
        typeof toLang === "string" ? toLang : undefined,
      );
      response.status(200).json({
        id: result.chat.id,
        offerId: result.chat.offerId,
        needId: result.chat.needId,
        createdAt: result.chat.createdAt,
        messages: result.messages.map((message) => ({
          id: message.id,
          senderUserId: message.senderUserId,
          text: message.text,
          originalText: message.originalText,
          ...(message.translatedText !== undefined
            ? { translatedText: message.translatedText }
            : {}),
          ...(message.translationError
            ? { translationError: message.translationError }
            : {}),
          risk: message.risk?.risk ?? "low",
          warning: message.risk?.warning ?? null,
          createdAt: message.createdAt,
        })),
        nextCursor: result.nextCursor,
      });
    }),
  );

  router.put(
    "/chats/:id/translation-consent",
    asyncRoute(async (request, response) => {
      const chatId = request.params.id;
      if (typeof chatId !== "string" || !uuidPattern.test(chatId)) {
        response.status(400).json({
          error: "INVALID_CHAT_ID",
          message: "Chat ID must be a UUID",
        });
        return;
      }
      if (
        typeof request.body !== "object" ||
        request.body === null ||
        Array.isArray(request.body) ||
        typeof request.body.granted !== "boolean"
      ) {
        response.status(400).json({
          error: "INVALID_CONSENT",
          message: "granted must be a boolean",
        });
        return;
      }

      await chatService.setTranslationConsent(
        chatId,
        getAuthenticatedUser(request),
        request.body.granted,
      );
      response.status(200).json({ chatId, granted: request.body.granted });
    }),
  );

  router.post(
    "/translate",
    asyncRoute(async (request, response) => {
      if (
        typeof request.body !== "object" ||
        request.body === null ||
        Array.isArray(request.body) ||
        typeof request.body.text !== "string" ||
        typeof request.body.toLang !== "string" ||
        (request.body.fromLang !== undefined &&
          typeof request.body.fromLang !== "string")
      ) {
        response.status(400).json({
          error: "INVALID_TRANSLATION",
          message: "text and toLang are required",
        });
        return;
      }
      const text = request.body.text.trim();
      const toLang = request.body.toLang.trim();
      const fromLang =
        typeof request.body.fromLang === "string"
          ? request.body.fromLang.trim()
          : "auto";
      if (
        !text ||
        text.length > 2000 ||
        !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(toLang) ||
        (fromLang !== "auto" && !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(fromLang))
      ) {
        response.status(400).json({
          error: "INVALID_TRANSLATION",
          message: "Use text up to 2000 characters and valid language codes",
        });
        return;
      }
      response.status(200).json(
        await chatService.translate(text, fromLang, toLang),
      );
    }),
  );

  return router;
}
