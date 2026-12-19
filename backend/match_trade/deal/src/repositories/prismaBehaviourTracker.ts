import { PrismaClient } from "@prisma/client";
import { evaluateBehaviour, type BehaviourSignals } from "../services/moderationService";

export async function recordUserBehaviour(
  prisma: PrismaClient,
  userId: string,
  target?: { targetType: string; targetId: string },
): Promise<void> {
  const since24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const since10Minutes = new Date(Date.now() - 10 * 60 * 1000);
  const [highRiskMessages, advanceMoneyRequests, offersInShortWindow, reportsAgainstTarget] =
    await Promise.all([
      prisma.dealRiskFlag.count({
        where: { actorUserId: userId, risk: "HIGH", createdAt: { gte: since24Hours } },
      }),
      prisma.dealRiskFlag.count({
        where: {
          actorUserId: userId,
          reasons: { has: "advance_payment" },
          createdAt: { gte: since24Hours },
        },
      }),
      prisma.dealOffer.count({
        where: { buyerUserId: userId, createdAt: { gte: since10Minutes } },
      }),
      target
        ? prisma.dealReport.count({
            where: { targetType: target.targetType, targetId: target.targetId },
          })
        : Promise.resolve(0),
    ]);

  const signals: BehaviourSignals = {
    highRiskMessages,
    advanceMoneyRequests,
    offersInShortWindow,
    reportsAgainstTarget,
  };
  const flags = evaluateBehaviour(signals);
  for (const flagType of flags) {
    const alreadyOpen = await prisma.dealFlag.findFirst({
      where: {
        flagType,
        userId,
        targetType: target?.targetType,
        targetId: target?.targetId,
        resolvedAt: null,
        createdAt: { gte: since24Hours },
      },
      select: { id: true },
    });
    if (alreadyOpen) continue;

    const signalCount = ({
      several_high_risk_messages: highRiskMessages,
      many_reports_against_target: reportsAgainstTarget,
      burst_of_offers: offersInShortWindow,
      repeated_advance_money_requests: advanceMoneyRequests,
    }[flagType] ?? 0);
    await prisma.dealFlag.create({
      data: {
        flagType,
        userId,
        targetType: target?.targetType,
        targetId: target?.targetId,
        signalCount,
      },
    });
  }
}
