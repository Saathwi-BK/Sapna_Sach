import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';
import { BottomSheet, PrimaryButton, SecondaryButton } from '../ui/Buttons';

/**
 * F2 Voice walkthrough: first-visit explanation sheet on the 5 main screens.
 * Stops speaking on navigation away and never auto-plays more than once per screen.
 */
export function WalkthroughSheet({ screenKey }) {
  const { state, markWalkthroughSeen, t } = useApp();
  const { canSpeak, speak, stopSpeaking } = useVoice(state.lang);

  const alreadySeen = Boolean(state.walkthroughSeen?.[screenKey]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!alreadySeen && state.user) {
      const timer = setTimeout(() => setOpen(true), 450);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [alreadySeen, screenKey, state.user]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [screenKey, stopSpeaking]);

  if (!open || alreadySeen) return null;

  const dismiss = () => {
    stopSpeaking();
    markWalkthroughSeen(screenKey);
    setOpen(false);
  };

  const playHelp = () => {
    const script = t(`walkthrough.${screenKey}`);
    if (canSpeak) {
      speak(script, state.lang);
    }
    markWalkthroughSeen(screenKey);
    setOpen(false);
  };

  return (
    <BottomSheet open={open} onClose={dismiss} title={t('walkthrough.title')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ color: 'var(--ink-700)', fontSize: 'var(--fs-body)' }}>
          {t(`walkthrough.${screenKey}`)}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <SecondaryButton compact onClick={dismiss}>
            {t('walkthrough.skip')}
          </SecondaryButton>
          <PrimaryButton compact icon={Volume2} onClick={playHelp}>
            {t('walkthrough.yes')}
          </PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  );
}
