import { getLanguageMeta } from './i18n';

/**
 * Which voice reads text aloud, per language. The user's choice (Settings) is kept on this device.
 * Without a choice: an Indian voice for that language (for English, en-IN) if the device has one,
 * otherwise any voice for that language.
 */
const KEY = 'ss_voice_v1';

function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function getVoicePref(lang) {
  return readPrefs()[lang] || { voice: '', rate: 0.95 };
}

export function setVoicePref(lang, pref) {
  const all = readPrefs();
  all[lang] = { ...getVoicePref(lang), ...pref };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage full or blocked: the choice just won't be remembered
  }
}

/** All voices on this device that can speak the language, Indian ones first. */
export function voicesFor(lang) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const code = lang.toLowerCase();
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(code))
    .sort((a, b) => Number(/-in$/i.test(b.lang.replace('_', '-'))) - Number(/-in$/i.test(a.lang.replace('_', '-'))));
}

/** Sets voice, language and speed on an utterance for the given app language. */
export function applyVoice(utter, lang) {
  const meta = getLanguageMeta(lang);
  const pref = getVoicePref(lang);
  utter.lang = meta.ttsLang;
  utter.rate = Number(pref.rate) || 0.95;
  const list = voicesFor(lang);
  const chosen =
    list.find((v) => v.name === pref.voice) ||
    list.find((v) => v.lang.replace('_', '-').toLowerCase() === meta.ttsLang.toLowerCase()) ||
    list[0];
  if (chosen) utter.voice = chosen;
  return utter;
}
