export type RiskLevel = "low" | "medium" | "high";
export type RiskReason =
  | "advance_payment"
  | "early_upi"
  | "off_app_link"
  | "pressure"
  | "early_phone";

export interface RiskAssessment {
  risk: RiskLevel;
  reasons: RiskReason[];
  warning: string | null;
}

export interface RiskFlagInput {
  targetType: "offer" | "message";
  targetId: string;
  actorUserId: string;
  risk: Exclude<RiskLevel, "low">;
  reasons: RiskReason[];
}

export interface StoredRiskFlag {
  risk: Exclude<RiskLevel, "low">;
  reasons: RiskReason[];
}

const riskRules: Array<{ reason: RiskReason; pattern: RegExp }> = [
  {
    reason: "advance_payment",
    pattern:
      /\b(?:advance\s+(?:payment|de|bhej\w*|pay)|pay\s+advance|send\s+money\s+first|pay\s+(?:me\s+)?first|money\s+first|pehle\s+(?:paise|paisa|payment|advance)\s+(?:bhej\w*|do|karo)|pahle\s+(?:paise|paisa|payment)\s+(?:bhej\w*|do|karo)|paise\s+bhejo\s+pehle)\b/i,
  },
  {
    reason: "early_upi",
    pattern:
      /\b(?:upi\s*(?:id|qr)?|qr\s*(?:code|scan)?|scan\s+(?:this|the)\s+qr)\b/i,
  },
  {
    reason: "off_app_link",
    pattern:
      /\b(?:https?:\/\/|www\.|whats?app|telegram|instagram|facebook|imo|outside\s+(?:this\s+)?app|off\s+app|app\s+ke\s+bahar|whatsapp\s+par)\b/i,
  },
  {
    reason: "pressure",
    pattern:
      /\b(?:hurry|urgent|right\s+now|only\s+today|last\s+chance|act\s+now|jaldi\s+karo|abhi\s+(?:nahi\s+toh|nahin\s+to)|abhi\s+kar|turant|fatafat)\b/i,
  },
  {
    reason: "early_phone",
    pattern:
      /(?<!\d)(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/,
  },
];
const knownRiskReasons = new Set<string>(
  riskRules.map(({ reason }) => reason),
);

export function parseRiskReasons(reasons: string[]): RiskReason[] {
  return reasons.filter((reason): reason is RiskReason =>
    knownRiskReasons.has(reason),
  );
}

export function detectRisk(text: string): RiskAssessment {
  const reasons = riskRules
    .filter(({ pattern }) => pattern.test(text))
    .map(({ reason }) => reason);
  if (reasons.length === 0) {
    return { risk: "low", reasons: [], warning: null };
  }

  const highRiskReasons = reasons.filter(
    (reason) => reason === "advance_payment" || reason === "early_upi",
  );
  const risk: RiskLevel =
    highRiskReasons.length > 0 && reasons.length > 1 ? "high" : "medium";

  return {
    risk,
    reasons,
    warning:
      risk === "high"
        ? "Pause and keep communication in the app. Do not send money or payment details before an accepted deal."
        : "Take care: keep communication in the app and do not share payment or contact details before an accepted deal.",
  };
}

export const safetyTips = [
  { key: "keep_chat_in_app", en: "Keep messages and links inside the app." },
  {
    key: "no_advance_payment",
    en: "Do not send money before you have agreed and accepted a deal.",
  },
  {
    key: "protect_payment_details",
    en: "Do not share a UPI ID or scan a QR code before a deal is accepted.",
  },
  {
    key: "protect_contact_details",
    en: "Share phone numbers only after an offer or quote is accepted.",
  },
  {
    key: "avoid_pressure",
    en: "Pause if someone pressures you to act immediately.",
  },
] as const;
