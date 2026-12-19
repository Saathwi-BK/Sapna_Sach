// Honest AI guardrails applied to every model reply.
const PROMISE = /(guarantee[ds]?|assured|sure[- ]?shot|definitely|certainly)[^.!?।]{0,60}(income|earn\w*|profit\w*|sales|loan|approval)|you\s+will\s+(definitely\s+)?(earn|make)\b[^.!?।]*|(कमाई|आमदनी|मुनाफ़ा|मुनाफा)[^.!?।]{0,30}(पक्की|पक्का|गारंटी)|गारंटी[^.!?।]{0,30}(कमाई|आमदनी|मुनाफ़ा|मुनाफा)/gi;

const normalise = (u: string) => u.replace(/[).,;।]+$/, '').replace(/\/$/, '').toLowerCase();

// validateTrustedOnly: strips every link that is not on the trusted list.
export function validateTrustedOnly(text: string, trustedUrls: string[]): string {
  const ok = new Set(trustedUrls.map(normalise));
  return text.replace(/(https?:\/\/|www\.)[^\s<>"'\]]+|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(gov\.in|nic\.in|org\.in|co\.in|com|org|net|in)\b(\/[^\s<>"'\]]*)?/gi,
    m => ok.has(normalise(m)) ? m : '[link removed]');
}

export function cleanReply<T>(v: T, trustedUrls: string[] = []): T {
  if (typeof v === 'string') return validateTrustedOnly(v.replace(PROMISE, '[results are not guaranteed]'), trustedUrls) as T;
  if (Array.isArray(v)) return v.map(x => cleanReply(x, trustedUrls)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cleanReply(x, trustedUrls)])) as T;
  return v;
}
