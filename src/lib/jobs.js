// One place that knows the kinds of work, so every screen can follow the person's job.
// Labels are translation keys (src/locales/*.json).

export const JOBS = ['bakery', 'sweets', 'pickles', 'tailoring', 'beauty', 'catering', 'handicrafts'];

const FOOD = new Set(['bakery', 'sweets', 'pickles', 'catering']);

/** Suggested prices for each kind of work (translation keys). */
export const PRICE_CHIPS = {
  bakery: ['ui.price.bakery1', 'ui.price.bakery2', 'ui.price.bakery3'],
  sweets: ['ui.price.sweets1', 'ui.price.sweets2', 'ui.price.sweets3'],
  pickles: ['ui.price.pickles1', 'ui.price.pickles2', 'ui.price.pickles3'],
  tailoring: ['ui.price.tailoring1', 'ui.price.tailoring2', 'ui.price.tailoring3'],
  beauty: ['ui.price.beauty1', 'ui.price.beauty2', 'ui.price.beauty3'],
  catering: ['ui.price.catering1', 'ui.price.catering2', 'ui.price.catering3'],
  handicrafts: ['ui.price.handicrafts1', 'ui.price.handicrafts2', 'ui.price.handicrafts3'],
  '': ['ui.chip.perItem', 'ui.chip.perKg', 'ui.chip.perOrder'],
};

const EXTRA_PROBLEMS = {
  bakery: ['ui.prob.delivery'],
  sweets: ['ui.prob.rush'],
  pickles: ['ui.prob.packing'],
  tailoring: ['ui.prob.fitting'],
  beauty: ['ui.prob.weddings', 'ui.prob.portfolio'],
  catering: ['ui.prob.bigOrders'],
  handicrafts: ['ui.prob.outside'],
};

/** Problems people in this kind of work often have (translation keys). */
export function problemChips(job) {
  const licence = !job ? [] : FOOD.has(job) ? ['ui.prob.fssai'] : ['ui.prob.udyam'];
  return ['ui.chip.findingBuyers', 'ui.chip.pricing', ...(EXTRA_PROBLEMS[job] || []), ...licence, 'ui.chip.ads'];
}

// Words in English, Hindi, Tamil, Bengali and Kannada, so a job typed or picked in any app language is understood.
const WORDS = [
  ['bakery', /cake|bak|bread|cookie|केक|बेकरी|கேக்|பேக்கரி|কেক|বেকারি|ಕೇಕ್|ಬೇಕರಿ/i],
  ['sweets', /sweet|laddu|laddoo|mithai|मिठाई|लड्डू|இனிப்பு|லட்டு|মিষ্টি|লাড্ডু|ಸಿಹಿ|ಲಡ್ಡು/i],
  ['pickles', /pickle|achar|snack|papad|अचार|नमकीन|ஊறுகாய்|আচার|ಉಪ್ಪಿನಕಾಯಿ/i],
  ['tailoring', /tailor|stitch|blouse|sew|embroider|सिलाई|दर्ज़ी|தையல்|সেলাই|দর্জি|ಹೊಲಿಗೆ|ದರ್ಜಿ/i],
  ['beauty', /mehendi|mehndi|beauty|makeup|salon|hair|मेहंदी|ब्यूटी|மெஹந்தி|அழகு|মেহেন্দি|বিউটি|ಮೆಹೆಂದಿ|ಸೌಂದರ್ಯ/i],
  ['catering', /cater|tiffin|food|cook|meal|टिफ़िन|टिफिन|कैटरिंग|டிபன்|கேட்டரிங்|টিফিন|ক্যাটারিং|ಟಿಫಿನ್|ಕ್ಯಾಟರಿಂಗ್/i],
  ['handicrafts', /craft|weav|saree|sari|pottery|carpent|jewel|हस्तशिल्प|बुनाई|साड़ी|கைவினை|நெசவு|হস্তশিল্প|শাড়ি|ಕರಕುಶಲ|ನೇಯ್ಗೆ|ಸೀರೆ/i],
];

/** Which kind of work a skill describes ('' if unknown). */
export function categoryFromSkill(skill = '') {
  const s = String(skill || '');
  for (const [job, re] of WORDS) if (re.test(s)) return job;
  return '';
}
