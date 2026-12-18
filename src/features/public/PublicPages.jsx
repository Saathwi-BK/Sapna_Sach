import React from 'react';
import { ArrowRight, Compass, Home, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { DemoDataChip, PageHeader, PrimaryButton, SecondaryButton } from '../../components/ui/Buttons';
import { EmptyIllustration } from '../../components/ui/BrandMark';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { Seo, buildWebAppSchema } from '../../components/seo/Seo';

export function AboutPage() {
  const { t } = useApp();
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.about'), to: '/about' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.aboutTitle')}
        description={t('seo.aboutDesc')}
        canonicalPath="/about"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('footer.about')} backTo="/home" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('app.tagline')}</h2>
          <p>{t('public.aboutIntro')}</p>
          <blockquote style={{ color: 'var(--indigo-900)', fontWeight: 500 }}>{t('app.pitch')}</blockquote>
        </div>

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('notFound.linksTitle')}</h2>
          <Link to="/how-it-works" className="ss-btn ss-btn-primary">
            <Sparkles size={18} /> <span>{t('footer.howItWorks')}</span>
          </Link>
          <Link to="/shops" className="ss-btn ss-btn-secondary">
            <Store size={18} /> <span>{t('footer.shops')}</span>
          </Link>
          <Link to="/start/sites" style={{ fontWeight: 700, paddingTop: 4 }}>
            {t('footer.sites')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const { t } = useApp();
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.howItWorks'), to: '/how-it-works' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.howTitle')}
        description={t('seo.howDesc')}
        canonicalPath="/how-it-works"
        jsonLd={[buildWebAppSchema(t('seo.howDesc')), buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('footer.howItWorks')} backTo="/home" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        {[t('public.howStep1'), t('public.howStep2'), t('public.howStep3')].map((step) => (
          <div key={step} className="ss-card">
            <p style={{ fontWeight: 600, color: 'var(--indigo-900)' }}>{step}</p>
          </div>
        ))}

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('home.quickActions')}</h2>
          <Link to="/start" className="ss-btn ss-btn-primary">
            <Compass size={18} /> <span>{t('start.title')}</span>
          </Link>
          <Link to="/match" className="ss-btn ss-btn-secondary">
            <ArrowRight size={18} /> <span>{t('match.title')}</span>
          </Link>
          <Link to="/shops" style={{ fontWeight: 700, paddingTop: 4 }}>
            {t('footer.shops')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ShopsDirectoryPage() {
  const { state, t } = useApp();
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.shops'), to: '/shops' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.shopsTitle')}
        description={t('seo.shopsDesc')}
        canonicalPath="/shops"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('footer.shops')} backTo="/home" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        {state.sellers.map((seller) => (
          <Link
            key={seller.id}
            to={`/shop/${seller.slug || seller.id}`}
            className="ss-card ss-card-interactive"
            style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 6 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h2 style={{ fontSize: 'var(--fs-h2)' }}>{seller.shopName}</h2>
              {seller.isDemo && <DemoDataChip />}
            </div>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)' }}>{seller.story}</p>
            <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>
              {seller.city} · {seller.priceRange}
            </span>
          </Link>
        ))}

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Link to="/match" style={{ fontWeight: 700 }}>
            {t('match.title')}
          </Link>
          <Link to="/market" style={{ fontWeight: 700 }}>
            {t('market.title')}
          </Link>
          <Link to="/how-it-works" style={{ fontWeight: 700 }}>
            {t('footer.howItWorks')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useApp();
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.privacy'), to: '/privacy' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.privacyTitle')}
        description={t('seo.privacyDesc')}
        canonicalPath="/privacy"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('footer.privacy')} backTo="/home" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={22} color="var(--success)" aria-hidden="true" />
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('offer.phoneHidden')}</h2>
          </div>
          <p>{t('public.privacyBody')}</p>
        </div>

        <div className="ss-card" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <Link to="/terms" style={{ fontWeight: 700 }}>{t('footer.terms')}</Link>
          <Link to="/about" style={{ fontWeight: 700 }}>{t('footer.about')}</Link>
          <Link to="/home" style={{ fontWeight: 700 }}>{t('breadcrumbs.home')}</Link>
        </div>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { t } = useApp();
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.terms'), to: '/terms' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.termsTitle')}
        description={t('seo.termsDesc')}
        canonicalPath="/terms"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('footer.terms')} backTo="/home" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        <div className="ss-card">
          <h2 style={{ fontSize: 'var(--fs-h2)', marginBottom: 8 }}>{t('common.aiTag')}</h2>
          <p>{t('public.termsBody')}</p>
        </div>

        <div className="ss-card" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <Link to="/privacy" style={{ fontWeight: 700 }}>{t('footer.privacy')}</Link>
          <Link to="/start/sites" style={{ fontWeight: 700 }}>{t('footer.sites')}</Link>
          <Link to="/home" style={{ fontWeight: 700 }}>{t('breadcrumbs.home')}</Link>
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const missingShop = Boolean(location.state?.missingShop);

  return (
    <div>
      <Seo
        title={t('seo.notFoundTitle')}
        description={t('seo.notFoundDesc')}
        canonicalPath="/404"
        noindex
      />
      <PageHeader title={missingShop ? t('notFound.missingShop') : t('notFound.heading')} />
      <div className="page-pad">
        <div className="ss-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: 24 }}>
          <EmptyIllustration />
          <p>{t('notFound.body')}</p>
          <PrimaryButton icon={Home} onClick={() => navigate('/home')}>
            {t('notFound.goHome')}
          </PrimaryButton>
          <SecondaryButton icon={Compass} onClick={() => navigate('/match')}>
            {t('notFound.exploreStart')}
          </SecondaryButton>
        </div>

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('notFound.linksTitle')}</h2>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
          <Link to="/start" style={{ fontWeight: 700 }}>{t('start.title')}</Link>
          <Link to="/start/sites" style={{ fontWeight: 700 }}>{t('footer.sites')}</Link>
          <Link to="/about" style={{ fontWeight: 700 }}>{t('footer.about')}</Link>
        </div>
      </div>
    </div>
  );
}
