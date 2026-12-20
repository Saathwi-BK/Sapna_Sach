import React, { useEffect, useState } from 'react';
import { LanguageSwitch } from '../../components/ui/LanguageSwitch';
import { StepsGuide } from '../../components/ui/StepsGuide';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Megaphone,
  MessageCircleHeart,
  PlusCircle,
  QrCode,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { fetchTodayTasks } from '../../lib/mockApi';
import { DemoDataChip, InlineSpeak, PrimaryButton } from '../../components/ui/Buttons';
import { InstallPrompt } from '../../components/ui/InstallPrompt';
import { UrgencyBadge } from '../../components/ui/UrgencyBadge';
import { WalkthroughSheet } from '../../components/voice/WalkthroughSheet';
import { Seo, buildWebAppSchema } from '../../components/seo/Seo';

export function HomePage() {
  const { state, t } = useApp();
  const navigate = useNavigate();
  const [todayData, setTodayData] = useState({ tasks: [], isMock: true });

  const name = state.user?.name || 'Lakshmi';
  const hasShop = Boolean(state.user?.hasShop);
  const newNearbySellers = state.sellers.filter((s) => s.isNew).slice(0, 2);

  useEffect(() => {
    fetchTodayTasks({ hasShop, unreadCount: state.threads.length }).then(setTodayData);
  }, [hasShop, state.threads.length]);

  // Determine single most important next step (PRD Section 7.26)
  const nextStep = !hasShop
    ? { text: t('home.nextStepShop'), to: '/onboarding/shop' }
    : state.completedPlanSteps.length < 3
    ? { text: t('home.nextStepAd'), to: '/me/ads' }
    : { text: t('home.nextStepPlan'), to: '/start/plan' };

  const journeySteps = [
    { label: t('home.jStart'), done: state.completedPlanSteps.length >= 1 },
    { label: t('home.jShop'), done: hasShop },
    { label: t('home.jPromote'), done: false },
    { label: t('home.jCustomer'), done: state.offers.some((o) => o.status === 'accepted') },
  ];

  return (
    <div className="page-pad" style={{ paddingTop: 16 }}>
      <Seo
        title={t('seo.homeTitle')}
        description={t('seo.homeDesc')}
        canonicalPath="/home"
        jsonLd={[buildWebAppSchema(t('seo.homeDesc'))]}
      />
      <WalkthroughSheet screenKey="home" />

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 6 }}>
        <StepsGuide />
        <LanguageSwitch />
      </div>

      {/* 1. Greeting with speaker button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h1 style={{ fontSize: 'var(--fs-h1)' }}>{t('home.greeting', { name })}</h1>
          <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{t('app.tagline')}</p>
        </div>
        <InlineSpeak text={`${t('home.greeting', { name })}. ${nextStep.text}`} />
      </div>

      {/* Near me: buyers, shops and festivals around you */}
      <button
        type="button"
        className="ss-card"
        onClick={() => navigate('/near-me')}
        style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', border: '2px solid var(--indigo-700)' }}
      >
        <span aria-hidden="true" style={{ fontSize: 28 }}>📍</span>
        <span style={{ display: 'flex', flexDirection: 'column' }}>
          <strong style={{ color: 'var(--indigo-900)' }}>{t('ui.near.title')}</strong>
          <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{t('ui.near.homeSub')}</span>
        </span>
      </button>

      {/* 2. Next step card (saffron, large) */}
      <section
        className="ss-card"
        style={{
          backgroundColor: 'var(--saffron-100)',
          backgroundImage: 'var(--grad-next-step)',
          borderColor: 'var(--saffron-500)',
          boxShadow: 'var(--shadow-saffron)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="ss-chip ss-chip-saffron" style={{ background: '#FFFFFF', minHeight: 28 }}>
            <Sparkles size={14} /> {t('home.nextStepLabel')}
          </span>
        </div>
        <h2 style={{ fontSize: 'var(--fs-h2)', lineHeight: 'var(--lh-h2)' }}>{nextStep.text}</h2>
        <PrimaryButton icon={ArrowRight} onClick={() => navigate(nextStep.to)}>
          {t('home.nextStepButton')}
        </PrimaryButton>
      </section>

      {/* 3. Journey progress strip */}
      <section className="ss-card">
        <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)', marginBottom: 'var(--space-3)' }}>
          {t('home.journeyTitle')}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, textAlign: 'center' }}>
          {journeySteps.map((st, idx) => (
            <div key={st.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 99,
                  background: st.done ? 'var(--success)' : 'var(--cream-50)',
                  border: st.done ? 'none' : '1.5px solid var(--line)',
                  color: st.done ? '#FFFFFF' : 'var(--indigo-900)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 'var(--fs-caption)',
                }}
              >
                {st.done ? <CheckCircle2 size={18} /> : idx + 1}
              </div>
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: st.done ? 700 : 500, lineHeight: 1.25 }}>
                {st.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* F12 Seller "Today" Card */}
      {todayData.tasks.length > 0 && (
        <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('today.title')}</h2>
            {todayData.isMock && <DemoDataChip />}
          </div>
          {todayData.tasks.map((task) => (
            <div
              key={task.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: '8px 10px',
                borderRadius: 12,
                background: 'var(--cream-50)',
                border: '1px solid var(--line)',
              }}
            >
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 600, color: 'var(--indigo-900)' }}>
                {task.title}
              </span>
              <button
                type="button"
                className="ss-chip ss-chip-saffron"
                onClick={() => navigate(task.route)}
              >
                {t('today.doIt')}
              </button>
            </div>
          ))}
        </section>
      )}

      {/* F8 Installable PWA Prompt (shown from 2nd visit) */}
      <InstallPrompt />

      {/* 4. Quick actions (icons + words, includes Share QR F4) */}
      <section>
        <h2 style={{ fontSize: 'var(--fs-h2)', marginBottom: 10 }}>{t('home.quickActions')}</h2>
        <div className="ss-qa-grid">
          <QuickAction icon={Megaphone} label={t('home.qaAd')} onClick={() => navigate('/me/ads')} />
          <QuickAction icon={QrCode} label="Share QR" onClick={() => navigate('/me/share')} />
          <QuickAction icon={Search} label={t('home.qaFind')} onClick={() => navigate('/match')} />
          <QuickAction icon={PlusCircle} label={t('home.qaNeed')} onClick={() => navigate('/market/wanted/new')} />
        </div>
      </section>

      {/* 5. New and Nearby carousel */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('home.newAndNearby')}</h2>
          <DemoDataChip />
        </div>
        <div className="h-scroll">
          {newNearbySellers.map((seller) => (
            <button
              key={seller.id}
              type="button"
              className="ss-card ss-card-interactive"
              onClick={() => navigate(`/shop/${seller.slug || seller.id}`)}
              style={{
                minWidth: 250,
                borderColor: 'var(--saffron-500)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, width: '100%' }}>
                <span className="ss-chip ss-chip-founding" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>
                  <Award size={13} /> {t('match.foundingSeller')}
                </span>
                <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{seller.distanceKm} km</span>
              </div>
              <strong style={{ color: 'var(--indigo-900)', fontSize: 'var(--fs-body)' }}>{seller.shopName}</strong>
              <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)', lineHeight: 'var(--lh-caption)', whiteSpace: 'normal' }}>{seller.story}</p>
              {seller.foundingUntilDays > 0 && (
                <div>
                  <UrgencyBadge daysDelta={seller.foundingUntilDays} />
                </div>
              )}
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>
                {seller.priceRange} · {seller.city}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Seasonal / festival banner */}
      <section
        className="ss-card ss-on-dark"
        style={{
          background: 'var(--indigo-700)',
          color: 'var(--white)',
          border: 'none',
          boxShadow: 'var(--shadow-indigo)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
        }}
      >
        <p style={{ fontSize: 'var(--fs-body)', fontWeight: 600 }}>🪔 {t('home.festivalBanner')}</p>
        <button
          type="button"
          className="ss-btn ss-btn-primary ss-btn-compact"
          onClick={() => navigate('/me/ads/festival')}
        >
          {t('home.festivalCta')}
        </button>
      </section>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
        <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
        <Link to="/how-it-works" style={{ fontWeight: 700 }}>{t('footer.howItWorks')}</Link>
        <Link to="/start/sites" style={{ fontWeight: 700 }}>{t('footer.sites')}</Link>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="ss-card ss-card-interactive"
      style={{
        padding: 'var(--space-3) var(--space-2)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        minHeight: 84,
        textAlign: 'center',
      }}
    >
      <span
        style={{
          width: 40,
          height: 40,
          borderRadius: 99,
          background: 'var(--saffron-100)',
          color: 'var(--indigo-900)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={20} />
      </span>
      <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-900)', lineHeight: 1.25, whiteSpace: 'nowrap' }}>
        {label}
      </span>
    </button>
  );
}
