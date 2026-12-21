// Free internet search (Wikipedia, Google News feed) only finds English place names.
// A city saved as "बेंगलुरु" or "ಬೆಂಗಳೂರು" found nothing, so the user saw "Internet search is busy".
// englishPlace() turns a place name in any script into its English name: first from a fixed list,
// then (for other places) from OpenStreetMap's free place search, asked in English.

const UA = 'SapneSach/1.0 (small business helper app)';

const ALIASES: Record<string, string[]> = {
  Bengaluru: ['bangalore', 'बेंगलुरु', 'बेंगलूरु', 'बेंगलुरू', 'बैंगलोर', 'பெங்களூரு', 'பெங்களூர்', 'বেঙ্গালুরু', 'ব্যাঙ্গালোর', 'ಬೆಂಗಳೂರು'],
  Mysuru: ['mysore', 'मैसूरु', 'मैसूर', 'மைசூரு', 'மைசூர்', 'মাইসুরু', 'মহীশূর', 'ಮೈಸೂರು'],
  Chennai: ['madras', 'चेन्नई', 'சென்னை', 'চেন্নাই', 'ಚೆನ್ನೈ'],
  Jaipur: ['जयपुर', 'ஜெய்ப்பூர்', 'জয়পুর', 'ಜೈಪುರ'],
  Kolkata: ['calcutta', 'कोलकाता', 'கொல்கத்தா', 'কলকাতা', 'ಕೋಲ್ಕತ್ತಾ'],
  Lucknow: ['लखनऊ', 'லக்னோ', 'লখনউ', 'ಲಕ್ನೋ'],
  Mumbai: ['bombay', 'मुंबई', 'मुम्बई', 'மும்பை', 'মুম্বাই', 'মুম্বই', 'ಮುಂಬೈ'],
  Delhi: ['new delhi', 'दिल्ली', 'नई दिल्ली', 'டெல்லி', 'தில்லி', 'দিল্লি', 'ನವದೆಹಲಿ', 'ದೆಹಲಿ'],
  Hyderabad: ['हैदराबाद', 'ஹைதராபாத்', 'হায়দ্রাবাদ', 'ಹೈದರಾಬಾದ್'],
  Pune: ['poona', 'पुणे', 'புனே', 'পুনে', 'ಪುಣೆ'],
  Mangaluru: ['mangalore', 'मंगलुरु', 'मंगलौर', 'मैंगलोर', 'மங்களூரு', 'মাঙ্গালোর', 'ಮಂಗಳೂರು'],
  Hubballi: ['hubli', 'हुबली', 'ಹುಬ್ಬಳ್ಳಿ'],
  Coimbatore: ['कोयंबटूर', 'கோயம்புத்தூர்', 'কোয়েম্বাটোর', 'ಕೊಯಮತ್ತೂರು'],
  Madurai: ['मदुरै', 'மதுரை', 'মাদুরাই', 'ಮಧುರೈ'],
  Ahmedabad: ['अहमदाबाद', 'அகமதாபாத்', 'আহমেদাবাদ', 'ಅಹಮದಾಬಾದ್'],
  Patna: ['पटना', 'பட்னா', 'পাটনা', 'ಪಾಟ್ನಾ'],
};

const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();
const LOOKUP = new Map<string, string>();
for (const [en, others] of Object.entries(ALIASES)) {
  LOOKUP.set(norm(en), en);
  for (const o of others) LOOKUP.set(norm(o), en);
}

/** Every known non-English spelling, longest first (so "नई दिल्ली" is replaced before "दिल्ली"). */
const SPELLINGS = [...LOOKUP.entries()].filter(([k]) => /[^\x00-\x7F]/.test(k)).sort((a, b) => b[0].length - a[0].length);

const cache = new Map<string, string>();
const isLatin = (s: string) => !/[^\x00-\x7F]/.test(s);

/** From the fixed list only (no internet). */
export function knownEnglishPlace(name: string): string | undefined {
  return LOOKUP.get(norm(name));
}

/** Replaces known city names written in Indian scripts inside a sentence with the English name. */
export function englishPlacesInText(text: string): string {
  let out = text.normalize('NFC');
  for (const [native, en] of SPELLINGS) if (out.includes(native)) out = out.split(native).join(en);
  return out;
}

export async function englishPlace(doFetch: typeof fetch, name: string): Promise<string> {
  const area = name.trim();
  if (!area) return '';
  const known = knownEnglishPlace(area);
  if (known) return known;
  if (isLatin(area)) return area;
  const key = norm(area);
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const u = new URL('https://nominatim.openstreetmap.org/search');
    for (const [k, v] of Object.entries({ q: area, format: 'jsonv2', limit: '1', countrycodes: 'in', 'accept-language': 'en' })) u.searchParams.set(k, v);
    const r = await doFetch(u.toString(), { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(5_000) });
    if (!r.ok) return area;
    const rows = (await r.json()) as { name?: string }[];
    const en = rows?.[0]?.name?.trim();
    const value = en && isLatin(en) ? en : area;
    if (cache.size > 500) cache.clear();
    cache.set(key, value);
    return value;
  } catch {
    return area; // place search down: search with the name as given
  }
}
