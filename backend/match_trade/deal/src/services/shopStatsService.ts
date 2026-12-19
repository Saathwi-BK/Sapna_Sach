export interface ShopMessageEvent {
  conversationId: string;
  senderShopId: string;
  recipientShopId: string;
  createdAt: Date;
}

export interface ShopOfferEvent {
  createdAt: Date;
  respondedAt: Date | null;
}

export interface ShopStatsInput {
  messages: ShopMessageEvent[];
  offersReceived: ShopOfferEvent[];
  ratings: number[];
  reviewCount: number;
  dealsDone: number;
  lastActive: Date | null;
}

export interface ShopStatsRecord {
  shopId: string;
  responseTimeAvg: number | null;
  ratingAvg: number;
  reviewCount: number;
  dealsDone: number;
  offersReceived: number;
  lastActive: Date | null;
}

export interface ShopStatsRepository {
  loadShopStatsInput(shopId: string): Promise<ShopStatsInput>;
  saveShopStats(stats: ShopStatsRecord): Promise<ShopStatsRecord>;
}

export interface ShopStatsUpdater {
  recalculateShopStats(shopId: string): Promise<ShopStatsRecord>;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return (
    Math.round(
      (values.reduce((sum, value) => sum + value, 0) / values.length) * 100,
    ) / 100
  );
}

export function calculateShopStats(
  shopId: string,
  input: ShopStatsInput,
): ShopStatsRecord {
  const responseMinutes: number[] = [];
  const conversations = new Map<string, ShopMessageEvent[]>();
  for (const message of input.messages) {
    const events = conversations.get(message.conversationId) ?? [];
    events.push(message);
    conversations.set(message.conversationId, events);
  }

  for (const events of conversations.values()) {
    events.sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
    let waitingFor: string | null = null;
    let waitingSince: Date | null = null;
    for (const event of events) {
      if (waitingFor === event.senderShopId && waitingSince) {
        const elapsed = event.createdAt.getTime() - waitingSince.getTime();
        if (event.senderShopId === shopId && elapsed >= 0) {
          responseMinutes.push(elapsed / 60000);
        }
        waitingFor = event.recipientShopId;
        waitingSince = event.createdAt;
      } else if (waitingFor === null) {
        waitingFor = event.recipientShopId;
        waitingSince = event.createdAt;
      }
    }
  }

  for (const offer of input.offersReceived) {
    if (offer.respondedAt) {
      const elapsed = offer.respondedAt.getTime() - offer.createdAt.getTime();
      if (elapsed >= 0) responseMinutes.push(elapsed / 60000);
    }
  }

  return {
    shopId,
    responseTimeAvg: average(responseMinutes),
    ratingAvg: average(input.ratings) ?? 0,
    reviewCount: input.reviewCount,
    dealsDone: input.dealsDone,
    offersReceived: input.offersReceived.length,
    lastActive: input.lastActive,
  };
}

export function getResponseTimeLabel(responseTimeAvg: number | null): string {
  if (responseTimeAvg === null) return "No response-time data yet";
  if (responseTimeAvg <= 60) return "usually replies within 1 hour";
  return `usually replies within ${Math.ceil(responseTimeAvg / 60)} hours`;
}

export function createShopStatsService(
  repository: ShopStatsRepository,
): ShopStatsUpdater {
  return {
    async recalculateShopStats(shopId) {
      const input = await repository.loadShopStatsInput(shopId);
      return repository.saveShopStats(calculateShopStats(shopId, input));
    },
  };
}
