import type { ShopStatsUpdater } from "./shopStatsService";
import type { NotificationSender } from "./notificationService";
import {
  detectRisk,
  type RiskFlagInput,
  type RiskAssessment,
  type StoredRiskFlag,
} from "./safetyService";

export type DealOfferStatus = "PENDING" | "ACCEPTED" | "REJECTED";
export type UserRole = "buyer" | "seller" | "both" | "admin";

export function hasUserRole(
  actor: AuthenticatedUser,
  role: UserRole,
): boolean {
  return (
    actor.role === role ||
    (actor.role === "both" && (role === "buyer" || role === "seller"))
  );
}

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

export interface CreateOfferInput {
  sellerUserId: string;
  productName: string;
  price: number;
  currency?: string;
  idempotencyKey?: string;
  /** Optional: the buyer's own request (Half A find_needs.id) this offer is for. */
  needId?: string;
}

export interface OfferRecord {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
  productName: string;
  price: string;
  currency: string;
  idempotencyKey?: string | null;
  needId?: string | null;
  status: DealOfferStatus;
  createdAt: Date;
}

export interface DealRecord {
  id: string;
  offerId: string;
  buyerUserId: string;
  sellerUserId: string;
  acceptedAt: Date;
  acceptanceIdempotencyKey?: string | null;
}

export interface DealRepository {
  createOffer(
    input: Omit<OfferRecord, "id" | "status" | "createdAt">,
  ): Promise<OfferRecord>;
  findOffer(offerId: string): Promise<OfferRecord | null>;
  findOfferByIdempotencyKey(
    buyerUserId: string,
    key: string,
  ): Promise<OfferRecord | null>;
  acceptPendingOffer(
    offerId: string,
    idempotencyKey: string,
  ): Promise<DealRecord | null>;
  rejectPendingOffer(offerId: string): Promise<OfferRecord | null>;
  findDealByOfferId(offerId: string): Promise<DealRecord | null>;
  createPhoneShareLog(entry: {
    dealId: string;
    viewerUserId: string;
    phoneOwnerUserId: string;
  }): Promise<void>;
  createRiskFlag?(input: RiskFlagInput): Promise<void>;
  findRiskFlag?(
    targetType: "offer" | "message",
    targetId: string,
  ): Promise<StoredRiskFlag | null>;
}

export type OfferWithSafetyWarning = OfferRecord & {
  warning: string | null;
};

