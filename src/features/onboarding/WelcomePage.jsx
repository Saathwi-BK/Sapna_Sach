import React from 'react';
import { Accessibility, Check, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { LANGUAGES, SPOKEN_GREETINGS, ensureLocaleLoaded } from '../../lib/i18n';
import { useVoice } from '../../hooks/useVoice';
import { ArtisansHeroIllustration, SunSeedLogo } from '../../components/ui/BrandMark';
import { InlineSpeak } from '../../components/ui/Buttons';
import { Seo, buildWebAppSchema } from '../../components/seo/Seo';

export function WelcomePage() {
  const { state, setLang, toggleA11y, signInDemo, t, isLive } = useApp();
  const { speak } = useVoice(state.lang);
  const navigate = useNavigate();

  const handleSelectLanguage = (code) => {
    ensureLocaleLoaded(code).then(() => setLang(code));
    setLang(code);
    const spoken = SPOKEN_GREETINGS[code] || SPOKEN_GREETINGS.en;
    speak(spoken, code);
  };

  // Connected to the real backends: real sign-in (Part 2) instead of the demo people.
  const handleGoogleSignIn = () => {
    if (isLive) return navigate('/signin?next=/onboarding/profile');
    signInDemo('seller');
    navigate('/onboarding/profile');
  };

  const handleBuyerDemo = () => {
    if (isLive) return navigate('/signin?next=/match');
    signInDemo('buyer');
    navigate('/match');
  };

  return (
    <div className="page-pad" style={{ paddingTop: 20, gap: 18 }}>
      <Seo
        title={t('seo.welcomeTitle')}
        description={t('seo.welcomeDesc')}
        canonicalPath="/"
        jsonLd={[buildWebAppSchema(t('seo.welcomeDesc'))]}
      />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SunSeedLogo size={48} />
          <h1 style={{ fontSize: 'var(--fs-display)', lineHeight: 'var(--lh-display)' }}>{t('app.name')}</h1>
        </div>
        <p style={{ fontWeight: 700, color: 'var(--indigo-700)', fontSize: 'var(--fs-body)' }}>
          {t('app.tagline')}
        </p>
        <ArtisansHeroIllustration compact />
      </div>

      <section aria-labelledby="choose-lang-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 id="choose-lang-heading" style={{ fontSize: 'var(--fs-h2)' }}>
            {t('welcome.chooseLanguage')}
          </h2>
          <InlineSpeak text={`${t('welcome.chooseLanguage')}. ${t('app.tagline')}`} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {LANGUAGES.map((lang) => {
            const selected = state.lang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectLanguage(lang.code)}
                className="ss-card ss-card-interactive"
                aria-pressed={selected}
                style={{
                  minHeight: 74,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: selected ? 'var(--saffron-100)' : 'var(--white)',
                  borderColor: selected ? 'var(--saffron-500)' : 'var(--line)',
                  borderWidth: selected ? 2 : 1,
                  textAlign: 'left',
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: 'var(--fs-h2)',
                      fontWeight: 700,
                      color: 'var(--indigo-900)',
                    }}
                  >
                    {lang.nativeName}
                  </div>
                  <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{lang.englishName}</div>
                </div>
                {selected && (
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 99,
                      background: 'var(--saffron-500)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--indigo-900)',
                      flexShrink: 0,
                    }}
                  >
                    <Check size={16} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <button
        type="button"
        onClick={toggleA11y}
        aria-pressed={state.a11yMode}
        className="ss-card ss-card-interactive"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          background: state.a11yMode ? 'var(--indigo-50)' : 'var(--white)',
          borderColor: state.a11yMode ? 'var(--indigo-700)' : 'var(--line)',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: 'var(--indigo-900)' }}>
          <Accessibility size={22} color="#3730A3" />
          <span>{t('welcome.a11yToggle')}</span>
        </span>
        <span
          className={`ss-chip ${state.a11yMode ? 'ss-chip-indigo' : ''}`}
          style={{ minHeight: 30, padding: '2px 10px' }}
        >
          {state.a11yMode ? 'ON' : 'OFF'}
        </span>
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="ss-btn"
          style={{
            minHeight: 56,
            width: '100%',
            background: '#FFFFFF',
            color: 'var(--indigo-900)',
            border: '1.5px solid var(--line)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"/>
          </svg>
          <span>{t('welcome.continueGoogle')}</span>
        </button>

        <p style={{ textAlign: 'center', fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
          {t('welcome.neverPost')}
        </p>

        <button
          type="button"
          onClick={handleBuyerDemo}
          className="ss-btn ss-btn-secondary"
          style={{ minHeight: 48, marginTop: 4, fontSize: 'var(--fs-body)' }}
        >
          <Sparkles size={18} />
          <span>{t('welcome.demoBuyerSwitch')}</span>
        </button>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', paddingTop: 6, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/how-it-works" style={{ fontWeight: 700 }}>{t('footer.howItWorks')}</Link>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
          <Link to="/start/sites" style={{ fontWeight: 700 }}>{t('footer.sites')}</Link>
        </div>
      </div>
    </div>
  );
}
