import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createTrustService,
  summariseReviews,
  writeTrustNote,
  type ReviewRecord,
  type RatingRecord,
  type TrustDeal,
  type TrustRepository,
} from "../src/services/trustService";
import {
  createDealService,
  type DealRepository,
  type DealRecord,
  type OfferRecord,
} from "../src/services/dealService";

const dealId = "00000000-0005-4000-8000-000000000001";

class InMemoryRepository implements DealRepository, TrustRepository {
  readonly offers = new Map<string, OfferRecord>();
  readonly deals = new Map<string, DealRecord>();
  readonly trustDeals = new Map<string, TrustDeal>();
  readonly reviews = new Map<string, ReviewRecord>();
  readonly ratings = new Map<string, RatingRecord>();
  readonly shopStatsUpdates: string[] = [];
  readonly notificationUpdates: Array<{ userId: string; type: string }> = [];

  constructor() {
    this.trustDeals.set(dealId, {
      id: dealId,
      buyerUserId: "buyer-1",
      sellerUserId: "seller-1",
      buyerDoneAt: null,
      sellerDoneAt: null,
      doneAt: null,
    });
  }

  async createOffer(input: Omit<OfferRecord, "id" | "status" | "createdAt">) {
    return {
      ...input,
      id: "00000000-0000-4000-8000-000000000001",
      status: "PENDING" as const,
      createdAt: new Date(),
    };
  }
  async findOffer() { return null; }
  async findOfferByIdempotencyKey() { return null; }
  async acceptPendingOffer() { return null; }
  async rejectPendingOffer() { return null; }
  async findDealByOfferId() { return null; }
  async createPhoneShareLog() {}

  async findTrustDeal(id: string) {
    return this.trustDeals.get(id) ?? null;
  }

  async confirmDone(id: string, userId: string) {
    const deal = this.trustDeals.get(id);
    if (!deal) return null;
    if (userId === deal.buyerUserId) deal.buyerDoneAt ??= new Date();
    if (userId === deal.sellerUserId) deal.sellerDoneAt ??= new Date();
    if (deal.buyerDoneAt && deal.sellerDoneAt) deal.doneAt ??= new Date();
    return deal;
  }

  async findReview(deal: string, reviewer: string) {
    return [...this.reviews.values()].find(
      (review) => review.dealId === deal && review.reviewerUserId === reviewer,
    ) ?? null;
  }

  async findReviewByIdempotencyKey(reviewer: string, key: string) {
    return [...this.reviews.values()].find(
      (review) =>
        review.reviewerUserId === reviewer &&
        review.idempotencyKey === key,
    ) ?? null;
  }

  async findReviewById(reviewId: string) {
    return this.reviews.get(reviewId) ?? null;
  }

  async createReview(input: Omit<ReviewRecord, "id" | "createdAt">) {
    const review: ReviewRecord = {
      ...input,
      id: `00000000-0006-4000-8000-${String(this.reviews.size + 1).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.reviews.set(review.id, review);
    return review;
  }

  async listReviews(shopId: string, limit: number, cursor?: string) {
    const all = [...this.reviews.values()]
      .filter((review) => review.shopId === shopId)
      .sort((left, right) => left.id.localeCompare(right.id));
    const start = cursor ? all.findIndex((review) => review.id === cursor) + 1 : 0;
    const page = all.slice(start, start + limit + 1);
    return { reviews: page.slice(0, limit), hasMore: page.length > limit };
  }

  async findRating(deal: string, rater: string) {
    return [...this.ratings.values()].find(
      (rating) => rating.dealId === deal && rating.raterUserId === rater,
    ) ?? null;
  }

  async findRatingByIdempotencyKey(rater: string, key: string) {
    return [...this.ratings.values()].find(
      (rating) =>
        rating.raterUserId === rater &&
        rating.idempotencyKey === key,
    ) ?? null;
  }

  async createRating(input: Omit<RatingRecord, "id" | "createdAt">) {
    const rating: RatingRecord = {
      ...input,
      id: `00000000-0007-4000-8000-${String(this.ratings.size + 1).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.ratings.set(rating.id, rating);
    return rating;
  }

  async findShopStats(shopId: string) {
    if (shopId !== "seller-1") return null;
    return {
      shopId,
      responseTimeAvg: 30,
      ratingAvg: 4.5,
      reviewCount: 2,
      dealsDone: 3,
      offersReceived: 4,
      lastActive: new Date("2026-01-01T10:00:00Z"),
    };
  }
}

describe("deal completion, reviews, and ratings", () => {
  let repository: InMemoryRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryRepository();
    app = createApp(
      createDealService(repository, () => "+919876543210"),
      undefined,
      createTrustService(repository, {
        async recalculateShopStats(shopId) {
          repository.shopStatsUpdates.push(shopId);
          return {
            shopId,
            responseTimeAvg: null,
            ratingAvg: 0,
            reviewCount: 0,
            dealsDone: 0,
            offersReceived: 0,
            lastActive: null,
          };
        },
      }, {
        async getVerificationLevel(shopId) {
          return shopId === "seller-1" ? "VERIFIED" : null;
        },
      }, {
        async notify(userId, type, relatedId) {
          repository.notificationUpdates.push({ userId, type });
          return {
            id: "00000000-000a-4000-8000-000000000001",
            userId,
            type,
            message: "You received a new review.",
            relatedId: relatedId ?? null,
            createdAt: new Date(),
          };
        },
      }),
    );
  });

  it("marks a deal done only after both participants confirm", async () => {
    const buyer = await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(buyer.status).toBe(200);
    expect(buyer.body.done).toBe(false);
    expect(repository.shopStatsUpdates).toEqual([]);

    const seller = await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer seller-1:seller");
    expect(seller.status).toBe(200);
    expect(seller.body.done).toBe(true);
    expect(repository.shopStatsUpdates.sort()).toEqual(["buyer-1", "seller-1"]);
  });

  it("allows one review by either deal participant after completion", async () => {
    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer buyer-1:buyer");
    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer seller-1:seller");

    const missingKey = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({
        dealId,
        shopId: "seller-1",
        text: "Good quality and reliable delivery",
      });
    expect(missingKey.status).toBe(400);

    const review = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "review-1")
      .send({
        dealId,
        shopId: "seller-1",
        text: "Good quality and reliable delivery",
      });
    expect(review.status).toBe(201);
    expect(review.body.shopId).toBe("seller-1");
    expect(repository.shopStatsUpdates).toContain("seller-1");
    expect(repository.notificationUpdates).toEqual([
      { userId: "seller-1", type: "REVIEW_RECEIVED" },
    ]);

    const retry = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "review-1")
      .send({
        dealId,
        shopId: "seller-1",
        text: "Good quality and reliable delivery",
      });
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(review.body.id);

    const duplicate = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "review-2")
      .send({
        dealId,
        shopId: "seller-1",
        text: "Another review",
      });
    expect(duplicate.status).toBe(409);

