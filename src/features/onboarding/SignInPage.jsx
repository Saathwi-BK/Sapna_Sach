import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { PageHeader, PrimaryButton, SecondaryButton } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';
import { emailSignIn, emailSignUp, requestOtp, verifyOtp } from '../../lib/api';

/**
 * Real sign-in (Part 2, feature 2 and 50): phone with a 6-digit code, or email and password.
 * The same sign-in works for every screen, because all three backends accept Part 2's token.
 */
export function SignInPage() {
  const { refreshLive, showToast } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';
  const [mode, setMode] = useState(params.get('mode') === 'email' ? 'email' : 'phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [testCode, setTestCode] = useState(''); // local test only: the server shows the code instead of sending an SMS
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [newAccount, setNewAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const normalPhone = () => {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 10 ? `+91${digits}` : `+${digits}`;
  };

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    const user = await refreshLive();
    showToast('Signed in');
    // First time: ask who they are (beginner, already selling, or buyer) before anything else.
    if (!user?.stage) return navigate('/onboarding/who', { replace: true });
    navigate(next.startsWith('/onboarding') ? '/home' : next, { replace: true });
  };

  return (
    <div>
      <Seo title="Sign in | Sapne Sach" canonicalPath="/signin" noindex />
      <PageHeader title="Sign in" backTo="/" />
      <div className="page-pad" style={{ gap: 16 }}>
        <p style={{ fontWeight: 600 }}>Choose how to sign in:</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }} role="tablist" aria-label="How to sign in">
          {[
            ['phone', 'Mobile number'],
            ['email', 'Email ID'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              className={mode === key ? 'ss-btn ss-btn-primary' : 'ss-btn ss-btn-secondary'}
              onClick={() => { setMode(key); setError(''); }}
              style={{ minHeight: 56 }}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'phone' ? (
          <form
            className="ss-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!codeSent) run(async () => {
                const r = await requestOtp(normalPhone());
                setTestCode(r?.devCode || '');
                setCodeSent(true);
              });
              else run(async () => { await verifyOtp(normalPhone(), code.trim()); await finish(); });
            }}
          >
            <label className="ss-label" htmlFor="phone">Mobile number</label>
            <input id="phone" className="ss-input" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={codeSent} required />
            {codeSent && (
              <>
                <label className="ss-label" htmlFor="code">6-digit code</label>
                <input id="code" className="ss-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center' }} />
                <p style={{ color: 'var(--ink-700)', fontSize: 'var(--fs-small)' }}>The code works for 5 minutes.</p>
                {testCode && (
                  <div role="status" style={{ border: '2px dashed var(--saffron-500, #f59e0b)', borderRadius: 12, padding: 12, background: '#fff8e6', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong>Test mode: no SMS is sent</strong>
                    <span>Your code is <strong style={{ fontSize: 24, letterSpacing: 4 }}>{testCode}</strong></span>
                    <button type="button" className="ss-btn ss-btn-secondary" onClick={() => setCode(testCode)}>Use this code</button>
                  </div>
                )}
              </>
            )}
            <PrimaryButton type="submit" loading={busy}>{codeSent ? 'Sign in' : 'Send code'}</PrimaryButton>
            {codeSent && (
              <SecondaryButton type="button" onClick={() => { setCodeSent(false); setCode(''); setTestCode(''); }}>Change number</SecondaryButton>
            )}
          </form>
        ) : (
          <form
            className="ss-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                if (newAccount) await emailSignUp(email.trim(), password, name.trim() || undefined);
                else await emailSignIn(email.trim(), password);
                await finish();
              });
            }}
          >
            {newAccount && (
              <>
                <label className="ss-label" htmlFor="name">Your name</label>
                <input id="name" className="ss-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </>
            )}
            <label className="ss-label" htmlFor="email">Email</label>
            <input id="email" className="ss-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label className="ss-label" htmlFor="password">Password</label>
            <input id="password" className="ss-input" type="password" autoComplete={newAccount ? 'new-password' : 'current-password'} minLength={newAccount ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
            <PrimaryButton type="submit" loading={busy}>{newAccount ? 'Create account' : 'Sign in'}</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setNewAccount(!newAccount)}>
              {newAccount ? 'I already have an account' : 'New here? Create an account'}
            </SecondaryButton>
          </form>
        )}

        {error && (
          <p role="alert" className="ss-card" style={{ color: 'var(--danger, #B42318)' }}>{error}</p>
        )}
      </div>
    </div>
  );
}
