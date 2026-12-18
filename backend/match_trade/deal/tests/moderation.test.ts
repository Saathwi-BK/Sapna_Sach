import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import {
  createModerationService,
  evaluateBehaviour,
  type DealFlagRecord,
  type DealReportRecord,
  type ModerationRepository,
  type ReportStatus,
  type ReportTargetType,
} from "../src/services/moderationService";

class InMemoryModerationRepository implements ModerationRepository {
  readonly reports: DealReportRecord[] = [];
  readonly flags: DealFlagRecord[] = [];

  async createReport(
    input: Omit<DealReportRecord, "id" | "status" | "createdAt" | "updatedAt">,
  ) {
    const now = new Date();
    const report: DealReportRecord = {
      ...input,
      id: `00000000-0000-4000-8000-${String(this.reports.length + 1).padStart(12, "0")}`,
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
    };
    this.reports.push(report);
    return report;
  }

  async findReportByIdempotencyKey(userId: string, key: string) {
    return this.reports.find(
      (report) => report.reporterUserId === userId && report.idempotencyKey === key,
    ) ?? null;
  }

  async countReportsAgainstTarget(targetType: ReportTargetType, targetId: string) {
    return this.reports.filter(
      (report) => report.targetType === targetType && report.targetId === targetId,
    ).length;
  }

  async listReports(limit: number, cursor?: string) {
    const start = cursor
      ? this.reports.findIndex((report) => report.id === cursor) + 1
      : 0;
    const items = this.reports.slice(start, start + limit + 1);
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async updateReportStatus(id: string, status: ReportStatus) {
    const report = this.reports.find((item) => item.id === id);
    if (!report) return null;
    report.status = status;
    return report;
  }

  async createFlag(input: Omit<DealFlagRecord, "id" | "createdAt" | "resolvedAt">) {
    const flag: DealFlagRecord = {
      ...input,
      id: `00000000-0001-4000-8000-${String(this.flags.length + 1).padStart(12, "0")}`,
      createdAt: new Date(),
      resolvedAt: null,
    };
    this.flags.push(flag);
    return flag;
  }

  async listOpenFlags(limit: number, cursor?: string) {
    const open = this.flags.filter((flag) => flag.resolvedAt === null);
    const start = cursor
      ? open.findIndex((flag) => flag.id === cursor) + 1
      : 0;
    const items = open.slice(start, start + limit + 1);
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }
}

describe("evaluateBehaviour", () => {
  it("flags repeated high-risk messages and advance-money requests", () => {
    expect(
      evaluateBehaviour({
        highRiskMessages: 3,
        advanceMoneyRequests: 2,
      }),
    ).toEqual(["several_high_risk_messages", "repeated_advance_money_requests"]);
  });

  it("flags many reports against one target and bursts of offers", () => {
    expect(
      evaluateBehaviour({
        reportsAgainstTarget: 3,
        offersInShortWindow: 5,
      }),
    ).toEqual(["many_reports_against_target", "burst_of_offers"]);
  });

  it("does not flag ordinary activity", () => {
    expect(
      evaluateBehaviour({
        highRiskMessages: 2,
        reportsAgainstTarget: 2,
        offersInShortWindow: 4,
        advanceMoneyRequests: 1,
      }),
    ).toEqual([]);
  });

  it("restricts report review to admins and stores report-threshold flags", async () => {
    const repository = new InMemoryModerationRepository();
    const service = createModerationService(repository);
    const app = createApp(undefined, undefined, undefined, undefined, service);
    const submit = (key: string) =>
      request(app)
        .post("/api/trade/deal/reports")
        .set("Authorization", "Bearer reporter:buyer")
        .set("Idempotency-Key", key)
        .send({
          targetType: "shop",
          targetId: "shop-1",
          reason: "unsafe",
        });

    expect((await submit("report-1")).status).toBe(201);
    expect((await submit("report-2")).status).toBe(201);
    expect((await submit("report-3")).status).toBe(201);
    expect(repository.flags[0].flagType).toBe("many_reports_against_target");

    const forbidden = await request(app)
      .get("/api/trade/deal/admin/reports")
      .set("Authorization", "Bearer reporter:buyer");
    expect(forbidden.status).toBe(403);

    const reviewed = await request(app)
      .get("/api/trade/deal/admin/reports?limit=2")
      .set("Authorization", "Bearer admin-1:admin");
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.items).toHaveLength(2);
    expect(reviewed.body.nextCursor).toBeTruthy();

    const updated = await request(app)
      .patch(`/api/trade/deal/admin/reports/${repository.reports[0].id}`)
      .set("Authorization", "Bearer admin-1:admin")
      .send({ status: "IN_REVIEW" });
    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe("IN_REVIEW");
  });
});
