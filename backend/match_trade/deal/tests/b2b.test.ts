import { describe, expect, it } from "vitest";
import requestHttp from "supertest";
import { createApp } from "../src/app";
import {
  createB2BService,
  extractB2BRequest,
  shortlistQuotes,
  type B2BRepository,
  type B2BRequestRecord,
  type QuoteRecord,
  type B2BRequestSummary,
  type QuoteForShortlist,
} from "../src/services/b2bService";

class InMemoryB2BRepository implements B2BRepository {
  readonly requests = new Map<string, B2BRequestRecord>();
  readonly quotes = new Map<string, QuoteRecord>();
  readonly phoneShareLogs: Array<{ dealId: string; viewerUserId: string; phoneOwnerUserId: string }> = [];
  private quoteAccepted = false;

  async createRequest(input: Omit<B2BRequestRecord, "id" | "status" | "createdAt" | "updatedAt">) {
    const now = new Date();
    const item: B2BRequestRecord = {
      ...input,
      id: "00000000-0001-4000-8000-000000000001",
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
    };
    this.requests.set(item.id, item);
    return item;
  }

  async findRequestByIdempotencyKey(userId: string, key: string) {
    return [...this.requests.values()].find((item) => item.requesterUserId === userId && item.idempotencyKey === key) ?? null;
  }

  async findRequest(id: string) {
    return this.requests.get(id) ?? null;
  }

  async listRequests(limit: number, cursor?: string) {
    const values = [...this.requests.values()];
    const start = cursor ? values.findIndex((item) => item.id === cursor) + 1 : 0;
    const items = values.slice(start, start + limit + 1);
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async createQuote(input: Omit<QuoteRecord, "id" | "status" | "createdAt">) {
    const quote: QuoteRecord = {
      ...input,
      id: "00000000-0002-4000-8000-000000000001",
      status: "PENDING",
      createdAt: new Date(),
    };
    this.quotes.set(quote.id, quote);
    return quote;
  }

  async findQuoteByIdempotencyKey(userId: string, key: string) {
    return [...this.quotes.values()].find((item) => item.sellerUserId === userId && item.idempotencyKey === key) ?? null;
  }

  async findQuote(id: string) {
    return this.quotes.get(id) ?? null;
  }

  async hasQuoteFromSeller(requestId: string, sellerUserId: string) {
    return [...this.quotes.values()].some((item) => item.requestId === requestId && item.sellerUserId === sellerUserId);
  }

  async listQuotes(requestId: string, limit: number, cursor?: string) {
    const values = [...this.quotes.values()].filter((item) => item.requestId === requestId);
    const start = cursor ? values.findIndex((item) => item.id === cursor) + 1 : 0;
    const items = values.slice(start, start + limit + 1);
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async getSupplierStats() {
    return { ratingAvg: 4.5, responseTimeAvg: 30 };
  }

  async acceptQuote(quoteId: string, requesterUserId: string, idempotencyKey: string) {
    const quote = this.quotes.get(quoteId);
    if (!quote || quote.status !== "PENDING") return null;
    const req = this.requests.get(quote.requestId);
    if (!req || req.requesterUserId !== requesterUserId) return null;
    this.quoteAccepted = true;
    quote.status = "ACCEPTED";
    return {
      dealId: "00000000-0003-4000-8000-000000000001",
      buyerUserId: requesterUserId,
      sellerUserId: quote.sellerUserId,
    };
  }

  async createPhoneShareLog(input: { dealId: string; viewerUserId: string; phoneOwnerUserId: string }) {
    this.phoneShareLogs.push(input);
  }

  isAccepted() {
    return this.quoteAccepted;
  }
}

describe("B2B request and quote helpers", () => {
  it("extracts quantity, item, and needed-by date from a short request", () => {
    expect(extractB2BRequest("50 gift boxes by Friday")).toMatchObject({
      item: "gift boxes",
      quantity: "50",
      neededBy: "Friday",
    });
  });

  it("ranks quotes by multiple trust and delivery factors and explains each result", () => {
    const request: B2BRequestSummary = {
      neededBy: "2027-01-30",
      budget: 1200,
    };
    const quotes: QuoteForShortlist[] = [
      {
        id: "quote-slower",
        supplierShopId: "shop-a",
        price: 800,
        deliveryDate: "2027-02-02",
        ratingAvg: 4.9,
        responseTimeAvg: 180,
        verificationLevel: "UNVERIFIED",
      },
      {
        id: "quote-trusted",
        supplierShopId: "shop-b",
        price: 950,
        deliveryDate: "2027-01-28",
        ratingAvg: 4.5,
        responseTimeAvg: 30,
        verificationLevel: "VERIFIED",
      },
    ];
    const result = shortlistQuotes(request, quotes);
    expect(result[0].quote.id).toBe("quote-trusted");
    expect(result[0].explanation).toContain("delivery");
    expect(result[0].explanation).toContain("verification");
  });

  it("does not expose phone details in requests or quotes before quote acceptance", async () => {
    const repository = new InMemoryB2BRepository();
    const b2b = createB2BService(
      repository,
      () => "+919876543210",
      async () => "VERIFIED",
    );
    const app = createApp(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      b2b,
    );

    const b2bRequest = await requestHttp(app)
      .post("/api/trade/deal/b2b/requests")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "b2b-request-1")
      .send({
        category: "gifts",
        item: "gift boxes",
        quantity: "50",
        neededBy: "Friday",
        area: "Mysuru",
        budget: 1200,
      });
    expect(b2bRequest.status).toBe(201);
    expect(JSON.stringify(b2bRequest.body)).not.toContain("9876543210");

    const quote = await requestHttp(app)
      .post(`/api/trade/deal/b2b/requests/${b2bRequest.body.id}/quotes`)
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "b2b-quote-1")
      .send({
        supplierShopId: "shop-1",
        price: 1000,
        deliveryDate: "Friday",
      });
    expect(quote.status).toBe(201);
    expect(JSON.stringify(quote.body)).not.toContain("9876543210");

    const quotes = await requestHttp(app)
      .get(`/api/trade/deal/b2b/requests/${b2bRequest.body.id}/quotes`)
      .set("Authorization", "Bearer buyer-1:buyer");
    expect(JSON.stringify(quotes.body)).not.toContain("9876543210");
    expect(repository.isAccepted()).toBe(false);

    const accepted = await requestHttp(app)
      .post(`/api/trade/deal/b2b/quotes/${quote.body.id}/accept`)
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "b2b-accept-1");
    expect(accepted.status).toBe(200);
    expect(accepted.body.contactPhone).toBe("+919876543210");
    expect(repository.phoneShareLogs).toHaveLength(1);
  });
});
