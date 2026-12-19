import React from 'react';
import { Home, MessageCircleHeart, Rocket, Sparkles, Store, User, WifiOff } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { ArtisansHeroIllustration, SunSeedLogo } from '../ui/BrandMark';
import { CelebrationLayer } from '../ui/CelebrationLayer';
import { SiteFooter } from './SiteFooter';

export function AppShell({ children, showTabs = true }) {
  const { t, isOffline, toast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  // Show floating AI helper button on Home, Start, and Me (PRD Section 5.1)
  const showHelperFab =
    showTabs &&
    (location.pathname.startsWith('/home') ||
      location.pathname.startsWith('/start') ||
      location.pathname.startsWith('/me'));

  return (
    <div className="app-desktop-shell">
      {/* Optional Desktop Side Panel (PRD Section 1.4) */}
      <aside className="app-desktop-aside">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SunSeedLogo size={52} />
          <div>
            <p className="font-heading" style={{ fontSize: 'var(--fs-display)', lineHeight: 1.1, fontWeight: 700, color: 'var(--indigo-900)' }}>{t('app.name')}</p>
            <p style={{ color: 'var(--indigo-700)', fontWeight: 600 }}>{t('app.tagline')}</p>
          </div>
        </div>
        <ArtisansHeroIllustration />
        <div className="ss-card" style={{ background: 'rgba(255,255,255,0.82)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ fontWeight: 700, color: 'var(--indigo-900)' }}>
            {t('app.pitch')}
          </p>
          <nav aria-label="Header navigation" className="ss-hang-list" style={{ fontSize: 'var(--fs-caption)' }}>
            {[
              ['/home', t('breadcrumbs.home')],
              ['/how-it-works', t('footer.howItWorks')],
              ['/shops', t('footer.shops')],
              ['/start/sites', t('footer.sites')],
              ['/about', t('footer.about')],
            ].map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `ss-hang-row ${isActive ? 'is-selected' : ''}`}
                style={{ fontWeight: 700, minHeight: 40 }}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main Mobile-First Column */}
      <main className="app-phone-frame">
        {isOffline && (
          <div
            role="status"
            style={{
              background: 'var(--warning-bg)',
              color: 'var(--warning)',
              padding: '8px 14px',
              fontSize: 'var(--fs-caption)',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              borderBottom: '1px solid var(--warning-border)',
            }}
          >
            <WifiOff size={16} />
            <span>{t('common.offline')}</span>
          </div>
        )}

        {toast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              top: 14,
              left: 16,
              right: 16,
              zIndex: 90,
              background: 'var(--indigo-900)',
              color: 'var(--white)',
              padding: '12px 16px',
              borderRadius: 14,
              fontWeight: 600,
              fontSize: 'var(--fs-body)',
              boxShadow: 'var(--shadow-indigo)',
            }}
          >
            {toast.message}
          </div>
        )}

        <CelebrationLayer />

        <div className={`app-scroll-area ${showTabs ? '' : 'no-tabs'}`}>
          {children}
          <SiteFooter />
        </div>

        {showHelperFab && (
          <button
            type="button"
            className="ss-helper-fab"
            onClick={() => navigate('/helper')}
            aria-label={t('nav.helper')}
          >
            <MessageCircleHeart size={20} />
            <span>{t('nav.helper')}</span>
          </button>
        )}

        {showTabs && (
          <nav className="ss-tabbar" aria-label="Main navigation">
            <TabItem to="/home" icon={Home} label={t('nav.home')} />
            <TabItem to="/start" icon={Rocket} label={t('nav.start')} />
            <TabItem to="/match" icon={Sparkles} label={t('nav.match')} center />
            <TabItem to="/market" icon={Store} label={t('nav.market')} />
            <TabItem to="/me" icon={User} label={t('nav.me')} />
          </nav>
        )}
      </main>
    </div>
  );
}

function TabItem({ to, icon: Icon, label, center = false }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `ss-tab-item ${center ? 'ss-tab-center' : ''} ${isActive ? 'active' : ''}`
      }
    >
      {({ isActive }) => (
        <>
          {!center && isActive && <span className="ss-tab-dot" aria-hidden="true" />}
          <Icon size={center ? 22 : 20} strokeWidth={2.2} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
