import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Megaphone,
  MessageCircleHeart,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { DemoDataChip, InlineSpeak, PrimaryButton } from '../../components/ui/Buttons';

export function HomePage() {
  const { state, t } = useApp();
  const navigate = useNavigate();

  const name = state.user?.name || 'Lakshmi';
  const hasShop = Boolean(state.user?.hasShop);
  const newNearbySellers = state.sellers.filter((s) => s.isNew).slice(0, 2);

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
      {/* 1. Greeting with speaker button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h1 style={{ fontSize: '1.55rem' }}>{t('home.greeting', { name })}</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-500)' }}>{t('app.tagline')}</p>
        </div>
        <InlineSpeak text={`${t('home.greeting', { name })}. ${nextStep.text}`} />
      </div>

      {/* 2. Next step card (saffron, large) */}
      <section
        className="ss-card"
        style={{
          background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
          borderColor: '#F59E0B',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="ss-chip ss-chip-saffron" style={{ background: '#FFFFFF', minHeight: 28 }}>
            <Sparkles size={14} /> {t('home.nextStepLabel')}
          </span>
        </div>
        <h2 style={{ fontSize: '1.22rem', lineHeight: 1.35 }}>{nextStep.text}</h2>
        <PrimaryButton icon={ArrowRight} onClick={() => navigate(nextStep.to)}>
          {t('home.nextStepButton')}
        </PrimaryButton>
      </section>

      {/* 3. Journey progress strip */}
      <section className="ss-card" style={{ padding: '12px 14px' }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--indigo-700)', marginBottom: 10 }}>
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
                  fontSize: '0.84rem',
                }}
              >
                {st.done ? <CheckCircle2 size={18} /> : idx + 1}
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: st.done ? 700 : 500, lineHeight: 1.2 }}>
                {st.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Quick actions (4 round buttons, icons + words) */}
      <section>
        <h2 style={{ fontSize: '1.05rem', marginBottom: 10 }}>{t('home.quickActions')}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          <QuickAction icon={Megaphone} label={t('home.qaAd')} onClick={() => navigate('/me/ads')} />
          <QuickAction icon={Search} label={t('home.qaFind')} onClick={() => navigate('/match')} />
          <QuickAction icon={PlusCircle} label={t('home.qaNeed')} onClick={() => navigate('/market/wanted/new')} />
          <QuickAction icon={MessageCircleHeart} label={t('home.qaHelper')} onClick={() => navigate('/helper')} />
        </div>
      </section>

      {/* 5. New and Nearby carousel */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ fontSize: '1.08rem' }}>{t('home.newAndNearby')}</h2>
          <DemoDataChip />
        </div>
        <div className="h-scroll">
          {newNearbySellers.map((seller) => (
            <div
              key={seller.id}
              className="ss-card ss-card-interactive"
              onClick={() => navigate(`/shop/${seller.id}`)}
              style={{
                minWidth: 250,
                borderColor: 'var(--saffron-500)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="ss-chip ss-chip-founding" style={{ minHeight: 26, fontSize: '0.72rem' }}>
                  <Award size={13} /> {t('match.foundingSeller')}
                </span>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>{seller.distanceKm} km</span>
              </div>
              <strong style={{ color: 'var(--indigo-900)', fontSize: '1.02rem' }}>{seller.shopName}</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-700)', lineHeight: 1.4 }}>{seller.story}</p>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--indigo-700)' }}>
                {seller.priceRange} · {seller.city}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Seasonal / festival banner */}
      <section
        className="ss-card"
        style={{
          background: 'var(--indigo-700)',
          color: 'var(--white)',
          border: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <p style={{ fontSize: '0.96rem', fontWeight: 600 }}>🪔 {t('home.festivalBanner')}</p>
        <button
          type="button"
          className="ss-btn ss-btn-primary ss-btn-compact"
          onClick={() => navigate('/me/ads/festival')}
        >
          {t('home.festivalCta')}
        </button>
      </section>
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
        padding: '10px 6px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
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
      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--indigo-900)', lineHeight: 1.2 }}>
        {label}
      </span>
    </button>
  );
}
