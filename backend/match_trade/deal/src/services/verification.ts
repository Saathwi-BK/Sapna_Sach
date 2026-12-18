/**
 * Shop verification level, as defined by Part 2: a whole number from 0 to 4.
 * 0 = nothing verified, 4 = fully verified.
 *
 * The labels below are plain-language placeholders. Update them if Part 2
 * defines different meanings for levels 1 to 3.
 */
export type VerificationLevel = 0 | 1 | 2 | 3 | 4;

export const MAX_VERIFICATION_LEVEL = 4;

const LEGACY_WORDS: Record<string, VerificationLevel> = {
  UNVERIFIED: 0,
  VERIFIED: 4,
};

/**
 * Reads a verification level from a database or stub value.
 * Accepts the integers 0 to 4 (as number, bigint or numeric text) and the
 * two older words UNVERIFIED and VERIFIED. Anything else returns null.
 */
export function parseVerificationLevel(value: unknown): VerificationLevel | null {
  let numeric: number;
  if (typeof value === "number") {
    numeric = value;
  } else if (typeof value === "bigint") {
    numeric = Number(value);
  } else if (typeof value === "string") {
    const text = value.trim().toUpperCase();
    if (text in LEGACY_WORDS) return LEGACY_WORDS[text];
    if (!/^\d+$/.test(text)) return null;
    numeric = Number(text);
  } else {
    return null;
  }
  if (!Number.isInteger(numeric) || numeric < 0 || numeric > MAX_VERIFICATION_LEVEL) {
    return null;
  }
  return numeric as VerificationLevel;
}

export function verificationLabel(level: VerificationLevel | null): string {
  switch (level) {
    case null:
      return "unknown";
    case 0:
      return "not verified";
    case 1:
      return "just started verification";
    case 2:
      return "partly verified";
    case 3:
      return "mostly verified";
    case 4:
      return "fully verified";
  }
}

/** Score between 0 and 1 used when ranking supplier quotes. */
export function verificationScore(level: VerificationLevel | null): number {
  return level === null ? 0 : level / MAX_VERIFICATION_LEVEL;
}
