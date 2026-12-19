export interface RotationCandidate {
  shopId: string;
  createdAt: Date;
  distanceM: number;
  impressions: number; // times shown this week
}

/** Small deterministic hash so a given week gives a stable, explainable shuffle. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * pickNewAndNearby (feature 19): picks shops launched within `windowDays`.
 * Shops shown less often this week score higher, so a few sellers do not always win;
 * a seeded jitter breaks ties without being random on every request.
 */
export function pickNewAndNearby(
  candidates: RotationCandidate[],
  opts: { weekKey: string; viewerKey: string; limit?: number; windowDays?: number; now?: Date },
): RotationCandidate[] {
  const now = (opts.now ?? new Date()).getTime();
  const windowMs = (opts.windowDays ?? 30) * 86_400_000;
  return candidates
    .filter((c) => now - c.createdAt.getTime() <= windowMs)
    .map((c) => ({
      c,
      s: 1 / (1 + c.impressions) + 0.2 * hash(`${opts.weekKey}:${opts.viewerKey}:${c.shopId}`) + 0.1 / (1 + c.distanceM / 1000),
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, opts.limit ?? 5)
    .map((x) => x.c);
}
