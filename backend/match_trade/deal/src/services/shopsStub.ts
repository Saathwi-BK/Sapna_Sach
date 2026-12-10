export interface ShopsVerificationStub {
  getVerificationLevel(shopId: string): Promise<string | null>;
}

export function createShopsVerificationStub(
  levels: Record<string, string> = {},
): ShopsVerificationStub {
  return {
    async getVerificationLevel(shopId) {
      return levels[shopId] ?? "UNVERIFIED";
    },
  };
}
