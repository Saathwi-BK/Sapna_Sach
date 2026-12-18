import { DealServiceError, type AuthenticatedUser } from "./dealService";

export type DisputeStatus = "OPEN" | "IN_REVIEW" | "RESOLVED";

export interface DisputeRecord {
  id: string;
  dealId: string;
  openedByUserId: string;
  idempotencyKey: string;
  reason: string;
  status: DisputeStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface DisputeMessageRecord {
  id: string;
  disputeId: string;
  senderUserId: string;
  idempotencyKey: string;
  text: string;
  createdAt: Date;
}

export interface DisputeRepository {
  findDealParticipants(dealId: string): Promise<{ buyerUserId: string; sellerUserId: string } | null>;
  createDispute(input: Omit<DisputeRecord, "id" | "status" | "createdAt" | "updatedAt">): Promise<DisputeRecord>;
  findDisputeByIdempotencyKey(userId: string, key: string): Promise<DisputeRecord | null>;
  findDispute(id: string): Promise<DisputeRecord | null>;
  listMessages(disputeId: string, limit: number, cursor?: string): Promise<{ items: DisputeMessageRecord[]; hasMore: boolean }>;
  findMessageByIdempotencyKey(disputeId: string, userId: string, key: string): Promise<DisputeMessageRecord | null>;
  createMessage(input: Omit<DisputeMessageRecord, "id" | "createdAt">): Promise<DisputeMessageRecord>;
  updateStatus(id: string, status: DisputeStatus): Promise<DisputeRecord | null>;
}

export interface DisputeService {
  createDispute(
    actor: AuthenticatedUser,
    input: { dealId: string; reason: string; idempotencyKey: string },
  ): Promise<DisputeRecord>;
  getDispute(
    actor: AuthenticatedUser,
    id: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    dispute: DisputeRecord;
    messages: DisputeMessageRecord[];
    nextCursor: string | null;
    suggestedSolutions: string[];
  }>;
  sendMessage(
    actor: AuthenticatedUser,
    id: string,
    text: string,
    idempotencyKey: string,
  ): Promise<DisputeMessageRecord>;
  resolveDispute(actor: AuthenticatedUser, id: string): Promise<DisputeRecord>;
}

export function suggestSolution(history: string[]): string[] {
  const content = history.join(" ").toLowerCase();
  const suggestions = [
    "talk_it_through",
    "adjust_the_order",
    "replace_or_redo_the_work",
    "cancel_the_deal",
    "escalate_to_admin",
  ];
  if (!content.trim()) return ["talk_it_through", "escalate_to_admin"];
  if (/damag|quality|wrong|defect|redo|replace/.test(content)) {
    return [
      "replace_or_redo_the_work",
      "adjust_the_order",
      "talk_it_through",
      "cancel_the_deal",
      "escalate_to_admin",
    ];
  }
  return suggestions;
}

function isParticipant(
  participants: { buyerUserId: string; sellerUserId: string },
  userId: string,
): boolean {
  return participants.buyerUserId === userId || participants.sellerUserId === userId;
}

export function createDisputeService(repository: DisputeRepository): DisputeService {
  async function requireAccess(actor: AuthenticatedUser, disputeId: string) {
    const dispute = await repository.findDispute(disputeId);
    if (!dispute) {
      throw new DealServiceError(404, "DISPUTE_NOT_FOUND", "Dispute not found");
    }
    const participants = await repository.findDealParticipants(dispute.dealId);
    if (!participants || (actor.role !== "admin" && !isParticipant(participants, actor.userId))) {
      throw new DealServiceError(403, "FORBIDDEN", "Only deal participants and admins can access this dispute");
    }
    return { dispute, participants };
  }

  return {
    async createDispute(actor, input) {
      const reason = input.reason.trim();
      const key = input.idempotencyKey.trim();
      if (!reason || reason.length > 2000) {
        throw new DealServiceError(400, "INVALID_DISPUTE", "A reason up to 2000 characters is required");
      }
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      const existing = await repository.findDisputeByIdempotencyKey(actor.userId, key);
      if (existing) {
        if (existing.dealId !== input.dealId || existing.reason !== reason) {
          throw new DealServiceError(409, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key was already used for a different dispute");
        }
        return existing;
      }
      const participants = await repository.findDealParticipants(input.dealId);
      if (!participants) throw new DealServiceError(404, "DEAL_NOT_FOUND", "Deal not found");
      if (!isParticipant(participants, actor.userId)) {
        throw new DealServiceError(403, "FORBIDDEN", "Only deal participants can open a dispute");
      }
      return repository.createDispute({
        dealId: input.dealId,
        openedByUserId: actor.userId,
        idempotencyKey: key,
        reason,
      });
    },

    async getDispute(actor, id, limit, cursor) {
      const { dispute } = await requireAccess(actor, id);
      const page = await repository.listMessages(id, limit, cursor);
      const history = [dispute.reason, ...page.items.map(({ text }) => text)];
      return {
        dispute,
        messages: page.items,
        nextCursor:
          page.hasMore && page.items.length > 0
            ? page.items[page.items.length - 1].id
            : null,
        suggestedSolutions: suggestSolution(history),
      };
    },

    async sendMessage(actor, id, text, idempotencyKey) {
      const { dispute } = await requireAccess(actor, id);
      const cleanText = text.trim();
      const key = idempotencyKey.trim();
      if (!cleanText || cleanText.length > 2000) {
        throw new DealServiceError(400, "INVALID_MESSAGE", "Message must contain 1 to 2000 characters");
      }
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      if (dispute.status === "RESOLVED") {
        throw new DealServiceError(409, "DISPUTE_RESOLVED", "Resolved disputes cannot receive messages");
      }
      const existing = await repository.findMessageByIdempotencyKey(id, actor.userId, key);
      if (existing) return existing;
      return repository.createMessage({
        disputeId: id,
        senderUserId: actor.userId,
        idempotencyKey: key,
        text: cleanText,
      });
    },

    async resolveDispute(actor, id) {
      if (actor.role !== "admin") {
        throw new DealServiceError(403, "FORBIDDEN", "Administrator access is required");
      }
      const dispute = await repository.updateStatus(id, "RESOLVED");
      if (!dispute) throw new DealServiceError(404, "DISPUTE_NOT_FOUND", "Dispute not found");
      return dispute;
    },
  };
}
