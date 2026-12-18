// Feature 52: free offline checks of registration numbers (format and, for GST, the check digit).
// This catches typos and made-up numbers. It does NOT prove the business is registered:
// an admin still checks the document. No government portal is called.

export type DocType = 'gst' | 'udyam' | 'fssai' | 'licence';
export interface NumberCheck { checked: boolean; valid: boolean; normalised: string; reason: string }

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// GST state codes 01-38, plus 97 (other territory) and 99 (centre jurisdiction).
const validState = (s: string) => { const n = Number(s); return (n >= 1 && n <= 38) || n === 97 || n === 99; };

export function gstCheckDigit(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = ALPHABET.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return ALPHABET[(36 - (sum % 36)) % 36];
}

export function checkRegistrationNumber(docType: DocType, raw: string): NumberCheck {
  const n = raw.toUpperCase().replace(/[\s]/g, '');
  const result = (valid: boolean, reason: string): NumberCheck => ({ checked: true, valid, normalised: n, reason });
  switch (docType) {
    case 'gst':
      if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(n)) return result(false, 'A GST number has 15 characters, like 27AAPFU0939F1ZV');
      if (!validState(n.slice(0, 2))) return result(false, 'The first two digits are not a GST state code');
      if (gstCheckDigit(n.slice(0, 14)) !== n[14]) return result(false, 'The last character does not match. Please check for a typo');
      return result(true, 'Format and check digit are correct');
    case 'udyam':
      return /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(n)
        ? result(true, 'Format is correct')
        : result(false, 'A Udyam number looks like UDYAM-KA-01-0012345');
    case 'fssai':
      return /^[12]\d{13}$/.test(n)
        ? result(true, 'Format is correct')
        : result(false, 'An FSSAI number has 14 digits and starts with 1 or 2');
    default:
      return { checked: false, valid: true, normalised: n, reason: 'Licence numbers have no single format; a person checks them' };
  }
}
