import type { ShopStatsUpdater } from "./shopStatsService";

export type DealOfferStatus = "PENDING" | "ACCEPTED" | "REJECTED";
export type UserRole = "buyer" | "seller";

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

export interface CreateOfferInput {
  sellerUserId: string;
  productName: string;
  price: number;
  currency?: string;
}

export interface OfferRecord {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
  productName: string;
  price: string;
  currency: string;
  status: DealOfferStatus;
  createdAt: Date;
}

export interface DealRecord {
  id: string;
  offerId: string;
  buyerUserId: string;
  sellerUserId: string;
  acceptedAt: Date;
}

export interface DealRepository {
  createOffer(
    input: Omit<OfferRecord, "id" | "status" | "createdAt">,
  ): Promise<OfferRecord>;
  findOffer(offerId: string): Promise<OfferRecord | null>;
  acceptPendingOffer(offerId: string): Promise<DealRecord | null>;
  rejectPendingOffer(offerId: string): Promise<OfferRecord | null>;
  findDealByOfferId(offerId: string): Promise<DealRecord | null>;
  createPhoneShareLog(entry: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }): Promise<void>;
}

export interface DealService {
  createOffer(
    actor: AuthenticatedUser,
    input: CreateOfferInput,
  ): Promise<OfferRecord>;
  acceptOffer(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<{ deal: DealRecord; contactPhone: string }>;
  rejectOffer(offerId: string, actor: AuthenticatedUser): Promise<OfferRecord>;
  getContact(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<{ contactPhone: string }>;
}

export class DealServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DealServiceError";
  }
}

type ContactPhoneProvider = (userId: string) => string | Promise<string>;

export function createDealService(
  repository: DealRepository,
  getContactPhone: ContactPhoneProvider,
  statsUpdater?: ShopStatsUpdater,
): DealService {
  async function shareContact(
    deal: DealRecord,
    viewerUserId: string,
    phoneOwnerUserId: string,
  ) {
    const contactPhone = await getContactPhone(phoneOwnerUserId);
    await repository.createPhoneShareLog({
      dealId: deal.id,
      viewerUserId,
      phoneOwnerUserId,
    });
    return { contactPhone };
  }

  return {
    async createOffer(actor, input) {
      if (actor.role !== "buyer") {
        throw new DealServiceError(
          403,
          "FORBIDDEN",
          "Only buyers can create offers",
        );
      }
      if (
        !input.sellerUserId.trim() ||
        input.sellerUserId === actor.userId ||
        !input.productName.trim() ||
        input.productName.trim().length > 160 ||
        !Number.isFinite(input.price) ||
        input.price <= 0 ||
        input.price > 9999999999.99 ||
        Math.round(input.price * 100) !== input.price * 100 ||
        (input.currency !== undefined && !/^[A-Z]{3}$/.test(input.currency))
      ) {
        throw new DealServiceError(
          400,
          "INVALID_OFFER",
          "Offer details are invalid",
        );
      }

      const offer = await repository.createOffer({
        buyerUserId: actor.userId,
        sellerUserId: input.sellerUserId,
        productName: input.productName.trim(),
        price: input.price.toFixed(2),
        currency: input.currency ?? "INR",
      });
      if (statsUpdater) {
        await statsUpdater.recalculateShopStats(offer.sellerUserId);
      }
      return offer;
    },

    async acceptOffer(offerId, actor) {
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }
      if (actor.role !== "seller" || offer.sellerUserId !== actor.userId) {
        throw new DealServiceError(
          403,
          "FORBIDDEN",
          "Only the offer's seller can accept it",
        );
      }
      if (offer.status !== "PENDING") {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be accepted",
        );
      }

      const deal = await repository.acceptPendingOffer(offerId);
      if (!deal) {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be accepted",
        );
      }

      const contact = await shareContact(deal, actor.userId, deal.buyerUserId);
      return { deal, ...contact };
    },

    async rejectOffer(offerId, actor) {
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }
      if (actor.role !== "seller" || offer.sellerUserId !== actor.userId) {
        throw new DealServiceError(
          403,
          "FORBIDDEN",
          "Only the offer's seller can reject it",
        );
      }
      if (offer.status !== "PENDING") {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be rejected",
        );
      }

      const rejectedOffer = await repository.rejectPendingOffer(offerId);
      if (!rejectedOffer) {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be rejected",
        );
      }
      return rejectedOffer;
    },

    async getContact(offerId, actor) {
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }

      const deal = await repository.findDealByOfferId(offerId);
      if (!deal || offer.status !== "ACCEPTED") {
        throw new DealServiceError(
          409,
          "DEAL_NOT_ACCEPTED",
          "Contact details are available after offer acceptance",
        );
      }
      if (
        actor.userId !== deal.buyerUserId &&
        actor.userId !== deal.sellerUserId
      ) {
        throw new DealServiceError(
          403,
          "FORBIDDEN",
          "Only deal participants can view contact details",
        );
      }

      const phoneOwnerUserId =
        actor.userId === deal.buyerUserId
          ? deal.sellerUserId
          : deal.buyerUserId;
      return shareContact(deal, actor.userId, phoneOwnerUserId);
    },
  };
}
