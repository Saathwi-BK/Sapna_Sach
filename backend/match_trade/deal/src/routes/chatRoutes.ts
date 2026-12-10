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
        input,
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

      const message = await chatService.sendMessage(
        chatId,
        getAuthenticatedUser(request),
        request.body.text,
        request.header("Idempotency-Key"),
      );
      response.status(201).json({
        id: message.id,
        chatId: message.chatId,
        senderUserId: message.senderUserId,
        text: message.text,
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
      if (
        limit === null ||
        (cursor !== undefined &&
          (typeof cursor !== "string" || !uuidPattern.test(cursor)))
      ) {
        response.status(400).json({
          error: "INVALID_PAGINATION",
          message: "Use a limit from 1 to 50 and a valid cursor",
        });
        return;
      }

      const result = await chatService.getChat(
        chatId,
        getAuthenticatedUser(request),
        limit,
        typeof cursor === "string" ? cursor : undefined,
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
          createdAt: message.createdAt,
        })),
        nextCursor: result.nextCursor,
      });
    }),
  );

  return router;
}
