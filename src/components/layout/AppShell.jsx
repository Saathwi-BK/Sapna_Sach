import React from 'react';
import {
  Heart, Home, LocateFixed, LogIn, LogOut, MessageCircle, MessageCircleHeart, Package, Rocket, Settings, Sparkles, Store, User, UserCircle, WifiOff,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { SunSeedLogo } from '../ui/BrandMark';
import { CelebrationLayer } from '../ui/CelebrationLayer';
import { SiteFooter } from './SiteFooter';
import { LanguageSwitch } from '../ui/LanguageSwitch';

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
          <SunSeedLogo size={44} />
          <div>
            <p className="font-heading" style={{ fontSize: 'var(--fs-display)', lineHeight: 1.1, fontWeight: 700, color: 'var(--indigo-900)' }}>{t('app.name')}</p>
            <p style={{ color: 'var(--indigo-700)', fontWeight: 600 }}>{t('app.tagline')}</p>
          </div>
        </div>
        <LanguageSwitch style={{ alignSelf: 'flex-start' }} />
        <SideMenu />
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

/** Left menu on computer screens: who is signed in, every main section, and Sign in / Sign out. */
function SideMenu() {
  const { t, state, isLiveUser, signOut } = useApp();
  const navigate = useNavigate();
  const u = state.user;
  const hasShop = Boolean(u?.hasShop);
  const sections = [
    [
      ['/home', Home, t('nav.home')],
      ['/start', Rocket, t('nav.start')],
      ['/match', Sparkles, t('nav.match')],
      ['/near-me', LocateFixed, t('ui.near.title')],
      ['/market', Store, t('nav.market')],
      ['/me', User, t('nav.me')],
    ],
    [
      ['/me/profile', UserCircle, t('ui.acc.myProfile')],
      hasShop ? ['/me/shop', Store, t('ui.acc.myShop')] : ['/onboarding/shop', Store, t('ui.acc.startMyShop')],
      ['/orders', Package, t('orders.title')],
      ['/chat', MessageCircle, t('chat.title')],
      ['/me/saved', Heart, t('saved.title')],
      ['/settings', Settings, t('me.settings')],
    ],
  ];
  const link = ([to, Icon, label]) => (
    <NavLink key={to} to={to} end={to === '/me'} className={({ isActive }) => `ss-side-link ${isActive ? 'is-active' : ''}`}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
  return (
    <nav aria-label="Side menu" className="ss-side-menu">
      <div className="ss-side-account">
        {isLiveUser ? (
          <>
            <span className="ss-side-caption">{t('ui.acc.signedInAs')}</span>
            <strong>{u?.name || t('ui.acc.you')}</strong>
          </>
        ) : (
          <>
            <strong>{t('ui.acc.notSignedInShort')}</strong>
            <button type="button" className="ss-btn ss-btn-primary" onClick={() => navigate('/signin?mode=email&next=/home')}>
              <LogIn size={18} aria-hidden="true" /> {t('ui.acc.signInOrCreate')}
            </button>
          </>
        )}
      </div>
      <div className="ss-side-group">{sections[0].map(link)}</div>
      <div className="ss-side-group">
        <span className="ss-side-caption">{t('ui.acc.myThings')}</span>
        {sections[1].map(link)}
      </div>
      {isLiveUser && (
        <button
          type="button"
          className="ss-side-link ss-side-signout"
          onClick={() => {
            signOut();
            navigate('/welcome');
          }}
        >
          <LogOut size={20} aria-hidden="true" />
          <span>{t('ui.acc.signOut')}</span>
        </button>
      )}
      <div className="ss-side-small">
        <Link to="/how-it-works">{t('footer.howItWorks')}</Link> · <Link to="/about">{t('footer.about')}</Link> · <Link to="/shops">{t('footer.shops')}</Link>
      </div>
    </nav>
  );
}
