import { maskPersonalData } from "./chatService";
import {
  DealServiceError,
  type AuthenticatedUser,
} from "./dealService";
import type { ShopStatsUpdater } from "./shopStatsService";
import {
  getResponseTimeLabel,
  type ShopStatsRecord,
} from "./shopStatsService";
import {
  createShopsVerificationStub,
  type ShopsVerificationStub,
} from "./shopsStub";
import type { NotificationSender } from "./notificationService";
import { verificationLabel, type VerificationLevel } from "./verification";

export interface TrustDeal {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
  buyerDoneAt: Date | null;
  sellerDoneAt: Date | null;
  doneAt: Date | null;
}

export interface ReviewRecord {
  id: string;
  dealId: string;
  reviewerUserId: string;
  idempotencyKey?: string | null;
  shopId: string;
  text: string;
  createdAt: Date;
}

export interface RatingRecord {
  id: string;
  dealId: string;
  raterUserId: string;
  idempotencyKey?: string | null;
  shopId: string;
  score: number;
  createdAt: Date;
}

export interface TrustRepository {
  findTrustDeal(dealId: string): Promise<TrustDeal | null>;
  confirmDone(dealId: string, userId: string): Promise<TrustDeal | null>;
  findReview(dealId: string, reviewerUserId: string): Promise<ReviewRecord | null>;
  findReviewByIdempotencyKey(
    reviewerUserId: string,
    key: string,
  ): Promise<ReviewRecord | null>;
  findReviewById(reviewId: string): Promise<ReviewRecord | null>;
  createReview(input: Omit<ReviewRecord, "id" | "createdAt">): Promise<ReviewRecord>;
  listReviews(
    shopId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ reviews: ReviewRecord[]; hasMore: boolean }>;
  findRating(dealId: string, raterUserId: string): Promise<RatingRecord | null>;
  findRatingByIdempotencyKey(
    raterUserId: string,
    key: string,
  ): Promise<RatingRecord | null>;
  createRating(input: Omit<RatingRecord, "id" | "createdAt">): Promise<RatingRecord>;
  findShopStats(shopId: string): Promise<ShopStatsRecord | null>;
}

export interface ReviewPage {
  reviews: ReviewRecord[];
  nextCursor: string | null;
}

export interface TrustService {
  markDone(dealId: string, actor: AuthenticatedUser): Promise<TrustDeal>;
  createReview(
    actor: AuthenticatedUser,
    dealId: string,
    shopId: string,
    text: string,
    idempotencyKey: string,
  ): Promise<ReviewRecord>;
  getReviews(shopId: string, limit: number, cursor?: string): Promise<ReviewPage>;
  createRating(
    actor: AuthenticatedUser,
    dealId: string,
    score: number,
    idempotencyKey: string,
  ): Promise<RatingRecord>;
  getTrust(shopId: string): Promise<{
    shopId: string;
    verificationLevel: VerificationLevel | null;
    reviewSummary: string;
    spamFlags: Array<{ reviewId: string; reason: string }>;
    ratingAvg: number;
    reviewCount: number;
    responseTimeAvg: number | null;
    responseTimeLabel: string;
    trustNote: string;
  }>;
}

export interface TrustNoteInput {
  verificationLevel: VerificationLevel | null;
  reviewSummary: string;
  ratingAvg: number;
  reviewCount: number;
  responseTimeAvg: number | null;
}

export function writeTrustNote(input: TrustNoteInput): string {
  const verification =
    input.verificationLevel === null
      ? "Verification status is unavailable."
      : input.verificationLevel === 4
        ? "This shop is fully verified."
        : input.verificationLevel === 0
          ? "This shop is not verified."
          : `This shop is ${verificationLabel(input.verificationLevel)} (level ${input.verificationLevel} of 4).`;
  const review =
    input.reviewCount > 0
      ? `Rated ${input.ratingAvg.toFixed(1)} from ${input.reviewCount} reviews. ${input.reviewSummary}`
      : "No customer reviews yet.";
  const response = getResponseTimeLabel(input.responseTimeAvg);
  return `${verification} ${review} ${response}.`;
}

