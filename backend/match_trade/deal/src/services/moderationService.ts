import { DealServiceError, type AuthenticatedUser } from "./dealService";

export type ReportTargetType =
  | "shop"
  | "user"
  | "listing"
  | "need"
  | "chat"
  | "message";
export type ReportStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "REJECTED";

export interface BehaviourSignals {
  highRiskMessages?: number;
  reportsAgainstTarget?: number;
  offersInShortWindow?: number;
  advanceMoneyRequests?: number;
}

export interface DealReportRecord {
  id: string;
  reporterUserId: string;
  idempotencyKey: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface DealFlagRecord {
  id: string;
  flagType: string;
  userId: string | null;
  targetType: string | null;
  targetId: string | null;
  signalCount: number;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface ModerationRepository {
  createReport(input: Omit<DealReportRecord, "id" | "status" | "createdAt" | "updatedAt">): Promise<DealReportRecord>;
  findReportByIdempotencyKey(userId: string, key: string): Promise<DealReportRecord | null>;
  countReportsAgainstTarget(targetType: ReportTargetType, targetId: string): Promise<number>;
  listReports(limit: number, cursor?: string): Promise<{ items: DealReportRecord[]; hasMore: boolean }>;
  updateReportStatus(id: string, status: ReportStatus): Promise<DealReportRecord | null>;
  createFlag(input: Omit<DealFlagRecord, "id" | "createdAt" | "resolvedAt">): Promise<DealFlagRecord>;
  listOpenFlags(limit: number, cursor?: string): Promise<{ items: DealFlagRecord[]; hasMore: boolean }>;
}

export interface ModerationService {
  createReport(
    actor: AuthenticatedUser,
    input: {
      targetType: ReportTargetType;
      targetId: string;
      reason: string;
      details?: string;
      idempotencyKey: string;
    },
  ): Promise<DealReportRecord>;
  listReports(actor: AuthenticatedUser, limit: number, cursor?: string): Promise<{ items: DealReportRecord[]; nextCursor: string | null }>;
  updateReport(actor: AuthenticatedUser, id: string, status: ReportStatus): Promise<DealReportRecord>;
  listFlags(actor: AuthenticatedUser, limit: number, cursor?: string): Promise<{ items: DealFlagRecord[]; nextCursor: string | null }>;
  evaluateAndStoreBehaviour(
    signals: BehaviourSignals,
    context: { userId?: string; targetType?: string; targetId?: string },
  ): Promise<string[]>;
}

export function evaluateBehaviour(signals: BehaviourSignals): string[] {
  const flags: string[] = [];
  if ((signals.highRiskMessages ?? 0) >= 3) {
    flags.push("several_high_risk_messages");
  }
  if ((signals.reportsAgainstTarget ?? 0) >= 3) {
    flags.push("many_reports_against_target");
  }
  if ((signals.offersInShortWindow ?? 0) >= 5) {
    flags.push("burst_of_offers");
  }
  if ((signals.advanceMoneyRequests ?? 0) >= 2) {
    flags.push("repeated_advance_money_requests");
  }
  return flags;
}

function assertAdmin(actor: AuthenticatedUser): void {
  if (actor.role !== "admin") {
    throw new DealServiceError(403, "FORBIDDEN", "Administrator access is required");
  }
}

export function createModerationService(
  repository: ModerationRepository,
): ModerationService {
  async function page<T extends { id: string }>(
    loader: (limit: number, cursor?: string) => Promise<{ items: T[]; hasMore: boolean }>,
    limit: number,
    cursor?: string,
  ) {
    const result = await loader(limit, cursor);
    return {
      items: result.items,
      nextCursor:
        result.hasMore && result.items.length > 0
          ? result.items[result.items.length - 1].id
          : null,
    };
  }

  return {
    async createReport(actor, input) {
      const key = input.idempotencyKey.trim();
      if (!key || key.length > 128) {
        throw new DealServiceError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide an Idempotency-Key header");
      }
      const existing = await repository.findReportByIdempotencyKey(actor.userId, key);
      if (existing) {
        if (
          existing.targetType !== input.targetType ||
          existing.targetId !== input.targetId ||
          existing.reason !== input.reason.trim() ||
          existing.details !== (input.details?.trim() || null)
        ) {
          throw new DealServiceError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency-Key was already used for a different report",
          );
        }
        return existing;
      }
      const report = await repository.createReport({
        reporterUserId: actor.userId,
        idempotencyKey: key,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason.trim(),
        details: input.details?.trim() || null,
      });
      const reportCount = await repository.countReportsAgainstTarget(
        input.targetType,
        input.targetId,
      );
      await this.evaluateAndStoreBehaviour(
        { reportsAgainstTarget: reportCount },
        {
          userId: actor.userId,
          targetType: input.targetType,
          targetId: input.targetId,
        },
      );
      return report;
    },

    async listReports(actor, limit, cursor) {
      assertAdmin(actor);
      return page(repository.listReports.bind(repository), limit, cursor);
    },

    async updateReport(actor, id, status) {
      assertAdmin(actor);
      const report = await repository.updateReportStatus(id, status);
      if (!report) throw new DealServiceError(404, "REPORT_NOT_FOUND", "Report not found");
      return report;
    },

    async listFlags(actor, limit, cursor) {
      assertAdmin(actor);
      return page(repository.listOpenFlags.bind(repository), limit, cursor);
    },

    async evaluateAndStoreBehaviour(signals, context) {
      const flags = evaluateBehaviour(signals);
      const counts: Record<string, number | undefined> = {
        several_high_risk_messages: signals.highRiskMessages,
        many_reports_against_target: signals.reportsAgainstTarget,
        burst_of_offers: signals.offersInShortWindow,
        repeated_advance_money_requests: signals.advanceMoneyRequests,
      };
      for (const flagType of flags) {
        await repository.createFlag({
          flagType,
          userId: context.userId ?? null,
          targetType: context.targetType ?? null,
          targetId: context.targetId ?? null,
          signalCount: counts[flagType] ?? 0,
        });
      }
      return flags;
    },
  };
}
