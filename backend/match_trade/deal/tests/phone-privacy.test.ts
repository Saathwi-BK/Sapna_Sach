import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createDealService,
  type DealRepository,
  type DealRecord,
  type OfferRecord,
} from "../src/services/dealService";
import type {
  RiskFlagInput,
  StoredRiskFlag,
} from "../src/services/safetyService";

class InMemoryDealRepository implements DealRepository {
  readonly offers = new Map<string, OfferRecord>();
  readonly deals = new Map<string, DealRecord>();
  readonly phoneShareLogs: Array<{
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }> = [];
  readonly riskFlags = new Map<string, StoredRiskFlag>();
  private nextOfferId = 1;
  private nextDealId = 1;

  async createOffer(input: Omit<OfferRecord, "id" | "status" | "createdAt">) {
    const offer: OfferRecord = {
      ...input,
      id: `00000000-0000-4000-8000-${String(this.nextOfferId++).padStart(12, "0")}`,
      status: "PENDING",
      createdAt: new Date(),
    };
    this.offers.set(offer.id, offer);
    return offer;
  }

  async findOffer(offerId: string) {
    return this.offers.get(offerId) ?? null;
  }

  async findOfferByIdempotencyKey(buyerUserId: string, key: string) {
    return [...this.offers.values()].find(
      (offer) =>
        offer.buyerUserId === buyerUserId &&
        offer.idempotencyKey === key,
    ) ?? null;
  }

  async acceptPendingOffer(offerId: string, idempotencyKey: string) {
    const offer = this.offers.get(offerId);
    if (!offer || offer.status !== "PENDING") {
      return null;
    }

    offer.status = "ACCEPTED";
    const deal: DealRecord = {
      id: `00000000-0001-4000-8000-${String(this.nextDealId++).padStart(12, "0")}`,
      offerId,
      buyerUserId: offer.buyerUserId,
      sellerUserId: offer.sellerUserId,
      acceptedAt: new Date(),
      acceptanceIdempotencyKey: idempotencyKey,
    };
    this.deals.set(offerId, deal);
    return deal;
  }

  async rejectPendingOffer(offerId: string) {
    const offer = this.offers.get(offerId);
    if (!offer || offer.status !== "PENDING") {
      return null;
    }

    offer.status = "REJECTED";
    return offer;
  }

  async findDealByOfferId(offerId: string) {
    return this.deals.get(offerId) ?? null;
  }

  async createPhoneShareLog(entry: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }) {
    this.phoneShareLogs.push(entry);
  }

  async createRiskFlag(input: RiskFlagInput) {
    this.riskFlags.set(`${input.targetType}:${input.targetId}`, {
      risk: input.risk,
      reasons: input.reasons,
    });
  }

  async findRiskFlag(targetType: "offer" | "message", targetId: string) {
    return this.riskFlags.get(`${targetType}:${targetId}`) ?? null;
  }
}