export function summariseReviews(
  reviews: Array<{ id: string; text: string }>,
): { summary: string; spamFlags: Array<{ reviewId: string; reason: string }> } {
  const seen = new Set<string>();
  const spamFlags: Array<{ reviewId: string; reason: string }> = [];
  for (const review of reviews) {
    const normalized = review.text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (/https?:\/\/|www\./i.test(review.text)) {
      spamFlags.push({ reviewId: review.id, reason: "contains_link" });
    } else if (normalized && seen.has(normalized)) {
      spamFlags.push({ reviewId: review.id, reason: "duplicate_text" });
    }
    if (normalized) seen.add(normalized);
  }

  const summary =
    reviews.length === 0
      ? "No reviews yet."
      : `${reviews.length} review${reviews.length === 1 ? "" : "s"} received.`;
  return { summary, spamFlags };
}

function requireParticipant(deal: TrustDeal, userId: string): void {
  if (userId !== deal.buyerUserId && userId !== deal.sellerUserId) {
    throw new DealServiceError(
      403,
      "FORBIDDEN",
      "Only deal participants can perform this action",
    );
  }
}

export function createTrustService(
  repository: TrustRepository,
  statsUpdater?: ShopStatsUpdater,
  shopsStub: ShopsVerificationStub = createShopsVerificationStub(),
  notifications?: NotificationSender,
): TrustService {
  return {
    async markDone(dealId, actor) {
      const deal = await repository.findTrustDeal(dealId);
      if (!deal) {
        throw new DealServiceError(404, "DEAL_NOT_FOUND", "Deal not found");
      }
      requireParticipant(deal, actor.userId);
      const updated = await repository.confirmDone(dealId, actor.userId);
      if (!updated) {
        throw new DealServiceError(404, "DEAL_NOT_FOUND", "Deal not found");
      }
      if (updated.doneAt && statsUpdater) {
        await Promise.all(
          [updated.buyerUserId, updated.sellerUserId].map((shopId) =>
            statsUpdater.recalculateShopStats(shopId),
          ),
        );
      }
      return updated;
    },

    async createReview(actor, dealId, shopId, text, idempotencyKey) {
      const deal = await repository.findTrustDeal(dealId);
      if (!deal) {
        throw new DealServiceError(404, "DEAL_NOT_FOUND", "Deal not found");
      }
      requireParticipant(deal, actor.userId);
      const safeText = maskPersonalData(text.trim());
      if (!safeText || safeText.length > 1000) {
        throw new DealServiceError(
          400,
          "INVALID_REVIEW",
          "Review text must contain 1 to 1000 characters",
        );
      }
      const previous = await repository.findReviewByIdempotencyKey(
        actor.userId,
        idempotencyKey,
      );
      if (previous) {
        if (
          previous.dealId !== dealId ||
          previous.shopId !== shopId ||
          previous.text !== safeText
        ) {
          throw new DealServiceError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency-Key was already used for a different review",
          );
        }
        if (statsUpdater) await statsUpdater.recalculateShopStats(previous.shopId);
        if (notifications) {
          await notifications.notify(
            previous.shopId,
            "REVIEW_RECEIVED",
            previous.id,
          );
        }
        return previous;
      }
      if (!deal.doneAt) {
        throw new DealServiceError(
          409,
          "DEAL_NOT_DONE",
          "Both participants must confirm the deal before reviewing",
        );
      }
      const expectedShopId =
        actor.userId === deal.buyerUserId ? deal.sellerUserId : deal.buyerUserId;
      if (shopId !== expectedShopId) {
        throw new DealServiceError(
          400,
          "INVALID_REVIEW_TARGET",
          "Reviews must be for the other deal participant",
        );
      }
      if (await repository.findReview(dealId, actor.userId)) {
        throw new DealServiceError(
          409,
          "REVIEW_EXISTS",
          "A participant can review a deal only once",
        );
      }
      const review = await repository.createReview({
        dealId,
        reviewerUserId: actor.userId,
        idempotencyKey,
        shopId,
        text: safeText,
      });
      if (statsUpdater) await statsUpdater.recalculateShopStats(shopId);
      if (notifications) {
        await notifications.notify(shopId, "REVIEW_RECEIVED", review.id);
      }
      return review;
    },

    async getReviews(shopId, limit, cursor) {
      if (!shopId.trim()) {
        throw new DealServiceError(400, "INVALID_SHOP_ID", "Shop ID is required");
      }
      if (cursor) {
        const cursorReview = await repository.findReviewById(cursor);
        if (!cursorReview || cursorReview.shopId !== shopId) {
          throw new DealServiceError(
            400,
            "INVALID_CURSOR",
            "Cursor must identify a review for this shop",
          );
        }
      }
      const page = await repository.listReviews(shopId, limit, cursor);
      return {
        reviews: page.reviews,
        nextCursor:
          page.hasMore && page.reviews.length > 0
            ? page.reviews[page.reviews.length - 1].id
            : null,
      };
    },

    async createRating(actor, dealId, score, idempotencyKey) {
      const deal = await repository.findTrustDeal(dealId);
      if (!deal) {
        throw new DealServiceError(404, "DEAL_NOT_FOUND", "Deal not found");
      }
      requireParticipant(deal, actor.userId);
      const previous = await repository.findRatingByIdempotencyKey(
        actor.userId,
        idempotencyKey,
      );
      if (previous) {
        if (previous.dealId !== dealId || previous.score !== score) {
          throw new DealServiceError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency-Key was already used for a different rating",
          );
        }
        if (statsUpdater) await statsUpdater.recalculateShopStats(previous.shopId);
        return previous;
      }
      if (!deal.doneAt) {
        throw new DealServiceError(
          409,
          "DEAL_NOT_DONE",
          "Both participants must confirm the deal before rating",
        );
      }
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        throw new DealServiceError(
          400,
          "INVALID_RATING",
          "Rating must be an integer from 1 to 5",
        );
      }
      if (await repository.findRating(dealId, actor.userId)) {
        throw new DealServiceError(
          409,
          "RATING_EXISTS",
          "A participant can rate a deal only once",
        );
      }
      const rating = await repository.createRating({
        dealId,
        raterUserId: actor.userId,
        idempotencyKey,
        shopId:
          actor.userId === deal.buyerUserId
            ? deal.sellerUserId
            : deal.buyerUserId,
        score,
      });
      if (statsUpdater) await statsUpdater.recalculateShopStats(rating.shopId);
      return rating;
    },

    async getTrust(shopId) {
      if (!shopId.trim()) {
        throw new DealServiceError(400, "INVALID_SHOP_ID", "Shop ID is required");
      }
      const [verificationLevel, stats, reviewPage] = await Promise.all([
        shopsStub.getVerificationLevel(shopId),
        repository.findShopStats(shopId),
        repository.listReviews(shopId, 50),
      ]);
      const reviewSummary = summariseReviews(reviewPage.reviews);
      const values = {
        verificationLevel,
        reviewSummary: reviewSummary.summary,
        ratingAvg: stats?.ratingAvg ?? 0,
        reviewCount: stats?.reviewCount ?? reviewPage.reviews.length,
        responseTimeAvg: stats?.responseTimeAvg ?? null,
      };
      return {
        shopId,
        verificationLevel,
        reviewSummary: reviewSummary.summary,
        spamFlags: reviewSummary.spamFlags,
        ratingAvg: values.ratingAvg,
        reviewCount: values.reviewCount,
        responseTimeAvg: values.responseTimeAvg,
        responseTimeLabel: getResponseTimeLabel(values.responseTimeAvg),
        trustNote: writeTrustNote(values),
      };
    },
  };
}
