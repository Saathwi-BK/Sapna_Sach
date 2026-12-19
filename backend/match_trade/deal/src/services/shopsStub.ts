import type { VerificationLevel } from "./verification";

export interface ShopsVerificationStub {
  getVerificationLevel(shopId: string): Promise<VerificationLevel | null>;
}

export function createShopsVerificationStub(
  levels: Record<string, VerificationLevel> = {},
): ShopsVerificationStub {
  return {
    async getVerificationLevel(shopId) {
      return levels[shopId] ?? 0;
    },
  };
}
