import { afterEach, describe, expect, it } from "vitest";
import {
  createDealService,
  type DealRepository,
  type OfferRecord,
} from "../src/services/dealService";
import { createSharedTableAdaptersFromEnv } from "../src/repositories/sharedTableAdapters";

const NEED = "11111111-2222-4333-8444-555555555555";
const buyer = { userId: "buyer-1", role: "buyer" as const };

function repo(): DealRepository & { offers: OfferRecord[] } {
  const offers: OfferRecord[] = [];
  return {
    offers,
    async createOffer(input) {
      const offer: OfferRecord = { ...input, id: `o${offers.length + 1}`, status: "PENDING", createdAt: new Date() };
      offers.push(offer);
      return offer;
    },
    async findOffer(id) { return offers.find((o) => o.id === id) ?? null; },
    async findOfferByIdempotencyKey(b, k) { return offers.find((o) => o.buyerUserId === b && o.idempotencyKey === k) ?? null; },
    async acceptPendingOffer() { return null; },
    async rejectPendingOffer() { return null; },
    async findDealByOfferId() { return null; },
    async createPhoneShareLog() {},
  };
}

const offer = { sellerUserId: "seller-1", productName: "50 laddoos", price: 1400 };

describe("offer linked to the buyer's Wanted request (Half A)", () => {
  it("stores needId when the request is the buyer's own", async () => {
    const r = repo();
    const service = createDealService(r, () => null, undefined, undefined, async () => ({ userId: "buyer-1" }));
    const created = await service.createOffer(buyer, { ...offer, needId: NEED });
    expect(created.needId).toBe(NEED);
    expect(r.offers[0]!.needId).toBe(NEED);
  });

  it("refuses someone else's request or one that does not exist", async () => {
    const other = createDealService(repo(), () => null, undefined, undefined, async () => ({ userId: "someone-else" }));
    await expect(other.createOffer(buyer, { ...offer, needId: NEED })).rejects.toMatchObject({ status: 400, code: "INVALID_NEED" });
    const missing = createDealService(repo(), () => null, undefined, undefined, async () => null);
    await expect(missing.createOffer(buyer, { ...offer, needId: NEED })).rejects.toMatchObject({ code: "INVALID_NEED" });
  });

  it("works without needId, as before", async () => {
    const created = await createDealService(repo(), () => null).createOffer(buyer, offer);
    expect(created.needId).toBeNull();
  });

  it("treats a reused Idempotency-Key with a different needId as a different offer", async () => {
    const r = repo();
    const service = createDealService(r, () => null, undefined, undefined, async () => ({ userId: "buyer-1" }));
    await service.createOffer(buyer, { ...offer, needId: NEED, idempotencyKey: "k1" });
    await expect(service.createOffer(buyer, { ...offer, idempotencyKey: "k1" })).rejects.toMatchObject({ status: 409 });
  });
});

describe("USE_SHARED_TABLES default", () => {
  const saved = { flag: process.env.USE_SHARED_TABLES, env: process.env.NODE_ENV };
  afterEach(() => {
    process.env.USE_SHARED_TABLES = saved.flag;
    if (saved.flag === undefined) delete process.env.USE_SHARED_TABLES;
    process.env.NODE_ENV = saved.env;
  });
  const fakePrisma = {} as never;

  it("is on in production when not set, and can be switched off", () => {
    delete process.env.USE_SHARED_TABLES;
    process.env.NODE_ENV = "production";
    expect(createSharedTableAdaptersFromEnv(fakePrisma)).toBeDefined();
    process.env.USE_SHARED_TABLES = "false";
    expect(createSharedTableAdaptersFromEnv(fakePrisma)).toBeUndefined();
  });
  it("is off for local work unless switched on", () => {
    delete process.env.USE_SHARED_TABLES;
    process.env.NODE_ENV = "development";
    expect(createSharedTableAdaptersFromEnv(fakePrisma)).toBeUndefined();
    process.env.USE_SHARED_TABLES = "true";
    expect(createSharedTableAdaptersFromEnv(fakePrisma)).toBeDefined();
  });
});
