import { Router, type Request, type RequestHandler, type Response } from "express";
import type {
  AuthenticatedUser,
  CreateOfferInput,
  DealService,
} from "../services/dealService";
import { DealServiceError } from "../services/dealService";
import { authenticate } from "../middleware/auth";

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
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }

  const input = body as Record<string, unknown>;
  if (
    typeof input.sellerUserId !== "string" ||
    typeof input.productName !== "string" ||
    typeof input.price !== "number" ||
    (input.currency !== undefined && typeof input.currency !== "string")
  ) {
    return null;
  }

  return {
    sellerUserId: input.sellerUserId,
    productName: input.productName,
    price: input.price,
    currency: input.currency as string | undefined,
  };
}

export function createDealRouter(dealService: DealService) {
  const router = Router();

  router.use(authenticate);

  router.post(
    "/offers",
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
        status: offer.status,
        warning: offer.warning,
        createdAt: offer.createdAt,
      });
    }),
  );

  router.post(
    "/offers/:id/accept",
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
      });
    }),
  );

  router.post(
    "/offers/:id/reject",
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
      response.status(200).json(result);
    }),
  );

  return router;
}
