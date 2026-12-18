import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';
import { PrimaryButton, SecondaryButton } from './Buttons';

/**
 * Reusable F1 AIProgress screen/card:
 * - Shows warm animated illustration + 3–4 timed steps
 * - Never advances past the last step until status === 'success'
 * - Shows "Taking longer than usual..." + Retry after 8s
 * - Respects voiceHelp and prefers-reduced-motion
 */
export function AIProgress({
  steps = [],
  status = 'loading', // 'loading' | 'success' | 'error'
  onRetry,
  onTypeInstead,
}) {
  const { state, t } = useApp();
  const { speak, stopSpeaking } = useVoice(state.lang);

  const list =
    steps.length > 0
      ? steps
      : [
          t('aiProgress.step1'),
          t('aiProgress.step2'),
          t('aiProgress.step3'),
          t('aiProgress.step4'),
        ];

  const [activeIdx, setActiveIdx] = useState(0);
  const [slowWarning, setSlowWarning] = useState(false);

  useEffect(() => {
    if (status === 'loading') {
      setActiveIdx(0);
      setSlowWarning(false);
      if (state.voiceHelp && list[0]) {
        speak(list[0]);
      }
      const stepTimer = setInterval(() => {
        setActiveIdx((prev) => (prev < list.length - 1 ? prev + 1 : prev));
      }, 1100);
      const slowTimer = setTimeout(() => setSlowWarning(true), 8000);
      return () => {
        clearInterval(stepTimer);
        clearTimeout(slowTimer);
        stopSpeaking();
      };
    }
    if (status === 'success') {
      setActiveIdx(list.length);
    }
    return undefined;
  }, [status, list.length]);

  if (status === 'error') {
    return (
      <div
        className="ss-card"
        style={{
          borderColor: 'var(--error)',
          background: 'var(--error-bg)',
          boxShadow: 'var(--shadow-error)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          textAlign: 'center',
          alignItems: 'center',
          padding: 'var(--space-6)',
        }}
        role="alert"
      >
        <AlertCircle size={34} color="var(--error)" />
        <p style={{ fontWeight: 700, color: 'var(--error)' }}>{t('aiProgress.error')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: onTypeInstead ? '1fr 1fr' : '1fr', gap: 10, width: '100%' }}>
          {onRetry && (
            <PrimaryButton compact icon={RefreshCw} onClick={onRetry}>
              {t('common.retry')}
            </PrimaryButton>
          )}
          {onTypeInstead && (
            <SecondaryButton compact onClick={onTypeInstead}>
              {t('common.typeInstead')}
            </SecondaryButton>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="ss-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        alignItems: 'center',
        padding: 22,
      }}
      role="status"
      aria-live="polite"
    >
      <div
        className={status === 'loading' ? 'ss-mic-btn listening' : 'ss-mic-btn'}
        style={{ pointerEvents: 'none', width: 64, height: 64 }}
      >
        <Sparkles size={28} />
      </div>

      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {list.map((label, idx) => {
          const isDone = status === 'success' || idx < activeIdx;
          const isCurrent = status === 'loading' && idx === activeIdx;
          return (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 12px',
                borderRadius: 12,
                background: isCurrent ? 'var(--saffron-100)' : isDone ? 'var(--success-bg)' : 'var(--cream-50)',
                color: 'var(--indigo-900)',
                fontWeight: isCurrent || isDone ? 700 : 500,
              }}
            >
              {isDone ? (
                <CheckCircle2 size={20} color="var(--success)" style={{ flexShrink: 0 }} />
              ) : isCurrent ? (
                <Loader2 size={20} color="var(--saffron-600)" className="spin" style={{ flexShrink: 0 }} />
              ) : (
                <span
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 99,
                    border: '2px solid var(--line)',
                    flexShrink: 0,
                  }}
                />
              )}
              <span style={{ fontSize: 'var(--fs-body)', lineHeight: 1.35 }}>{label}</span>
            </div>
          );
        })}
      </div>

      {slowWarning && status === 'loading' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', textAlign: 'center' }}>
          <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--warning)', fontWeight: 700 }}>
            {t('common.aiTakingLong')}
          </p>
          {onRetry && (
            <SecondaryButton compact icon={RefreshCw} onClick={onRetry}>
              {t('common.retry')}
            </SecondaryButton>
          )}
        </div>
      )}
    </div>
  );
}
