import en from '../locales/en.json';
import hi from '../locales/hi.json';
import ta from '../locales/ta.json';
import bn from '../locales/bn.json';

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
];

const DICTIONARIES = { en, hi, ta, bn };
const LOADED_FONTS = new Set(['en']);

export function loadScriptFont(langCode) {
  if (typeof document === 'undefined' || LOADED_FONTS.has(langCode)) return;
  const lang = LANGUAGES.find((l) => l.code === langCode);
  if (!lang || !lang.fontFamily) return;

  const linkId = `font-${langCode}`;
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${lang.fontFamily}:wght@400;600;700&display=swap`;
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
