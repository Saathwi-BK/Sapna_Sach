import { Router, type Request, type RequestHandler, type Response } from "express";
import { authenticate } from "../middleware/auth";
import {
  DealServiceError,
  type AuthenticatedUser,
} from "../services/dealService";
import type { TrustService } from "../services/trustService";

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

function getIdempotencyKey(request: Request): string | null {
  const key = request.header("Idempotency-Key")?.trim();
  return key !== undefined && key.length > 0 && key.length <= 128 ? key : null;
}

export function createTrustRouter(service: TrustService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/deals/:id/done",
    asyncRoute(async (request, response) => {
      const dealId = request.params.id;
      if (typeof dealId !== "string" || !uuidPattern.test(dealId)) {
        response.status(400).json({
          error: "INVALID_DEAL_ID",
          message: "Deal ID must be a UUID",
        });
        return;
      }
      const deal = await service.markDone(dealId, getAuthenticatedUser(request));
      response.status(200).json({
        dealId: deal.id,
        buyerConfirmed: deal.buyerDoneAt !== null,
        sellerConfirmed: deal.sellerDoneAt !== null,
        done: deal.doneAt !== null,
        doneAt: deal.doneAt,
      });
    }),
  );

  router.post(
    "/reviews",
    asyncRoute(async (request, response) => {
      const idempotencyKey = getIdempotencyKey(request);
      if (!idempotencyKey) {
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
        typeof request.body.dealId !== "string" ||
        !uuidPattern.test(request.body.dealId) ||
        typeof request.body.shopId !== "string" ||
        typeof request.body.text !== "string"
      ) {
        response.status(400).json({
          error: "INVALID_REVIEW",
          message: "dealId, shopId, and text are required",
        });
        return;
      }
      const review = await service.createReview(
        getAuthenticatedUser(request),
        request.body.dealId,
        request.body.shopId,
        request.body.text,
        idempotencyKey,
      );
      response.status(201).json({
        id: review.id,
        dealId: review.dealId,
        reviewerUserId: review.reviewerUserId,
        shopId: review.shopId,
        text: review.text,
        createdAt: review.createdAt,
      });
    }),
  );

  router.get(
    "/reviews/:shopId",
    asyncRoute(async (request, response) => {
      const shopId = request.params.shopId;
      const limit = parseLimit(request.query.limit);
      const cursor = request.query.cursor;
      if (
        typeof shopId !== "string" ||
        limit === null ||
        (cursor !== undefined &&
          (typeof cursor !== "string" || !uuidPattern.test(cursor)))
      ) {
        response.status(400).json({
          error: "INVALID_PAGINATION",
          message: "Use a shop ID, limit from 1 to 50, and valid cursor",
        });
        return;
      }
      const page = await service.getReviews(
        shopId,
        limit,
        typeof cursor === "string" ? cursor : undefined,
      );
      response.status(200).json({
        reviews: page.reviews.map((review) => ({
          id: review.id,
          dealId: review.dealId,
          reviewerUserId: review.reviewerUserId,
          shopId: review.shopId,
          text: review.text,
          createdAt: review.createdAt,
        })),
        nextCursor: page.nextCursor,
      });
    }),
  );

  router.post(
    "/ratings",
    asyncRoute(async (request, response) => {
      const idempotencyKey = getIdempotencyKey(request);
      if (!idempotencyKey) {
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
        typeof request.body.dealId !== "string" ||
        !uuidPattern.test(request.body.dealId) ||
        typeof request.body.score !== "number"
      ) {
        response.status(400).json({
          error: "INVALID_RATING",
          message: "dealId and numeric score are required",
        });
        return;
      }
      const rating = await service.createRating(
        getAuthenticatedUser(request),
        request.body.dealId,
        request.body.score,
        idempotencyKey,
      );
      response.status(201).json({
        id: rating.id,
        dealId: rating.dealId,
        raterUserId: rating.raterUserId,
        shopId: rating.shopId,
        score: rating.score,
        createdAt: rating.createdAt,
      });
    }),
  );

  router.get(
    "/trust/:shopId",
    asyncRoute(async (request, response) => {
      const shopId = request.params.shopId;
      if (typeof shopId !== "string" || !shopId.trim()) {
        response.status(400).json({
          error: "INVALID_SHOP_ID",
          message: "Shop ID is required",
        });
        return;
      }
      response.status(200).json(await service.getTrust(shopId));
    }),
  );

  return router;
}
