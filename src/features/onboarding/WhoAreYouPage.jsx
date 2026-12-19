import React, { useState } from 'react';
import { Lightbulb, ShoppingBag, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { InlineSpeak, PageHeader, PrimaryButton } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';

/**
 * First screen after creating an account: who are you?
 * Not everyone has a shop. Beginners get help to start; sellers set up their shop; buyers go shopping.
 */
export const STAGES = [
  {
    key: 'beginner',
    icon: Lightbulb,
    title: 'I want to start something',
    sub: 'I have a skill or an idea but no business yet. Help me begin.',
  },
  {
    key: 'selling',
    icon: Store,
    title: 'I already sell',
    sub: 'I make or sell things already (from home or a shop). Help me grow.',
  },
  {
    key: 'buyer',
    icon: ShoppingBag,
    title: 'I want to buy',
    sub: 'I am looking for local sellers near me.',
  },
];

export function WhoAreYouPage() {
  const { state, saveProfile, showToast } = useApp();
  const navigate = useNavigate();
  const [stage, setStage] = useState(state.user?.stage || '');
  const [name, setName] = useState(state.user?.name && !state.user.name.includes('@') ? state.user.name : '');
  const [busy, setBusy] = useState(false);
  const question = 'Who are you? Choose one. You can change it later in My profile.';

  const go = async () => {
    if (!stage) return;
    setBusy(true);
    try {
      await saveProfile({ stage, name: name.trim() || undefined });
      if (stage === 'buyer') navigate('/home', { replace: true });
      else navigate(`/onboarding/profile?stage=${stage}`, { replace: true });
    } catch (e) {
      showToast(e?.message || 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Seo title="Who are you? | Sapne Sach" canonicalPath="/onboarding/who" noindex />
      <PageHeader title="Welcome!" subtitle="Tell us a little about you" />
      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label className="ss-label" htmlFor="who-name">Your name</label>
          <input id="who-name" className="ss-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Meena" maxLength={80} autoComplete="name" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>Who are you?</h2>
          <InlineSpeak text={question} />
        </div>

        <div role="radiogroup" aria-label="Who are you?" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {STAGES.map(({ key, icon: Icon, title, sub }) => {
            const selected = stage === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setStage(key)}
                className="ss-card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: selected ? '3px solid var(--saffron-500)' : '2px solid var(--line)',
                  background: selected ? '#fff8e6' : 'var(--white)',
                }}
              >
                <span style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center', background: selected ? 'var(--saffron-500)' : 'var(--indigo-50, #eef2ff)', color: selected ? 'var(--white)' : 'var(--indigo-700)', flexShrink: 0 }}>
                  <Icon size={26} />
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <strong style={{ fontSize: 'var(--fs-h3, 18px)', color: 'var(--indigo-900)' }}>{title}</strong>
                  <span style={{ fontSize: 'var(--fs-small)', color: 'var(--ink-700)' }}>{sub}</span>
                </span>
              </button>
            );
          })}
        </div>

        <PrimaryButton onClick={go} disabled={!stage} loading={busy}>
          Continue
        </PrimaryButton>
      </div>
    </div>
  );
}
