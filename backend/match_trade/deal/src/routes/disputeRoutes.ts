import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { authenticate, requireRoles } from "../middleware/auth";
import { DealServiceError, type AuthenticatedUser } from "../services/dealService";
import type { DisputeService } from "../services/disputeService";

function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

function getActor(request: Request): AuthenticatedUser {
  if (!request.authUser) {
    throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
  }
  return request.authUser;
}

const uuidSchema = z.string().uuid();
const disputeSchema = z.object({
  dealId: uuidSchema,
  reason: z.string().trim().min(1).max(2000),
});
const messageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});
const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: uuidSchema.optional(),
});

export function createDisputeRouter(service: DisputeService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/disputes",
    asyncRoute(async (request, response) => {
      const input = disputeSchema.safeParse(request.body);
      if (!input.success) {
        response.status(400).json({
          error: "INVALID_DISPUTE",
          message: "Deal ID and dispute reason are required",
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
      const dispute = await service.createDispute(getActor(request), {
        ...input.data,
        idempotencyKey,
      });
      response.status(201).json(dispute);
    }),
  );

  router.get(
    "/disputes/:id",
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      const pagination = pageSchema.safeParse(request.query);
      if (!id.success || !pagination.success) {
        response.status(400).json({
          error: "INVALID_DISPUTE_QUERY",
          message: "Use a valid dispute ID and pagination values",
        });
        return;
      }
      response.status(200).json(
        await service.getDispute(
          getActor(request),
          id.data,
          pagination.data.limit,
          pagination.data.cursor,
        ),
      );
    }),
  );

  router.post(
    "/disputes/:id/messages",
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      const input = messageSchema.safeParse(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!id.success || !input.success) {
        response.status(400).json({
          error: "INVALID_MESSAGE",
          message: "Dispute ID and message text are required",
        });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      const message = await service.sendMessage(
        getActor(request),
        id.data,
        input.data.text,
        idempotencyKey,
      );
      response.status(201).json(message);
    }),
  );

  router.patch(
    "/admin/disputes/:id",
    requireRoles("admin"),
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      const input = z.object({ status: z.literal("RESOLVED") }).safeParse(request.body);
      if (!id.success || !input.success) {
        response.status(400).json({
          error: "INVALID_DISPUTE_UPDATE",
          message: "Only a valid dispute ID and RESOLVED status are accepted",
        });
        return;
      }
      response.status(200).json(
        await service.resolveDispute(getActor(request), id.data),
      );
    }),
  );

  return router;
}
