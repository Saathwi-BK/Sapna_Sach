import { Router, type Request, type RequestHandler, type Response } from "express";
import type {
  AuthenticatedUser,
  CreateOfferInput,
  DealService,
} from "../services/dealService";
import { DealServiceError } from "../services/dealService";
import { authenticate, requireRoles } from "../middleware/auth";
import { z } from "zod";

const noPhoneNote =
  "This person has not shared a phone number. Please keep talking in the app.";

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

function parseCreateOfferInput(body: unknown): CreateOfferInput | null {
  const parsed = z.object({
    sellerUserId: z.string().trim().min(1),
    productName: z.string().trim().min(1).max(160),
    price: z.number().finite().positive(),
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    needId: z.string().uuid().optional(),
  }).safeParse(body);
  return parsed.success ? parsed.data : null;
}

export function createDealRouter(dealService: DealService) {
  const router = Router();

  router.use(authenticate);

  router.post(
    "/offers",
    requireRoles("buyer"),
    asyncRoute(async (request, response) => {
      const input = parseCreateOfferInput(request.body);
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      if (!input) {
        response.status(400).json({
          error: "INVALID_OFFER",
          message: "sellerUserId, productName, and numeric price are required",
        });
        return;
      }

      const offer = await dealService.createOffer(
        getAuthenticatedUser(request),
        { ...input, idempotencyKey },
      );
      response.status(201).json({
        id: offer.id,
        buyerUserId: offer.buyerUserId,
        sellerUserId: offer.sellerUserId,
        productName: offer.productName,
        price: offer.price,
        currency: offer.currency,
        needId: offer.needId ?? null,
        status: offer.status,
        warning: offer.warning,
        createdAt: offer.createdAt,
      });
    }),
  );

  router.get(
    "/offers/:id",
    asyncRoute(async (request, response) => {
      const offerId = request.params.id;
      if (typeof offerId !== "string" || !uuidPattern.test(offerId)) {
        response.status(400).json({
          error: "INVALID_OFFER_ID",
          message: "Offer ID must be a UUID",
        });
        return;
      }
      const offer = await dealService.getOffer(
        offerId,
        getAuthenticatedUser(request),
      );
      response.status(200).json({
        id: offer.id,
        buyerUserId: offer.buyerUserId,
        sellerUserId: offer.sellerUserId,
        productName: offer.productName,
        price: offer.price,
        currency: offer.currency,
        needId: offer.needId ?? null,
        status: offer.status,
        warning: offer.warning,
        createdAt: offer.createdAt,
      });
    }),
  );

  router.post(
    "/offers/:id/accept",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      const offerId = request.params.id;
      if (typeof offerId !== "string" || !uuidPattern.test(offerId)) {
        response.status(400).json({
          error: "INVALID_OFFER_ID",
          message: "Offer ID must be a UUID",
        });
        return;
      }

      const result = await dealService.acceptOffer(
        offerId,
        getAuthenticatedUser(request),
        idempotencyKey,
      );
      response.status(200).json({
        status: "ACCEPTED",
        dealId: result.deal.id,
        contactPhone: result.contactPhone,
        ...(result.contactPhone === null ? { contactNote: noPhoneNote } : {}),
      });
    }),
  );

  router.post(
    "/offers/:id/reject",
    requireRoles("seller"),
    asyncRoute(async (request, response) => {
      const offerId = request.params.id;
      if (typeof offerId !== "string" || !uuidPattern.test(offerId)) {
        response.status(400).json({
          error: "INVALID_OFFER_ID",
          message: "Offer ID must be a UUID",
        });
        return;
      }

      const offer = await dealService.rejectOffer(
        offerId,
        getAuthenticatedUser(request),
      );
      response.status(200).json({
        id: offer.id,
        status: offer.status,
      });
    }),
  );

  router.get(
    "/offers/:id/contact",
    asyncRoute(async (request, response) => {
      const offerId = request.params.id;
      if (typeof offerId !== "string" || !uuidPattern.test(offerId)) {
        response.status(400).json({
          error: "INVALID_OFFER_ID",
          message: "Offer ID must be a UUID",
        });
        return;
      }

      const result = await dealService.getContact(
        offerId,
        getAuthenticatedUser(request),
      );
      response.status(200).json({
        ...result,
        ...(result.contactPhone === null ? { contactNote: noPhoneNote } : {}),
      });
    }),
  );

  return router;
}