describe("phone sharing privacy", () => {
  let repository: InMemoryDealRepository;
  let app: ReturnType<typeof createApp>;
  let statsUpdates: string[];
  let notificationUpdates: Array<{ userId: string; type: string }>;
  let notificationIds: Set<string>;

  beforeEach(() => {
    repository = new InMemoryDealRepository();
    statsUpdates = [];
    notificationUpdates = [];
    notificationIds = new Set();
    const getContactPhone = (userId: string) =>
      userId === "buyer-1" ? "+15550000001" : "+15550000002";
    app = createApp(
      createDealService(repository, getContactPhone, {
        async recalculateShopStats(shopId) {
          statsUpdates.push(shopId);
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
        async notify(userId, type, relatedId) {
          const eventKey = `${userId}:${type}:${relatedId}`;
          if (!notificationIds.has(eventKey)) {
            notificationIds.add(eventKey);
            notificationUpdates.push({ userId, type });
          }
          return {
            id: "00000000-000a-4000-8000-000000000001",
            userId,
            type,
            message: "You received a new deal update.",
            relatedId: relatedId ?? null,
            createdAt: new Date(),
          };
        },
      }),
    );
  });

  it("recalculates the seller's statistics after an offer is received", async () => {
    const missingKey = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });
    expect(missingKey.status).toBe(400);

    const response = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "offer-stats")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });

    expect(response.status).toBe(201);
    expect(statsUpdates).toEqual(["seller-1"]);
  });

  it("allows a both-role user to create an offer", async () => {
    const response = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:both")
      .set("Idempotency-Key", "offer-both-role")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });

    expect(response.status).toBe(201);
  });

  it("never returns a phone number before an offer is accepted", async () => {
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "offer-pending")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });

    expect(created.status).toBe(201);
    expect(JSON.stringify(created.body)).not.toContain("+15550000001");
    expect(JSON.stringify(created.body)).not.toContain("+15550000002");
    expect(JSON.stringify(created.headers)).not.toContain("+15550000001");
    expect(JSON.stringify(created.headers)).not.toContain("+15550000002");

    const contact = await request(app)
      .get(`/api/trade/deal/offers/${created.body.id}/contact`)
      .set("Authorization", "Bearer buyer-1:buyer");

    expect(contact.status).toBe(409);
    expect(JSON.stringify(contact.body)).not.toContain("+15550000001");
    expect(JSON.stringify(contact.body)).not.toContain("+15550000002");

    const rejected = await request(app)
      .post(`/api/trade/deal/offers/${created.body.id}/reject`)
      .set("Authorization", "Bearer seller-1:seller");

    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe("REJECTED");
    expect(JSON.stringify(rejected.body)).not.toContain("+15550000001");
    expect(JSON.stringify(rejected.body)).not.toContain("+15550000002");
    expect(repository.phoneShareLogs).toHaveLength(0);
    expect(notificationUpdates).toEqual([
      { userId: "seller-1", type: "NEW_OFFER" },
      { userId: "buyer-1", type: "OFFER_REJECTED" },
    ]);
  });

  it("shares phones only with deal participants and audits each share", async () => {
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "offer-accepted")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });
    const offerId = created.body.id as string;
    const unauthorizedOffer = await request(app)
      .get(`/api/trade/deal/offers/${offerId}`)
      .set("Authorization", "Bearer third-user:buyer");
    expect(unauthorizedOffer.status).toBe(403);
    expect(JSON.stringify(unauthorizedOffer.body)).not.toContain("Handmade baskets");

    const accepted = await request(app)
      .post(`/api/trade/deal/offers/${offerId}/accept`)
      .set("Authorization", "Bearer seller-1:seller");
    expect(accepted.status).toBe(400);

    const acceptedWithKey = await request(app)
      .post(`/api/trade/deal/offers/${offerId}/accept`)
      .set("Authorization", "Bearer seller-1:both")
      .set("Idempotency-Key", "accept-1");

    expect(acceptedWithKey.status).toBe(200);
    expect(acceptedWithKey.body.contactPhone).toBe("+15550000001");
    expect(JSON.stringify(acceptedWithKey.body)).not.toContain("+15550000002");

    const acceptedRetry = await request(app)
      .post(`/api/trade/deal/offers/${offerId}/accept`)
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "accept-1");
    expect(acceptedRetry.status).toBe(200);
    expect(acceptedRetry.body.dealId).toBe(acceptedWithKey.body.dealId);

    const buyerContact = await request(app)
      .get(`/api/trade/deal/offers/${offerId}/contact`)
      .set("Authorization", "Bearer buyer-1:buyer");

    expect(buyerContact.status).toBe(200);
    expect(buyerContact.body.contactPhone).toBe("+15550000002");
    expect(JSON.stringify(buyerContact.body)).not.toContain("+15550000001");

    const thirdPartyContact = await request(app)
      .get(`/api/trade/deal/offers/${offerId}/contact`)
      .set("Authorization", "Bearer third-user:buyer");

    expect(thirdPartyContact.status).toBe(403);
    expect(JSON.stringify(thirdPartyContact.body)).not.toContain("+15550000001");
    expect(JSON.stringify(thirdPartyContact.body)).not.toContain("+15550000002");
    expect(repository.phoneShareLogs).toEqual([
      {
        dealId: "00000000-0001-4000-8000-000000000001",
        viewerUserId: "seller-1",
        phoneOwnerUserId: "buyer-1",
      },
      {
        dealId: "00000000-0001-4000-8000-000000000001",
        viewerUserId: "seller-1",
        phoneOwnerUserId: "buyer-1",
      },
      {
        dealId: "00000000-0001-4000-8000-000000000001",
        viewerUserId: "buyer-1",
        phoneOwnerUserId: "seller-1",
      },
    ]);
    expect(notificationUpdates).toEqual([
      { userId: "seller-1", type: "NEW_OFFER" },
      { userId: "buyer-1", type: "OFFER_ACCEPTED" },
    ]);
  });

  it("returns the original offer when the same idempotency key is retried", async () => {
    const create = () =>
      request(app)
        .post("/api/trade/deal/offers")
        .set("Authorization", "Bearer buyer-1:buyer")
        .set("Idempotency-Key", "offer-retry")
        .send({
          sellerUserId: "seller-1",
          productName: "Handmade baskets",
          price: 250,
        });
    const first = await create();
    const retry = await create();

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(first.body.id);
    expect(notificationUpdates).toEqual([
      { userId: "seller-1", type: "NEW_OFFER" },
    ]);
  });

  it("stores offer risk and makes its warning visible to both offer participants", async () => {
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "offer-risk")
      .send({
        sellerUserId: "seller-1",
        productName: "Send money first for this order",
        price: 250,
      });

    expect(created.status).toBe(201);
    expect(created.body.warning).toContain("do not share payment");
    expect(repository.riskFlags.get(`offer:${created.body.id}`)?.reasons).toContain(
      "advance_payment",
    );

    const received = await request(app)
      .get(`/api/trade/deal/offers/${created.body.id}`)
      .set("Authorization", "Bearer seller-1:seller");
    expect(received.status).toBe(200);
    expect(received.body.warning).toContain("do not share payment");
  });
});


describe("phone sharing when the owner has not opted in", () => {
  it("shares nothing and does not crash when the phone is null", async () => {
    const repository = new InMemoryDealRepository();
    const app = createApp(createDealService(repository, () => null));
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "offer-null-1")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });
    expect(created.status).toBe(201);
    const offerId = created.body.id as string;
    const accepted = await request(app)
      .post(`/api/trade/deal/offers/${offerId}/accept`)
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "accept-null-1");
    expect(accepted.status).toBe(200);
    expect(accepted.body.contactPhone).toBeNull();
    expect(accepted.body.contactNote).toContain("has not shared a phone number");
    expect(repository.phoneShareLogs).toHaveLength(0);
  });
});