    const outsider = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer outsider:buyer")
      .set("Idempotency-Key", "review-3")
      .send({ dealId, shopId: "seller-1", text: "Not allowed" });
    expect(outsider.status).toBe(403);
  });

  it("requires a completed deal to review and paginates shop reviews", async () => {
    const beforeDone = await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "review-before-done")
      .send({ dealId, shopId: "seller-1", text: "Good" });
    expect(beforeDone.status).toBe(409);

    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer buyer-1:buyer");
    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer seller-1:seller");
    await request(app)
      .post("/api/trade/deal/reviews")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "review-list")
      .send({ dealId, shopId: "seller-1", text: "Good" });
    await repository.createReview({
      dealId: "00000000-0005-4000-8000-000000000002",
      reviewerUserId: "buyer-2",
      shopId: "seller-1",
      text: "Another completed trade",
    });

    const page = await request(app)
      .get("/api/trade/deal/reviews/seller-1?limit=1")
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(page.status).toBe(200);
    expect(page.body.reviews).toHaveLength(1);
    expect(page.body.nextCursor).toBeTruthy();
    const nextPage = await request(app)
      .get(`/api/trade/deal/reviews/seller-1?limit=1&cursor=${page.body.nextCursor}`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(nextPage.body.reviews).toHaveLength(1);
    expect(nextPage.body.nextCursor).toBeNull();
  });

  it("lets both sides rate each other once from 1 to 5", async () => {
    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer buyer-1:buyer");
    await request(app)
      .post(`/api/trade/deal/deals/${dealId}/done`)
      .set("Authorization", "Bearer seller-1:seller");

    const missingKey = await request(app)
      .post("/api/trade/deal/ratings")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({ dealId, score: 5 });
    expect(missingKey.status).toBe(400);

    const rating = await request(app)
      .post("/api/trade/deal/ratings")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "rating-1")
      .send({ dealId, score: 5 });
    expect(rating.status).toBe(201);
    expect(rating.body.shopId).toBe("seller-1");
    expect(repository.shopStatsUpdates).toContain("seller-1");

    const retry = await request(app)
      .post("/api/trade/deal/ratings")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "rating-1")
      .send({ dealId, score: 5 });
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(rating.body.id);

    const duplicate = await request(app)
      .post("/api/trade/deal/ratings")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "rating-2")
      .send({ dealId, score: 3 });
    expect(duplicate.status).toBe(409);

    const invalid = await request(app)
      .post("/api/trade/deal/ratings")
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "rating-invalid")
      .send({ dealId, score: 6 });
    expect(invalid.status).toBe(400);
  });

  it("returns a plain-language trust check from verification and shop stats", async () => {
    await repository.createReview({
      dealId,
      reviewerUserId: "buyer-1",
      shopId: "seller-1",
      text: "Reliable quality",
    });
    await repository.createReview({
      dealId: "00000000-0005-4000-8000-000000000002",
      reviewerUserId: "buyer-2",
      shopId: "seller-1",
      text: "Good service",
    });
    const response = await request(app)
      .get("/api/trade/deal/trust/seller-1")
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      shopId: "seller-1",
      verificationLevel: "VERIFIED",
      ratingAvg: 4.5,
      responseTimeAvg: 30,
      reviewCount: 2,
    });
    expect(response.body.trustNote).toContain("verified");
    expect(response.body.trustNote).toContain("4.5");
    expect(response.body.trustNote).toContain("usually replies within 1 hour");
    expect(response.body.trustNote).toContain("2 reviews received");
  });
});

describe("review summarisation", () => {
  it("summarises feedback and flags duplicate or link-heavy spam", () => {
    const summary = summariseReviews([
      { id: "one", text: "Fast delivery and good quality" },
      { id: "two", text: "Fast delivery and good quality" },
      { id: "three", text: "Visit https://spam.example to buy now" },
    ]);
    expect(summary.summary).toContain("3 reviews");
    expect(summary.spamFlags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reviewId: "two" }),
        expect.objectContaining({ reviewId: "three" }),
      ]),
    );
  });

  it("writes a concise plain-language trust note", () => {
    expect(
      writeTrustNote({
        verificationLevel: "UNVERIFIED",
        reviewSummary: "No reviews yet.",
        ratingAvg: 0,
        reviewCount: 0,
        responseTimeAvg: null,
      }),
    ).toContain("No customer reviews yet");
  });
});
