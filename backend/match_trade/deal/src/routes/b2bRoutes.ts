import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { authenticate, requireRoles } from "../middleware/auth";
import { DealServiceError, type AuthenticatedUser } from "../services/dealService";
import type { B2BService } from "../services/b2bService";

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
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: uuidSchema.optional(),
});

export function createB2BRouter(service: B2BService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/b2b/requests",
    requireRoles("buyer"),
    asyncRoute(async (request, response) => {
      const input = z.object({
        category: z.string().trim().min(1).max(120),
        item: z.string().trim().min(1).max(300),
        quantity: z.string().trim().min(1).max(80),
        neededBy: z.string().trim().min(1).max(80),
        area: z.string().trim().min(1).max(300),
        budget: z.number().finite().nonnegative().optional(),
      }).safeParse(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!input.success) {
        response.status(400).json({ error: "INVALID_B2B_REQUEST", message: "B2B request fields are invalid" });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header" });
        return;
      }
      response.status(201).json(
        await service.createRequest(getActor(request), {
          ...input.data,
          idempotencyKey,
        }),
      );
    }),
  );

  router.get(
    "/b2b/requests",
    asyncRoute(async (request, response) => {
      const pagination = paginationSchema.safeParse(request.query);
      if (!pagination.success) {
        response.status(400).json({ error: "INVALID_PAGINATION", message: "Use a limit from 1 to 50 and a valid cursor" });
        return;
      }
      response.status(200).json(
        await service.listRequests(pagination.data.limit, pagination.data.cursor),
      );
    }),
  );

  router.post(
    "/b2b/requests/:id/quotes",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const requestId = uuidSchema.safeParse(request.params.id);
      const input = z.object({
        supplierShopId: z.string().trim().min(1).max(128),
        price: z.number().finite().positive(),
        deliveryDate: z.string().trim().min(1).max(80),
        notes: z.string().trim().max(1000).optional(),
      }).safeParse(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!requestId.success || !input.success) {
        response.status(400).json({ error: "INVALID_QUOTE", message: "Quote fields or request ID are invalid" });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header" });
        return;
      }
      response.status(201).json(
        await service.createQuote(getActor(request), requestId.data, {
          ...input.data,
          idempotencyKey,
        }),
      );
    }),
  );

  router.get(
    "/b2b/requests/:id/quotes",
    asyncRoute(async (request, response) => {
      const requestId = uuidSchema.safeParse(request.params.id);
      const pagination = paginationSchema.safeParse(request.query);
      if (!requestId.success || !pagination.success) {
        response.status(400).json({ error: "INVALID_PAGINATION", message: "Use valid IDs and pagination values" });
        return;
      }
      response.status(200).json(
        await service.listQuotes(
          getActor(request),
          requestId.data,
          pagination.data.limit,
          pagination.data.cursor,
        ),
      );
    }),
  );

  router.get(
    "/b2b/requests/:id/shortlist",
    asyncRoute(async (request, response) => {
      const requestId = uuidSchema.safeParse(request.params.id);
      const pagination = paginationSchema.safeParse(request.query);
      if (!requestId.success || !pagination.success) {
        response.status(400).json({ error: "INVALID_REQUEST_ID", message: "Request ID and pagination values must be valid" });
        return;
      }
      response.status(200).json(
        await service.shortlist(
          getActor(request),
          requestId.data,
          pagination.data.limit,
          pagination.data.cursor,
        ),
      );
    }),
  );

  router.post(
    "/b2b/quotes/:id/accept",
    requireRoles("buyer"),
    asyncRoute(async (request, response) => {
      const quoteId = uuidSchema.safeParse(request.params.id);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!quoteId.success) {
        response.status(400).json({ error: "INVALID_QUOTE_ID", message: "Quote ID must be a UUID" });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header" });
        return;
      }
      const result = await service.acceptQuote(getActor(request), quoteId.data, idempotencyKey);
      response.status(200).json({ status: "ACCEPTED", ...result });
    }),
  );

  return router;
}
