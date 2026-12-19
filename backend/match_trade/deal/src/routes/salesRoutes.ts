import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { authenticate, requireRoles } from "../middleware/auth";
import { DealServiceError, type AuthenticatedUser } from "../services/dealService";
import type { SalesService } from "../services/salesService";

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

const faqSchema = z.object({
  shopId: z.string().trim().min(1).max(128),
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(2000),
  language: z.string().regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/),
});
const faqUpdateSchema = faqSchema
  .pick({ question: true, answer: true, language: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0);
const uuidSchema = z.string().uuid();

export function createSalesRouter(service: SalesService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/seller-faq",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const input = faqSchema.safeParse(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!input.success) {
        response.status(400).json({ error: "INVALID_FAQ", message: "FAQ fields are invalid" });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header" });
        return;
      }
      const faq = await service.createFaq(getActor(request), {
        ...input.data,
        idempotencyKey,
      });
      response.status(201).json(faq);
    }),
  );

  router.get(
    "/seller-faq",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const pagination = z.object({
        limit: z.coerce.number().int().min(1).max(50).default(20),
        cursor: uuidSchema.optional(),
      }).safeParse(request.query);
      if (!pagination.success) {
        response.status(400).json({ error: "INVALID_PAGINATION", message: "Use a limit from 1 to 50 and a valid cursor" });
        return;
      }
      response.status(200).json(
        await service.listFaqs(getActor(request), pagination.data.limit, pagination.data.cursor),
      );
    }),
  );

  router.patch(
    "/seller-faq/:id",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      const input = faqUpdateSchema.safeParse(request.body);
      if (!id.success || !input.success) {
        response.status(400).json({ error: "INVALID_FAQ", message: "FAQ ID or fields are invalid" });
        return;
      }
      response.status(200).json(
        await service.updateFaq(getActor(request), id.data, input.data),
      );
    }),
  );

  router.delete(
    "/seller-faq/:id",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      if (!id.success) {
        response.status(400).json({ error: "INVALID_FAQ_ID", message: "FAQ ID must be a UUID" });
        return;
      }
      await service.deleteFaq(getActor(request), id.data);
      response.sendStatus(204);
    }),
  );

  router.post(
    "/sales-agent/:chatId",
    requireRoles("buyer", "seller"),
    asyncRoute(async (request, response) => {
      const chatId = uuidSchema.safeParse(request.params.chatId);
      const input = z.object({
        message: z.string().trim().min(1).max(2000),
        language: z.string().regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/).default("en"),
      }).safeParse(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!chatId.success || !input.success) {
        response.status(400).json({ error: "INVALID_SALES_AGENT_REQUEST", message: "Chat ID or message is invalid" });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header" });
        return;
      }
      response.status(200).json(
        await service.reply(getActor(request), chatId.data, {
          ...input.data,
          idempotencyKey,
        }),
      );
    }),
  );

  return router;
}
