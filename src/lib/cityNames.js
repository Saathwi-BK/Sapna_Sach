// City names can arrive in any of our 5 scripts (a Hindi user taps "बेंगलुरु", someone types "ಬೆಂಗಳೂರು").
// We store and search with the English name, and show the name in the user's own language.

/** English name → other spellings (Hindi, Tamil, Bengali, Kannada and old English names). */
export const CITY_ALIASES = {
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

const norm = (s) => String(s || '').normalize('NFC').trim().toLowerCase();
const LOOKUP = new Map();
for (const [en, others] of Object.entries(CITY_ALIASES)) {
  LOOKUP.set(norm(en), en);
  for (const o of others) LOOKUP.set(norm(o), en);
}

/** "बेंगलुरु" → "Bengaluru". Unknown names come back unchanged. */
export function englishCity(name) {
  return LOOKUP.get(norm(name)) || String(name || '').trim();
}

/** The city in the current app language: "Bengaluru" shows as "बेंगलुरु" in Hindi and "Bengaluru" in English. */
export function cityLabel(name, t) {
  const en = englishCity(name);
  if (!en) return '';
  const key = `ui.city.${en.toLowerCase()}`;
  const shown = t ? t(key) : key;
  return shown && shown !== key ? shown : en;
}
