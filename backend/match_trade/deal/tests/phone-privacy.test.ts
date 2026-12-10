import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  createDealService,
  type DealRepository,
  type DealRecord,
  type OfferRecord,
} from "../src/services/dealService";

class InMemoryDealRepository implements DealRepository {
  readonly offers = new Map<string, OfferRecord>();
  readonly deals = new Map<string, DealRecord>();
  readonly phoneShareLogs: Array<{
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }> = [];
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

  async acceptPendingOffer(offerId: string) {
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
}

describe("phone sharing privacy", () => {
  let repository: InMemoryDealRepository;
  let app: ReturnType<typeof createApp>;
  let statsUpdates: string[];

  beforeEach(() => {
    repository = new InMemoryDealRepository();
    statsUpdates = [];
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
      }),
    );
  });

  it("recalculates the seller's statistics after an offer is received", async () => {
    const response = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });

    expect(response.status).toBe(201);
    expect(statsUpdates).toEqual(["seller-1"]);
  });

  it("never returns a phone number before an offer is accepted", async () => {
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });

    expect(created.status).toBe(201);
    expect(JSON.stringify(created.body)).not.toContain("+15550000001");
    expect(JSON.stringify(created.body)).not.toContain("+15550000002");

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
  });

  it("shares phones only with deal participants and audits each share", async () => {
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", "Bearer buyer-1:buyer")
      .send({
        sellerUserId: "seller-1",
        productName: "Handmade baskets",
        price: 250,
      });
    const offerId = created.body.id as string;

    const accepted = await request(app)
      .post(`/api/trade/deal/offers/${offerId}/accept`)
      .set("Authorization", "Bearer seller-1:seller");

    expect(accepted.status).toBe(200);
    expect(accepted.body.contactPhone).toBe("+15550000001");
    expect(JSON.stringify(accepted.body)).not.toContain("+15550000002");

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
        viewerUserId: "buyer-1",
        phoneOwnerUserId: "seller-1",
      },
    ]);
  });
});
