import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

export function SiteFooter() {
  const { t } = useApp();

  const links = [
    { to: '/home', label: t('breadcrumbs.home') },
    { to: '/about', label: t('footer.about') },
    { to: '/how-it-works', label: t('footer.howItWorks') },
    { to: '/shops', label: t('footer.shops') },
    { to: '/start/sites', label: t('footer.sites') },
    { to: '/privacy', label: t('footer.privacy') },
    { to: '/terms', label: t('footer.terms') },
  ];

  return (
    <footer
      style={{
        marginTop: 24,
        padding: '16px 16px 24px',
        borderTop: '1px solid var(--line)',
        background: 'rgba(255, 255, 255, 0.65)',
        fontSize: 'var(--fs-caption)',
        fontWeight: 500,
      }}
    >
      <nav aria-label="Footer navigation" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', justifyContent: 'center' }}>
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            style={{ color: 'var(--indigo-700)', fontWeight: 600, textDecoration: 'none', padding: '4px 2px' }}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <p style={{ textAlign: 'center', color: 'var(--ink-500)', marginTop: 8, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
        {t('app.name')} — {t('app.tagline')}
      </p>
    </footer>
  );
}