export interface DealService {
  createOffer(
    actor: AuthenticatedUser,
    input: CreateOfferInput,
  ): Promise<OfferWithSafetyWarning>;
  getOffer(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<OfferWithSafetyWarning>;
  acceptOffer(
    offerId: string,
    actor: AuthenticatedUser,
    idempotencyKey: string,
  ): Promise<{ deal: DealRecord; contactPhone: string | null }>;
  rejectOffer(offerId: string, actor: AuthenticatedUser): Promise<OfferRecord>;
  getContact(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<{ contactPhone: string | null }>;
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

/**
 * Owner of a Half A request: undefined when shared tables are off (cannot check),
 * null when the request does not exist.
 */
export type NeedOwnerLookup = (needId: string) => Promise<{ userId: string } | null | undefined>;

// Returns null when the owner has not opted in to sharing a phone number.
export type ContactPhoneProvider = (
  userId: string,
) => string | null | Promise<string | null>;

export function createDealService(
  repository: DealRepository,
  getContactPhone: ContactPhoneProvider,
  statsUpdater?: ShopStatsUpdater,
  notifications?: NotificationSender,
  findNeedOwner?: NeedOwnerLookup,
): DealService {
  function warningForFlag(flag: StoredRiskFlag | null): string | null {
    if (!flag) return null;
    return flag.risk === "high"
      ? "Pause and keep communication in the app. Do not send money or payment details before an accepted deal."
      : "Take care: keep communication in the app and do not share payment or contact details before an accepted deal.";
  }

  async function withRiskWarning(offer: OfferRecord): Promise<OfferWithSafetyWarning> {
    const storedFlag = await repository.findRiskFlag?.("offer", offer.id) ?? null;
    return { ...offer, warning: warningForFlag(storedFlag) };
  }

  async function shareContact(
    deal: DealRecord,
    viewerUserId: string,
    phoneOwnerUserId: string,
  ) {
    const contactPhone = await getContactPhone(phoneOwnerUserId);
    // No opted-in number: share nothing and write no share log.
    if (!contactPhone) return { contactPhone: null };
    await repository.createPhoneShareLog({
      dealId: deal.id,
      viewerUserId,
      phoneOwnerUserId,
    });
    return { contactPhone };
  }

  return {
    async createOffer(actor, input) {
      if (!hasUserRole(actor, "buyer")) {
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

      if (input.needId !== undefined) {
        // An offer can only be linked to the buyer's own request, so a deal
        // closes the right request on the Wanted board.
        const owner = await findNeedOwner?.(input.needId);
        if (owner === null || (owner && owner.userId !== actor.userId)) {
          throw new DealServiceError(400, "INVALID_NEED", "needId must be one of your own requests");
        }
      }

      const idempotencyKey = input.idempotencyKey?.trim();
      if (idempotencyKey !== undefined) {
        if (!idempotencyKey || idempotencyKey.length > 128) {
          throw new DealServiceError(
            400,
            "INVALID_IDEMPOTENCY_KEY",
            "Idempotency-Key must contain 1 to 128 characters",
          );
        }
        const existing = await repository.findOfferByIdempotencyKey(
          actor.userId,
          idempotencyKey,
        );
        if (existing) {
          const sameRequest =
            existing.sellerUserId === input.sellerUserId &&
            existing.productName === input.productName.trim() &&
            Number(existing.price) === input.price &&
            existing.currency === (input.currency ?? "INR") &&
            (existing.needId ?? undefined) === input.needId;
          if (!sameRequest) {
            throw new DealServiceError(
              409,
              "IDEMPOTENCY_KEY_REUSED",
              "Idempotency-Key was already used for a different offer",
            );
          }
          if (notifications) {
            await notifications.notify(
              existing.sellerUserId,
              "NEW_OFFER",
              existing.id,
            );
          }
          return withRiskWarning(existing);
        }
      }

      const offer = await repository.createOffer({
        buyerUserId: actor.userId,
        sellerUserId: input.sellerUserId,
        productName: input.productName.trim(),
        price: input.price.toFixed(2),
        currency: input.currency ?? "INR",
        idempotencyKey: idempotencyKey ?? null,
        needId: input.needId ?? null,
      });
      const assessment = detectRisk(input.productName);
      if (assessment.risk !== "low" && repository.createRiskFlag) {
        await repository.createRiskFlag({
          targetType: "offer",
          targetId: offer.id,
          actorUserId: actor.userId,
          risk: assessment.risk,
          reasons: assessment.reasons,
        });
      }
      if (statsUpdater) {
        await statsUpdater.recalculateShopStats(offer.sellerUserId);
      }
      if (notifications) {
        await notifications.notify(offer.sellerUserId, "NEW_OFFER", offer.id);
      }
      return {
        ...offer,
        warning: assessment.warning,
      };
    },

    async getOffer(offerId, actor) {
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }
      if (actor.userId !== offer.buyerUserId && actor.userId !== offer.sellerUserId) {
        throw new DealServiceError(403, "FORBIDDEN", "Only offer participants can view this offer");
      }
      return withRiskWarning(offer);
    },

    async acceptOffer(offerId, actor, idempotencyKey) {
      const key = idempotencyKey.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(
          400,
          "IDEMPOTENCY_KEY_REQUIRED",
          "Provide an Idempotency-Key header",
        );
      }
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }
      if (!hasUserRole(actor, "seller") || offer.sellerUserId !== actor.userId) {
        throw new DealServiceError(
          403,
          "FORBIDDEN",
          "Only the offer's seller can accept it",
        );
      }
      if (offer.status === "ACCEPTED") {
        const existingDeal = await repository.findDealByOfferId(offerId);
        if (existingDeal?.acceptanceIdempotencyKey === key) {
          const contact = await shareContact(
            existingDeal,
            actor.userId,
            existingDeal.buyerUserId,
          );
          if (notifications) {
            await notifications.notify(
              existingDeal.buyerUserId,
              "OFFER_ACCEPTED",
              offerId,
            );
          }
          return { deal: existingDeal, ...contact };
        }
      }
      if (offer.status !== "PENDING") {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be accepted",
        );
      }

      const deal = await repository.acceptPendingOffer(offerId, key);
      if (!deal) {
        throw new DealServiceError(
          409,
          "OFFER_NOT_PENDING",
          "Only pending offers can be accepted",
        );
      }

      const contact = await shareContact(deal, actor.userId, deal.buyerUserId);
      if (notifications) {
        await notifications.notify(deal.buyerUserId, "OFFER_ACCEPTED", offerId);
      }
      return { deal, ...contact };
    },

    async rejectOffer(offerId, actor) {
      const offer = await repository.findOffer(offerId);
      if (!offer) {
        throw new DealServiceError(404, "OFFER_NOT_FOUND", "Offer not found");
      }
      if (!hasUserRole(actor, "seller") || offer.sellerUserId !== actor.userId) {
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
      if (notifications) {
        await notifications.notify(
          rejectedOffer.buyerUserId,
          "OFFER_REJECTED",
          offerId,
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
