import React, { useState } from 'react';
import { ListChecks, Volume2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { speakAloud, stopSpeaking } from '../../lib/voicePrefs';
import { BottomSheet, PrimaryButton, SecondaryButton } from './Buttons';

// Which step guide belongs to which screen. Order matters: the first match wins.
const GUIDES = [
  [/^\/home$/, 'home'],
  [/^\/signin/, 'signin'],
  [/^\/onboarding\/shop/, 'photoShop'],
  [/^\/me\/shop$/, 'shopEditor'],
  [/^\/me\/ads$/, 'adMaker'],
  [/^\/me\/share$/, 'shareShop'],
  [/^\/me\/catalogue$/, 'catalogue'],
  [/^\/market\/wanted\/new$/, 'postNeed'],
  [/^\/market\/listing\//, 'listing'],
  [/^\/market$/, 'market'],
  [/^\/match$/, 'talkFind'],
  [/^\/match\/results$/, 'results'],
  [/^\/match\/event-bundle$/, 'eventBundle'],
  [/^\/match\/supplier$/, 'supplier'],
  [/^\/orders$/, 'orders'],
  [/^\/orders\//, 'orderDetail'],
  [/^\/near-me$/, 'nearMe'],
];

export function guideKeyFor(pathname) {
  return GUIDES.find(([re]) => re.test(pathname))?.[1] ?? null;
}

/** The steps of a guide: steps.<key>.1, .2, … until a number is missing. */
function stepsOf(t, key) {
  const out = [];
  for (let i = 1; i <= 8; i += 1) {
    const k = `steps.${key}.${i}`;
    const v = t(k);
    if (!v || v === k) break;
    out.push(v);
  }
  return out;
}

/**
 * "How to do this?" button. Opens numbered, simple steps for the current screen, with read-aloud,
 * so people who have never used an app like this know what to tap. Renders nothing on screens
 * without a guide.
 */
export function StepsGuide({ guide }) {
  const { state, t } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const key = guide || guideKeyFor(pathname);
  if (!key) return null;
  const steps = stepsOf(t, key);
  if (!steps.length) return null;

  const close = () => {
    stopSpeaking();
    setSpeaking(false);
    setOpen(false);
  };
  const listen = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const text = steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    speakAloud(text, state.lang, { onEnd: () => setSpeaking(false) });
  };

  return (
    <>
      <button
        type="button"
        className="ss-chip"
        onClick={() => setOpen(true)}
        style={{ minHeight: 40, padding: '0 10px', gap: 6, flexShrink: 0, fontWeight: 700, fontSize: 'var(--fs-caption)' }}
      >
        <ListChecks size={16} aria-hidden="true" color="#1E1B4B" />
        <span style={{ whiteSpace: 'nowrap' }}>{t('ui.steps.button')}</span>
      </button>
      <BottomSheet open={open} onClose={close} title={t(`steps.${key}.title`)}>
        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {steps.map((s, i) => (
            <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span
                aria-hidden="true"
                style={{
                  flexShrink: 0, width: 32, height: 32, borderRadius: 16, display: 'grid', placeItems: 'center',
                  background: 'var(--saffron-100, #FEF3C7)', color: 'var(--indigo-900, #1E1B4B)', fontWeight: 800,
                }}
              >
                {i + 1}
              </span>
              <span style={{ fontSize: 'var(--fs-body)', color: 'var(--ink-700)', lineHeight: 1.45, paddingTop: 4 }}>{s}</span>
            </li>
          ))}
        </ol>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
          <SecondaryButton compact icon={Volume2} onClick={listen}>
            {speaking ? t('common.stopSpeak') : t('ui.steps.listen')}
          </SecondaryButton>
          <PrimaryButton compact onClick={close}>{t('ui.steps.gotIt')}</PrimaryButton>
        </div>
      </BottomSheet>
    </>
  );
}
