export interface WeeklyStats {
  offersReceived: number;
  offersSent: number;
  acceptanceRate: number;
  dealsDone: number;
  averageResponseTime: number | null;
  newReviews: number;
}

export interface ImpactEstimate {
  currency: string;
  amount: number;
  label: "estimate";
  percent: number;
}

export interface ImpactSummary {
  dealsDone: number;
  totalDealValue: Array<{ currency: string; amount: number }>;
  estimatedCommissionSaved: ImpactEstimate[];
}

export function followUpMessage(
  _order: { item?: string; contactPhone?: string },
  language: string,
): string {
  return language.toLowerCase().startsWith("hi")
    ? "Aapka deal kaisa raha? Kripya feedback dein."
    : "How did your completed deal go? Please share your feedback.";
}

export function writeInsights(
  stats: WeeklyStats,
  language: string,
): { summary: string; highlights: string[] } {
  const acceptance = Math.round(stats.acceptanceRate * 100);
  const summary = language.toLowerCase().startsWith("hi")
    ? `Is hafte ${stats.dealsDone} deals poore hue aur offer acceptance ${acceptance}% raha.`
    : `This week, ${stats.dealsDone} deals were completed with ${acceptance}% offer acceptance.`;
  const highlights = [
    `${stats.offersReceived} offers received`,
    `${stats.offersSent} offers sent`,
    `${acceptance}% offer acceptance`,
    `${stats.dealsDone} deals completed`,
    stats.averageResponseTime === null
      ? "No response-time data"
      : `${stats.averageResponseTime} min average response time`,
    `${stats.newReviews} new reviews`,
  ];
  return { summary, highlights };
}

export interface AnalyticsRepository {
  getWeeklyStats(userId: string, since: Date): Promise<WeeklyStats>;
  getImpact(userId: string): Promise<{ dealsDone: number; totalDealValue: Array<{ currency: string; amount: number }> }>;
}

export interface AnalyticsService {
  weekly(userId: string, now?: Date): Promise<WeeklyStats>;
  impact(userId: string): Promise<ImpactSummary>;
}

function getCommissionPercent(): number {
  const configured = process.env.COMMISSION_SAVED_PERCENT;
  if (configured === undefined || configured.trim() === "") return 10;
  const percent = Number(configured);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error("COMMISSION_SAVED_PERCENT must be a number from 0 to 100");
  }
  return percent;
}

export function createAnalyticsService(repository: AnalyticsRepository): AnalyticsService {
  return {
    async weekly(userId, now = new Date()) {
      return repository.getWeeklyStats(
        userId,
        new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      );
    },

    async impact(userId) {
      const impact = await repository.getImpact(userId);
      const percent = getCommissionPercent();
      return {
        ...impact,
        estimatedCommissionSaved: impact.totalDealValue.map(({ currency, amount }) => ({
          currency,
          amount: Math.round(amount * percent) / 100,
          label: "estimate" as const,
          percent,
        })),
      };
    },
  };
}

export interface FollowUpDeal {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
}

export interface FollowUpRepository {
  listDealsNeedingFollowUp(cutoff: Date, limit: number): Promise<FollowUpDeal[]>;
  markFollowUpSent(dealId: string, sentAt: Date): Promise<void>;
}

export async function runDealFollowUpJob(
  repository: FollowUpRepository,
  notifications: {
    notify(userId: string, type: "DEAL_FOLLOW_UP", relatedId?: string): Promise<unknown>;
  },
  now = new Date(),
): Promise<number> {
  const cutoff = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const deals = await repository.listDealsNeedingFollowUp(cutoff, 100);
  let notificationsSent = 0;
  for (const deal of deals) {
    for (const userId of new Set([deal.buyerUserId, deal.sellerUserId])) {
      await notifications.notify(userId, "DEAL_FOLLOW_UP", deal.id);
      notificationsSent += 1;
    }
    await repository.markFollowUpSent(deal.id, now);
  }
  return notificationsSent;
}
