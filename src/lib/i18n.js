import en from '../locales/en.json';

export const LANGUAGES = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    speechLocale: 'en-IN',
    ttsLang: 'en-IN',
    fontFamily: null,
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    ttsLang: 'hi-IN',
    fontFamily: 'Noto+Sans+Devanagari',
  },
  {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    speechLocale: 'ta-IN',
    ttsLang: 'ta-IN',
    fontFamily: 'Noto+Sans+Tamil',
  },
  {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    speechLocale: 'bn-IN',
    ttsLang: 'bn-IN',
    fontFamily: 'Noto+Sans+Bengali',
  },
  {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    speechLocale: 'kn-IN',
    ttsLang: 'kn-IN',
    fontFamily: 'Noto+Sans+Kannada',
  },
];

const DICTIONARIES = { en };
const LOADED_FONTS = new Set(['en']);

const LOCALE_LOADERS = {
  hi: () => import('../locales/hi.json'),
  ta: () => import('../locales/ta.json'),
  bn: () => import('../locales/bn.json'),
  kn: () => import('../locales/kn.json'),
};

export const SPOKEN_GREETINGS = {
  en: 'Welcome to Sapne Sach! Your skill, your dream, your business.',
  hi: 'सपने सच में आपका स्वागत है! आपका हुनर, आपका सपना, आपका व्यापार।',
  ta: 'சப்னே சச்-க்கு நல்வரவு! உங்கள் திறமை, உங்கள் கனவு, உங்கள் தொழில்.',
  kn: 'ಸಪ್ನೆ ಸಚ್‌ಗೆ ಸ್ವಾಗತ! ನಿಮ್ಮ ಕೌಶಲ್ಯ, ನಿಮ್ಮ ಕನಸು, ನಿಮ್ಮ ವ್ಯಾಪಾರ.',
  bn: 'স্বপ্নে সচ-এ স্বাগতম! আপনার দক্ষতা, আপনার স্বপ্ন, আপনার ব্যবসা।',
};

export async function ensureLocaleLoaded(langCode) {
  if (!langCode || DICTIONARIES[langCode] || !LOCALE_LOADERS[langCode]) {
    return DICTIONARIES[langCode] || DICTIONARIES.en;
  }
  const mod = await LOCALE_LOADERS[langCode]();
  DICTIONARIES[langCode] = mod.default || mod;
  return DICTIONARIES[langCode];
}

export function loadScriptFont(langCode) {
  if (typeof document === 'undefined' || LOADED_FONTS.has(langCode)) return;
  const lang = LANGUAGES.find((l) => l.code === langCode);
  if (!lang || !lang.fontFamily) return;

  const linkId = `font-${langCode}`;
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${lang.fontFamily}:wght@400;500;600;700&display=swap`;
    document.head.appendChild(link);
  }
  LOADED_FONTS.add(langCode);
}

export function translate(langCode, key, vars = {}) {
  const dict = DICTIONARIES[langCode] || DICTIONARIES.en;
  let text = dict[key] ?? DICTIONARIES.en[key] ?? key;
  Object.entries(vars).forEach(([k, v]) => {
    text = text.replaceAll(`{{${k}}}`, String(v));
  });
  return text;
}

export function getLanguageMeta(langCode) {
  return LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];
}
