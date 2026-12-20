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
  const { refreshLive, showToast, t } = useApp();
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
  const [showPassword, setShowPassword] = useState(false);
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
      // Known server codes get a translated message; others show the server's own words.
      const known = e?.code && t(`ui.signin.err.${e.code}`);
      setError(known && known !== `ui.signin.err.${e.code}` ? known : (e?.message || t('ui.signin.error')));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    const user = await refreshLive();
    showToast(t('ui.signin.signedIn'));
    // First time: ask who they are (beginner, already selling, or buyer) before anything else.
    if (!user?.stage) return navigate('/onboarding/who', { replace: true });
    navigate(next.startsWith('/onboarding') ? '/home' : next, { replace: true });
  };

  return (
    <div>
      <Seo title={`${t('ui.signin.title')} | Sapne Sach`} canonicalPath="/signin" noindex />
      <PageHeader title={t('ui.signin.title')} backTo="/" />
      <div className="page-pad" style={{ gap: 16 }}>
        <p style={{ fontWeight: 600 }}>{t('ui.signin.choose')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }} role="tablist" aria-label={t('ui.signin.choose')}>
          {[
            ['phone', t('ui.signin.mobile')],
            ['email', t('ui.signin.email')],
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
            <label className="ss-label" htmlFor="phone">{t('ui.signin.mobile')}</label>
            <input id="phone" className="ss-input" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={codeSent} required />
            {codeSent && (
              <>
                <label className="ss-label" htmlFor="code">{t('ui.signin.codeLabel')}</label>
                <input id="code" className="ss-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center' }} />
                <p style={{ color: 'var(--ink-700)', fontSize: 'var(--fs-small)' }}>{t('ui.signin.codeValid')}</p>
                {testCode && (
                  <div role="status" style={{ border: '2px dashed var(--saffron-500, #f59e0b)', borderRadius: 12, padding: 12, background: '#fff8e6', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong>{t('ui.signin.testMode')}</strong>
                    <span>{t('ui.signin.yourCodeIs')} <strong style={{ fontSize: 24, letterSpacing: 4 }}>{testCode}</strong></span>
                    <button type="button" className="ss-btn ss-btn-secondary" onClick={() => setCode(testCode)}>{t('ui.signin.useCode')}</button>
                  </div>
                )}
              </>
            )}
            <PrimaryButton type="submit" loading={busy}>{codeSent ? t('ui.signin.title') : t('ui.signin.sendCode')}</PrimaryButton>
            {codeSent && (
              <SecondaryButton type="button" onClick={() => { setCodeSent(false); setCode(''); setTestCode(''); }}>{t('ui.signin.changeNumber')}</SecondaryButton>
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
                <label className="ss-label" htmlFor="name">{t('ui.signin.yourName')}</label>
                <input id="name" className="ss-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </>
            )}
            <label className="ss-label" htmlFor="email">{t('ui.signin.emailLabel')}</label>
            <input id="email" className="ss-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label className="ss-label" htmlFor="password">{t('ui.signin.password')}</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
              <input id="password" className="ss-input" style={{ flex: 1, minWidth: 0 }} type={showPassword ? 'text' : 'password'} autoComplete={newAccount ? 'new-password' : 'current-password'} minLength={newAccount ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="ss-btn ss-btn-secondary" style={{ whiteSpace: 'nowrap', width: 'auto', flex: '0 0 auto', paddingInline: 14 }} aria-pressed={showPassword} aria-controls="password" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? `🙈 ${t('ui.signin.hidePassword')}` : `👁 ${t('ui.signin.showPassword')}`}
              </button>
            </div>
            {newAccount && <p className="ss-muted" style={{ margin: 0, fontSize: 14 }}>{t('ui.signin.passwordHint')}</p>}
            <PrimaryButton type="submit" loading={busy}>{newAccount ? t('ui.signin.createAccount') : t('ui.signin.title')}</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setNewAccount(!newAccount)}>
              {newAccount ? t('ui.signin.haveAccount') : t('ui.signin.newHere')}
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
