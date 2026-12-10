import { Router, type Request, type RequestHandler, type Response } from "express";
import { authenticate } from "../middleware/auth";
import {
  DealServiceError,
  type AuthenticatedUser,
} from "../services/dealService";
import type { NotificationService } from "../services/notificationService";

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

function parseLimit(value: unknown): number | null {
  if (value === undefined) return 20;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : null;
}

export function createNotificationRouter(service: NotificationService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    "/notifications",
    asyncRoute(async (request, response) => {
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
      const page = await service.getNotifications(
        getAuthenticatedUser(request),
        limit,
        typeof cursor === "string" ? cursor : undefined,
      );
      response.status(200).json(page);
    }),
  );

  router.post(
    "/notifications/subscribe",
    asyncRoute(async (request, response) => {
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      if (
        typeof request.body !== "object" ||
        request.body === null ||
        Array.isArray(request.body) ||
        typeof request.body.endpoint !== "string" ||
        typeof request.body.keys !== "object" ||
        request.body.keys === null ||
        Array.isArray(request.body.keys) ||
        typeof request.body.keys.p256dh !== "string" ||
        typeof request.body.keys.auth !== "string"
      ) {
        response.status(400).json({
          error: "INVALID_SUBSCRIPTION",
          message: "A secure push endpoint and keys are required",
        });
        return;
      }
      const subscription = await service.subscribe(
        getAuthenticatedUser(request),
        {
          endpoint: request.body.endpoint,
          p256dh: request.body.keys.p256dh,
          auth: request.body.keys.auth,
          idempotencyKey,
        },
      );
      response.status(201).json({
        id: subscription.id,
        createdAt: subscription.createdAt,
      });
    }),
  );

  return router;
}
