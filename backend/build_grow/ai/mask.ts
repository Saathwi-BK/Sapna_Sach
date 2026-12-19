// Removes personal data from text before it reaches a model or the shared table.
export function maskPersonalData(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w.-]+/g, '[contact hidden]')                       // email and UPI ID
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[id hidden]')                      // PAN
    .replace(/(?<!\p{Nd})\p{Nd}{4}[ -]?\p{Nd}{4}[ -]?\p{Nd}{4}(?!\p{Nd})/gu, '[id hidden]') // Aadhaar-like
    .replace(/(?<!\p{Nd})(?:\+?91[ -]?|0)?(?:\p{Nd}[ -]?){9}\p{Nd}(?!\p{Nd})/gu, '[phone hidden]');
}

export function maskDeep<T>(v: T): T {
  if (typeof v === 'string') return maskPersonalData(v) as T;
  if (Array.isArray(v)) return v.map(maskDeep) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, maskDeep(x)])) as T;
  return v;
}
