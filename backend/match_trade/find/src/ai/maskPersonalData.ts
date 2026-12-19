/**
 * maskPersonalData (feature 70, privacy).
 * Phone numbers are shared only after a deal is accepted (Half B enforces that),
 * so anything that looks like contact info is hidden from text stored by Half A.
 */
export interface MaskResult {
  text: string;
  masked: Array<'phone' | 'email' | 'link'>;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const LINK = /\b(?:https?:\/\/)?(?:wa\.me|t\.me|chat\.whatsapp\.com|telegram\.me)\/\S+/gi;
// Runs of digits that may be split by spaces, dots or hyphens, optionally with a +country code.
const PHONE = /(?<![\w])\+?\d[\d\s().-]{7,}\d(?![\w])/g;

export function maskPersonalData(input: string): MaskResult {
  const masked = new Set<MaskResult['masked'][number]>();
  let text = input.replace(EMAIL, () => {
    masked.add('email');
    return '[email hidden]';
  });
  text = text.replace(LINK, () => {
    masked.add('link');
    return '[link hidden]';
  });
  text = text.replace(PHONE, (m) => {
    const digits = m.replace(/\D/g, '');
    if (digits.length < 10) return m; // too short to be a phone number (e.g. a price)
    masked.add('phone');
    return '[phone hidden]';
  });
  return { text, masked: [...masked] };
}
