import { PrismaClient } from "@prisma/client";
import { prismaClient } from "./prismaClient";
import type {
  DealFlagRecord,
  DealReportRecord,
  ModerationRepository,
  ReportStatus,
  ReportTargetType,
} from "../services/moderationService";
import { createModerationService } from "../services/moderationService";
import { recordUserBehaviour } from "./prismaBehaviourTracker";

function reportTarget(value: string): ReportTargetType {
  switch (value) {
    case "shop":
    case "user":
    case "listing":
    case "need":
    case "chat":
    case "message":
      return value;
    default:
      throw new Error("Stored report has an invalid target type");
  }
}

function toReportRecord(
  report: Awaited<ReturnType<PrismaClient["dealReport"]["findUnique"]>>,
): DealReportRecord | null {
  if (!report) return null;
  return { ...report, targetType: reportTarget(report.targetType) };
}

export class PrismaModerationRepository implements ModerationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createReport(
    input: Omit<DealReportRecord, "id" | "status" | "createdAt" | "updatedAt">,
  ): Promise<DealReportRecord> {
    const report = await this.prisma.dealReport.create({ data: input });
    await recordUserBehaviour(this.prisma, input.reporterUserId, {
      targetType: input.targetType,
      targetId: input.targetId,
    });
    return { ...report, targetType: reportTarget(report.targetType) };
  }

  async findReportByIdempotencyKey(userId: string, key: string) {
    const report = await this.prisma.dealReport.findUnique({
      where: { reporterUserId_idempotencyKey: { reporterUserId: userId, idempotencyKey: key } },
    });
    return toReportRecord(report);
  }

  async countReportsAgainstTarget(targetType: ReportTargetType, targetId: string) {
    return this.prisma.dealReport.count({ where: { targetType, targetId } });
  }

  async listReports(limit: number, cursor?: string) {
    const items = await this.prisma.dealReport.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return {
      items: items.slice(0, limit).map((report) => ({
        ...report,
        targetType: reportTarget(report.targetType),
      })),
      hasMore: items.length > limit,
    };
  }

  async updateReportStatus(id: string, status: ReportStatus) {
    const updated = await this.prisma.dealReport.updateMany({
      where: { id },
      data: { status },
    });
    if (updated.count !== 1) return null;
    return toReportRecord(await this.prisma.dealReport.findUnique({ where: { id } }));
  }

  async createFlag(
    input: Omit<DealFlagRecord, "id" | "createdAt" | "resolvedAt">,
  ): Promise<DealFlagRecord> {
    const alreadyOpen = await this.prisma.dealFlag.findFirst({
      where: {
        ...input,
        resolvedAt: null,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    if (alreadyOpen) return alreadyOpen;
    return this.prisma.dealFlag.create({ data: input });
  }

  async listOpenFlags(limit: number, cursor?: string) {
    const items = await this.prisma.dealFlag.findMany({
      where: { resolvedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }
}

export function createPrismaModerationService() {
  const prisma = prismaClient;
  return createModerationService(new PrismaModerationRepository(prisma));
}

