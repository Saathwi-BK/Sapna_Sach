import {
  DealServiceError,
  hasUserRole,
  type AuthenticatedUser,
} from "./dealService";
import {
  verificationLabel,
  verificationScore,
  type VerificationLevel,
} from "./verification";

export type B2BRequestStatus = "OPEN" | "CLOSED";
export type QuoteStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface B2BRequestRecord {
  id: string;
  requesterUserId: string;
  idempotencyKey: string;
  category: string;
  item: string;
  quantity: string;
  neededBy: string;
  area: string;
  budget: string | null;
  status: B2BRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuoteRecord {
  id: string;
  requestId: string;
  sellerUserId: string;
  supplierShopId: string;
  idempotencyKey: string;
  price: string;
  deliveryDate: string;
  notes: string | null;
  status: QuoteStatus;
  createdAt: Date;
}

export interface QuoteForShortlist {
  id: string;
  supplierShopId: string;
  price: number;
  deliveryDate: string;
  ratingAvg: number;
  responseTimeAvg: number | null;
  verificationLevel: VerificationLevel;
}

export interface B2BRequestSummary {
  neededBy: string;
  budget: number | null;
}

export interface ExtractedB2BRequest {
  category: string;
  item: string | null;
  quantity: string | null;
  neededBy: string | null;
  area: string | null;
  budget: number | null;
}

export interface QuoteShortlistEntry {
  quote: QuoteForShortlist;
  score: number;
  explanation: string;
}

export interface B2BRepository {
  createRequest(input: Omit<B2BRequestRecord, "id" | "status" | "createdAt" | "updatedAt">): Promise<B2BRequestRecord>;
  findRequestByIdempotencyKey(userId: string, key: string): Promise<B2BRequestRecord | null>;
  findRequest(id: string): Promise<B2BRequestRecord | null>;
  listRequests(limit: number, cursor?: string): Promise<{ items: B2BRequestRecord[]; hasMore: boolean }>;
  createQuote(input: Omit<QuoteRecord, "id" | "status" | "createdAt">): Promise<QuoteRecord>;
  findQuoteByIdempotencyKey(userId: string, key: string): Promise<QuoteRecord | null>;
  findQuote(id: string): Promise<QuoteRecord | null>;
  hasQuoteFromSeller(requestId: string, sellerUserId: string): Promise<boolean>;
  listQuotes(requestId: string, limit: number, cursor?: string): Promise<{ items: QuoteRecord[]; hasMore: boolean }>;
  getSupplierStats(shopId: string): Promise<{ ratingAvg: number; responseTimeAvg: number | null }>;
  acceptQuote(
    quoteId: string,
    requesterUserId: string,
    idempotencyKey: string,
  ): Promise<{ dealId: string; buyerUserId: string; sellerUserId: string } | null>;
  createPhoneShareLog(input: { dealId: string; viewerUserId: string; phoneOwnerUserId: string }): Promise<void>;
}

export interface B2BService {
  createRequest(actor: AuthenticatedUser, input: Omit<ExtractedB2BRequest, "budget"> & {
    item: string;
    quantity: string;
    neededBy: string;
    area: string;
    budget?: number;
    category: string;
    idempotencyKey: string;
  }): Promise<B2BRequestRecord>;
  listRequests(limit: number, cursor?: string): Promise<{ items: B2BRequestRecord[]; nextCursor: string | null }>;
  createQuote(actor: AuthenticatedUser, requestId: string, input: {
    supplierShopId: string;
    price: number;
    deliveryDate: string;
    notes?: string;
    idempotencyKey: string;
  }): Promise<QuoteRecord>;
  listQuotes(actor: AuthenticatedUser, requestId: string, limit: number, cursor?: string): Promise<{ items: QuoteRecord[]; nextCursor: string | null }>;
  shortlist(
    actor: AuthenticatedUser,
    requestId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ items: QuoteShortlistEntry[]; nextCursor: string | null }>;
  acceptQuote(actor: AuthenticatedUser, quoteId: string, idempotencyKey: string): Promise<{ dealId: string; contactPhone: string | null }>;
}

export function extractB2BRequest(text: string): ExtractedB2BRequest {
  const quantityMatch = text.match(/\b(\d+(?:\.\d+)?)\s+([a-z][a-z -]*?)(?=\s+\b(?:by|before|in|around)\b|[,;.!?]|$)/i);
  const item = quantityMatch?.[2]?.trim() ?? null;
  const neededBy = text.match(/\b(?:by|before|needed by)\s+([a-z0-9 -]{2,40})(?=[,;.!?]|$)/i)?.[1]?.trim() ?? null;
  const area = text.match(/\b(?:in|around|near)\s+([a-z][a-z -]{1,60})(?=[,;.!?]|$)/i)?.[1]?.trim() ?? null;
  const budgetMatch = text.match(/\b(?:budget|under|upto|up to)\s*(?:₹|rs\.?\s*)?(\d+(?:\.\d{1,2})?)/i);
  const normalizedItem = item?.toLowerCase() ?? "";
  const category = /\bgift/.test(normalizedItem)
    ? "gifts"
    : /\bfood|snack|meal/.test(normalizedItem)
      ? "food"
      : /\bcloth|fabric|garment/.test(normalizedItem)
        ? "clothing"
        : "general";
  return {
    category,
    item,
    quantity: quantityMatch?.[1] ?? null,
    neededBy,
    area,
    budget: budgetMatch ? Number(budgetMatch[1]) : null,
  };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function deliveryScore(requested: string, offered: string): number {
  const requestDate = Date.parse(requested);
  const offerDate = Date.parse(offered);
  if (!Number.isNaN(requestDate) && !Number.isNaN(offerDate)) {
    return offerDate <= requestDate ? 1 : 0;
  }
  return requested.toLowerCase() === offered.toLowerCase() ? 1 : 0.5;
}

export function shortlistQuotes(
  request: B2BRequestSummary,
  quotes: QuoteForShortlist[],
): QuoteShortlistEntry[] {
  const prices = quotes.map(({ price }) => price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  return quotes
    .map((quote) => {
      const priceScore = request.budget !== null
        ? clamp((request.budget - quote.price) / Math.max(request.budget, 1))
        : maxPrice === minPrice
          ? 1
          : clamp((maxPrice - quote.price) / (maxPrice - minPrice));
      const delivery = deliveryScore(request.neededBy, quote.deliveryDate);
      const rating = clamp(quote.ratingAvg / 5);
      const response = quote.responseTimeAvg === null
        ? 0.5
        : clamp(1 / (1 + quote.responseTimeAvg / 60));
      const verification = verificationScore(quote.verificationLevel);
      const score =
        priceScore * 0.35 +
        delivery * 0.25 +
        rating * 0.2 +
        response * 0.1 +
        verification * 0.1;
      return {
        quote,
        score,
        explanation: `Ranked by price (${quote.price}), delivery fit, supplier rating (${quote.ratingAvg.toFixed(1)}), response time (${quote.responseTimeAvg === null ? "unknown" : `${quote.responseTimeAvg} min`}), and shop verification (${verificationLabel(quote.verificationLevel)}, level ${quote.verificationLevel} of 4).`,
      };
    })
    .sort((left, right) => right.score - left.score || left.quote.id.localeCompare(right.quote.id));
}

export function createB2BService(
  repository: B2BRepository,
  getContactPhone: (userId: string) => string | null | Promise<string | null>,
  getVerificationLevel: (shopId: string) => Promise<VerificationLevel | null>,
): B2BService {
  async function page<T extends { id: string }>(
    loader: (limit: number, cursor?: string) => Promise<{ items: T[]; hasMore: boolean }>,
    limit: number,
    cursor?: string,
  ) {
    const result = await loader(limit, cursor);
    return {
      items: result.items,
      nextCursor: result.hasMore && result.items.length
        ? result.items[result.items.length - 1].id
        : null,
    };
  }

  return {
    async createRequest(actor, input) {
      if (!hasUserRole(actor, "buyer")) {
        throw new DealServiceError(403, "FORBIDDEN", "Only buyers can create B2B requests");
      }
      const key = input.idempotencyKey.trim();
      const item = input.item.trim();
      const quantity = input.quantity.trim();
      const neededBy = input.neededBy.trim();
      const area = input.area.trim();
      const category = input.category.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      if (!item || item.length > 300 || !quantity || quantity.length > 80 || !neededBy || neededBy.length > 80 || !area || area.length > 300 || !category || category.length > 120 || (input.budget !== undefined && (!Number.isFinite(input.budget) || input.budget < 0))) {
        throw new DealServiceError(400, "INVALID_B2B_REQUEST", "B2B request fields are invalid");
      }
      const existing = await repository.findRequestByIdempotencyKey(actor.userId, key);
      if (existing) {
        if (existing.item !== item || existing.quantity !== quantity || existing.neededBy !== neededBy || existing.area !== area || existing.category !== category) {
          throw new DealServiceError(409, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key was already used for a different request");
        }
        return existing;
      }
      return repository.createRequest({
        requesterUserId: actor.userId,
        idempotencyKey: key,
        category,
        item,
        quantity,
        neededBy,
        area,
        budget: input.budget?.toFixed(2) ?? null,
      });
    },

    async listRequests(limit, cursor) {
      return page(repository.listRequests.bind(repository), limit, cursor);
    },

    async createQuote(actor, requestId, input) {
      if (!hasUserRole(actor, "seller")) {
        throw new DealServiceError(403, "FORBIDDEN", "Only sellers can submit quotes");
      }
      const request = await repository.findRequest(requestId);
      if (!request) throw new DealServiceError(404, "B2B_REQUEST_NOT_FOUND", "B2B request not found");
      if (request.status !== "OPEN") throw new DealServiceError(409, "B2B_REQUEST_CLOSED", "This B2B request is closed");
      if (request.requesterUserId === actor.userId) throw new DealServiceError(403, "FORBIDDEN", "You cannot quote your own request");
      const key = input.idempotencyKey.trim();
      if (!key || key.length > 128 || !input.supplierShopId.trim() || !Number.isFinite(input.price) || input.price <= 0 || !input.deliveryDate.trim()) {
        throw new DealServiceError(400, "INVALID_QUOTE", "Quote fields are invalid");
      }
      const existing = await repository.findQuoteByIdempotencyKey(actor.userId, key);
      if (existing) {
        if (existing.requestId !== requestId || Number(existing.price) !== input.price) {
          throw new DealServiceError(409, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key was already used for a different quote");
        }
        return existing;
      }
      return repository.createQuote({
        requestId,
        sellerUserId: actor.userId,
        supplierShopId: input.supplierShopId.trim(),
        idempotencyKey: key,
        price: input.price.toFixed(2),
        deliveryDate: input.deliveryDate.trim(),
        notes: input.notes?.trim() || null,
      });
    },

    async listQuotes(actor, requestId, limit, cursor) {
      const request = await repository.findRequest(requestId);
      if (!request) throw new DealServiceError(404, "B2B_REQUEST_NOT_FOUND", "B2B request not found");
      const pageResult = await page(repository.listQuotes.bind(repository, requestId), limit, cursor);
      if (
        actor.userId !== request.requesterUserId &&
        !(await repository.hasQuoteFromSeller(requestId, actor.userId))
      ) {
        throw new DealServiceError(403, "FORBIDDEN", "Only the requester and quoting suppliers can view these quotes");
      }
      return pageResult;
    },

    async shortlist(actor, requestId, limit, cursor) {
      const request = await repository.findRequest(requestId);
      if (!request) throw new DealServiceError(404, "B2B_REQUEST_NOT_FOUND", "B2B request not found");
      if (actor.userId !== request.requesterUserId) {
        throw new DealServiceError(403, "FORBIDDEN", "Only the request owner can view the quote shortlist");
      }
      const quotesPage = await repository.listQuotes(requestId, limit, cursor);
      const enriched = await Promise.all(quotesPage.items.map(async (quote) => {
        const [stats, verificationLevel] = await Promise.all([
          repository.getSupplierStats(quote.supplierShopId),
          getVerificationLevel(quote.supplierShopId),
        ]);
        return {
          id: quote.id,
          supplierShopId: quote.supplierShopId,
          price: Number(quote.price),
          deliveryDate: quote.deliveryDate,
          ratingAvg: stats.ratingAvg,
          responseTimeAvg: stats.responseTimeAvg,
          verificationLevel: verificationLevel ?? 0,
        };
      }));
      const items = shortlistQuotes(
        { neededBy: request.neededBy, budget: request.budget === null ? null : Number(request.budget) },
        enriched,
      );
      return {
        items,
        nextCursor:
          quotesPage.hasMore && quotesPage.items.length > 0
            ? quotesPage.items[quotesPage.items.length - 1].id
            : null,
      };
    },

    async acceptQuote(actor, quoteId, idempotencyKey) {
      const key = idempotencyKey.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      const quote = await repository.findQuote(quoteId);
      if (!quote) throw new DealServiceError(404, "QUOTE_NOT_FOUND", "Quote not found");
      const request = await repository.findRequest(quote.requestId);
      if (!request) throw new DealServiceError(404, "B2B_REQUEST_NOT_FOUND", "B2B request not found");
      if (!hasUserRole(actor, "buyer") || actor.userId !== request.requesterUserId) {
        throw new DealServiceError(403, "FORBIDDEN", "Only the B2B request owner can accept a quote");
      }
      const accepted = await repository.acceptQuote(quoteId, actor.userId, key);
      if (!accepted) throw new DealServiceError(409, "QUOTE_NOT_PENDING", "Only a pending quote can be accepted");
      const contactPhone = await getContactPhone(accepted.sellerUserId);
      if (contactPhone) {
        await repository.createPhoneShareLog({
          dealId: accepted.dealId,
          viewerUserId: accepted.buyerUserId,
          phoneOwnerUserId: accepted.sellerUserId,
        });
      }
      return { dealId: accepted.dealId, contactPhone };
    },
  };
}
