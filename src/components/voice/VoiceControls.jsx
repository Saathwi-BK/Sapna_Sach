import React, { useEffect } from 'react';
import { Check, Mic, Square } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';

/**
 * Voice-first MicButton with live waveform, transcript confirmation,
 * and automatic typed fallback (PRD Section 4.5 & 6.1).
 */
export function MicButton({
  value = '',
  onChange,
  onSubmit,
  submitLabel,
  placeholder,
  suggestions = [],
  compact = false,
}) {
  const { state, t } = useApp();
  const {
    supported,
    listening,
    transcript,
    setTranscript,
    error,
    startListening,
    stopListening,
  } = useVoice(state.lang);

  useEffect(() => {
    if (transcript && onChange) {
      onChange(transcript);
    }
  }, [transcript]);

  const handleToggle = () => {
    if (listening) {
      stopListening();
    } else {
      setTranscript('');
      startListening();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', width: '100%' }}>
      <button
        type="button"
        onClick={handleToggle}
        className={`ss-mic-btn ${listening ? 'listening' : ''}`}
        aria-label={listening ? t('voice.listening') : t('voice.tapToSpeak')}
        style={compact ? { width: 56, height: 56 } : undefined}
      >
        {listening ? <Square size={24} fill="currentColor" /> : <Mic size={28} />}
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 24 }}>
        {listening && (
          <div className="ss-wave" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        )}
        <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 600, color: listening ? 'var(--error)' : 'var(--indigo-700)' }}>
          {listening ? t('voice.listening') : t('voice.tapToSpeak')}
        </span>
      </div>

      {(!supported || error) && (
        <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--warning)', textAlign: 'center' }}>
          {error === 'denied' ? t('voice.denied') : t('voice.unsupported')}
        </p>
      )}

      {suggestions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', width: '100%' }}>
          {suggestions.map((chip) => (
            <button
              key={chip}
              type="button"
              className="ss-chip ss-chip-saffron"
              onClick={() => onChange?.(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <textarea
          className="ss-textarea"
          rows={2}
          style={{ minHeight: 68 }}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder || t('voice.placeholder')}
          aria-label={placeholder || t('voice.placeholder')}
        />
        {onSubmit && value.trim() && (
          <button
            type="button"
            className="ss-btn ss-btn-primary"
            onClick={() => onSubmit(value.trim())}
          >
            <Check size={20} />
            <span>{submitLabel || t('voice.confirm')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
