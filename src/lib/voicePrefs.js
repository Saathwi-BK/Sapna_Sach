import { getLanguageMeta } from './i18n';
import { build, hasSession, LIVE } from './api';

/**
 * Which voice reads text aloud, per language. The user's choice (Settings) is kept on this device.
 * Without a choice: for English the natural AI voice (signed in, server online), else the most natural
 * voice on the device (Natural / Online / Google voices first, Indian accents first).
 * voice: 'ai' = AI voice, 'device' = best device voice, '' = automatic, anything else = a device voice name.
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

// Higher = sounds more natural. Neural "Natural"/"Online" voices (Edge, Windows 11) and Google voices
// sound far better than the old built-in ones (Microsoft David/Zira, eSpeak).
function voiceScore(v) {
  const n = v.name;
  let s = 0;
  if (/natural|neural|online|premium|enhanced/i.test(n)) s += 4;
  if (/google/i.test(n)) s += 2;
  if (/-in$/i.test(v.lang.replace('_', '-'))) s += 1;
  if (/espeak|compact/i.test(n)) s -= 3;
  return s;
}

/** All voices on this device that can speak the language, most natural first. */
export function voicesFor(lang) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const code = lang.toLowerCase();
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(code))
    .sort((a, b) => voiceScore(b) - voiceScore(a));
}

/** True when read-aloud for this language should use the AI voice. */
export function usesAiVoice(lang) {
  if (!LIVE || !hasSession()) return false;
  const v = getVoicePref(lang).voice;
  return v === 'ai' || (v === '' && lang === 'en');
}

/** Sets voice, language and speed on an utterance for the given app language. */
export function applyVoice(utter, lang) {
  const meta = getLanguageMeta(lang);
  const pref = getVoicePref(lang);
  utter.lang = meta.ttsLang;
  utter.rate = Number(pref.rate) || 0.95;
  const list = voicesFor(lang);
  const chosen = list.find((v) => v.name === pref.voice) || list[0];
  if (chosen) utter.voice = chosen;
  return utter;
}

// ---- One place that reads text aloud (AI voice first when chosen, device voice otherwise) ----

const AI_MAX_CHARS = 1500; // longer texts use the device voice (AI audio would take too long)
const audioCache = new Map(); // text -> object URL, so the same line is not paid for twice
let current = null; // { stop }

function deviceSpeak(text, lang, onStart, onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = applyVoice(new SpeechSynthesisUtterance(text), lang);
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

/**
 * Reads text aloud. onStart fires when sound begins (the AI voice takes a few seconds), onEnd when it
 * stops for any reason. If the AI voice fails (offline, daily limit) the device voice reads it instead.
 * Returns a function that stops it.
 */
export function speakAloud(text, lang, { onStart, onEnd, onLoading } = {}) {
  stopSpeaking();
  let stopped = false;
  let audio = null;
  const done = () => {
    if (current?.token === token) current = null;
    onEnd?.();
  };
  const token = {};
  current = {
    token,
    stop: () => {
      stopped = true;
      if (audio) audio.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      onEnd?.();
    },
  };

  if (!text || !usesAiVoice(lang) || text.length > AI_MAX_CHARS || typeof Audio === 'undefined') {
    deviceSpeak(text, lang, onStart, done);
    return () => current?.token === token && current.stop();
  }

  onLoading?.(true);
  (async () => {
    try {
      let url = audioCache.get(text);
      if (!url) {
        const r = await build.post('/speech/speak', { text }, { timeoutMs: 30000 });
        if (!r?.audioBase64 || r.sample) throw new Error('no audio');
        const bytes = Uint8Array.from(atob(r.audioBase64), (c) => c.charCodeAt(0));
        url = URL.createObjectURL(new Blob([bytes], { type: r.mime || 'audio/wav' }));
        if (audioCache.size > 40) {
          const [k, u] = audioCache.entries().next().value;
          URL.revokeObjectURL(u);
          audioCache.delete(k);
        }
        audioCache.set(text, url);
      }
      if (stopped) return;
      onLoading?.(false);
      audio = new Audio(url);
      audio.playbackRate = Number(getVoicePref(lang).rate) || 0.95;
      audio.onplay = () => onStart?.();
      audio.onended = done;
      audio.onerror = done;
      await audio.play();
    } catch {
      onLoading?.(false);
      if (!stopped) deviceSpeak(text, lang, onStart, done);
    }
  })();
  return () => current?.token === token && current.stop();
}

export function stopSpeaking() {
  if (current) {
    const c = current;
    current = null;
    c.stop();
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
