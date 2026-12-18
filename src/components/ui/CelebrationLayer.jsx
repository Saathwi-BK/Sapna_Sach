import React, { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';

/**
 * F3 Celebration hook + non-blocking lazy-loaded canvas-confetti layer.
 * Respects prefers-reduced-motion and Settings -> Celebrations toggle.
 */
export function useCelebrate() {
  const { triggerCelebrate } = useApp();
  return triggerCelebrate;
}

export function CelebrationLayer() {
  const { state, celebrationEvent } = useApp();
  const { speak } = useVoice(state.lang);

  useEffect(() => {
    if (!celebrationEvent) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (state.voiceHelp && celebrationEvent.message) {
      speak(celebrationEvent.message);
    }

    let confettiInstance = null;
    const onVisibility = () => {
      if (document.hidden && confettiInstance?.reset) {
        confettiInstance.reset();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (!reducedMotion && state.celebrationsEnabled && !document.hidden) {
      import('canvas-confetti')
        .then((mod) => {
          const confetti = mod.default;
          confettiInstance = confetti;
          confetti({
            particleCount: Math.min(24, celebrationEvent.type === 'adShared' ? 16 : 24),
            spread: 65,
            origin: { y: 0.7 },
            colors: ['#F59E0B', '#3730A3', '#2B7549', '#FEF3C7'],
            disableForReducedMotion: true,
          });
        })
        .catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [celebrationEvent]);

  if (!celebrationEvent) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="ss-overlap-group"
      style={{
        position: 'absolute',
        top: 64,
        left: 20,
        right: 20,
        zIndex: 85,
        pointerEvents: 'none',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: 'var(--saffron-500)',
          color: 'var(--indigo-900)',
          padding: '10px 18px',
          borderRadius: 999,
          fontFamily: 'var(--font-heading)',
          fontWeight: 700,
          fontSize: 'var(--fs-body)',
          boxShadow: 'var(--shadow-saffron)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          border: '2px solid #FFFFFF',
        }}
      >
        <Sparkles size={18} />
        <span>{celebrationEvent.message}</span>
      </div>
    </div>
  );
}
