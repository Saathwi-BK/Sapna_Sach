import { useCallback, useEffect, useRef, useState } from 'react';
import { getLanguageMeta } from '../lib/i18n';

/**
 * Unified voice hook (PRD Section 6.1 & 9).
 * Uses Web Speech API (SpeechRecognition + speechSynthesis) with clean fallback
 * when unsupported or permission denied. Swappable for Sarvam AI in one place.
 */
export function useVoice(langCode = 'en') {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const supported = Boolean(SpeechRecognition);
  const canSpeak =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recRef = useRef(null);

  useEffect(() => {
    return () => {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (canSpeak) {
        window.speechSynthesis.cancel();
      }
    };
  }, [canSpeak]);

  const startListening = useCallback(() => {
    if (!SpeechRecognition) {
      setError('unsupported');
      return;
    }
    setError(null);
    const recognition = new SpeechRecognition();
    const meta = getLanguageMeta(langCode);
    recognition.lang = meta.speechLocale;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i += 1) {
        text += event.results[i][0].transcript;
      }
      setTranscript(text.trim());
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('denied');
      } else {
        setError('failed');
      }
    };
    recognition.onend = () => {
      setListening(false);
    };

    recRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError('failed');
    }
  }, [SpeechRecognition, langCode]);

  const stopListening = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  }, []);

  const speak = useCallback(
    (text, overrideLang) => {
      if (!canSpeak || !text) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const meta = getLanguageMeta(overrideLang || langCode);
        utter.lang = meta.ttsLang;
        utter.rate = 0.95;
        const voices = window.speechSynthesis.getVoices();
        const match = voices.find((v) =>
          v.lang.toLowerCase().startsWith((overrideLang || langCode).toLowerCase())
        );
        if (match) utter.voice = match;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [canSpeak, langCode]
  );

  const stopSpeaking = useCallback(() => {
    if (canSpeak) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [canSpeak]);

  return {
    supported,
    canSpeak,
    listening,
    transcript,
    setTranscript,
    error,
    setError,
    isSpeaking,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
