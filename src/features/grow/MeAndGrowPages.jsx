import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  ChevronRight,
  FileText,
  Heart,
  HeartPulse,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  PhoneCall,
  QrCode,
  RefreshCw,
  Send,
  Settings as SettingsIcon,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Users,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useLive } from '../../hooks/useLive';
import { build } from '../../lib/api';
import { TRUSTED_SITES } from '../../data/demoData';
import { LANGUAGES, SPOKEN_GREETINGS, getLanguageMeta } from '../../lib/i18n';
import { getVoicePref, setVoicePref, speakAloud, usesAiVoice, voicesFor } from '../../lib/voicePrefs';
import { hasSession, LIVE } from '../../lib/api';
import { generateUniqueSlug } from '../../lib/slug';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { Seo, buildShopSchema } from '../../components/seo/Seo';
import { generateHelperReply } from '../../lib/aiEngine';
import { NeedShop } from '../../components/ui/NeedShop';
import {
  AIBox,
  BottomSheet,
  DemoDataChip,
  EstimateChip,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { ListingCard, TrustedLinkCard } from '../../components/cards/Cards';
import { MicButton } from '../../components/voice/VoiceControls';
import { WalkthroughSheet } from '../../components/voice/WalkthroughSheet';

const BRAND_PALETTES = [
  { name: 'Saffron Glow', primary: '#F59E0B', accent: '#3730A3', bg: '#FFF8EC' },
  { name: 'Deep Indigo', primary: '#3730A3', accent: '#F59E0B', bg: '#EEF2FF' },
  { name: 'Marigold Spice', primary: '#D97706', accent: '#1E1B4B', bg: '#FEF3C7' },
  { name: 'Festival Coral', primary: '#F97316', accent: '#3730A3', bg: '#FFF7ED' },
  { name: 'Mint Trust', primary: '#2B7549', accent: '#1E1B4B', bg: '#E7F3EA' },
  { name: 'Royal Plum', primary: '#6D28D9', accent: '#F59E0B', bg: '#F5F3FF' },
];

export function MeHubPage() {
  const { state, updateUser, myShop, isLiveUser, t } = useApp();
  const navigate = useNavigate();

  const role = state.user?.roleMode || 'dreamer';
  // A real account without a shop yet: offer to make one instead of showing someone else's.
  const noShopYet = isLiveUser && !state.user?.hasShop;

  const links = [
    noShopYet
      ? { icon: Store, label: t('me.myShop'), sub: t('ui.me.noShopYet'), to: '/start' }
      : { icon: Store, label: t('me.myShop'), sub: myShop?.shopName, to: `/shop/${myShop?.slug || myShop?.id || 'lakshmi-home-bakes'}` },
    { icon: Users, label: t('ui.near.title'), sub: t('ui.near.sub'), to: '/near-me' },
    { icon: QrCode, label: t('shareCard.title'), sub: t('shareCard.subtitle'), to: '/me/share' },
    { icon: FileText, label: t('catalogue.title'), sub: t('ui.mehub.catalogueSub'), to: '/me/catalogue' },
    { icon: Package, label: t('orders.title'), sub: t('ui.mehub.ordersSub', { n: (state.orders || []).length }), to: '/orders' },
    { icon: Heart, label: t('saved.title'), sub: t('ui.mehub.savedSub', { n: (state.savedSellers || []).length }), to: '/me/saved' },
    { icon: Palette, label: t('me.brandKit'), sub: t('ui.mehub.brandSub'), to: '/me/shop' },
    { icon: Megaphone, label: t('me.adMaker'), sub: t('ui.mehub.adsSub'), to: '/me/ads' },
    { icon: Calendar, label: t('me.festivalPlanner'), sub: t('ui.mehub.festivalSub'), to: '/me/ads/festival' },
    { icon: Users, label: t('me.socialSetup'), sub: t('ui.mehub.socialSub'), to: '/me/social-setup' },
    { icon: MessageSquare, label: t('chat.title'), sub: t('ui.mehub.chatSub', { n: state.threads.length }), to: '/chat' },
    { icon: HeartPulse, label: t('me.healthScore'), sub: t('ui.mehub.healthSub'), to: '/me/health' },
    { icon: Users, label: t('ui.mehub.mentors'), sub: t('ui.mehub.mentorsSub'), to: '/me/mentors' },
    { icon: HeartPulse, label: t('ui.mehub.coach'), sub: t('ui.mehub.coachSub'), to: '/me/coach' },
    { icon: Users, label: t('ui.mehub.verify'), sub: t('ui.mehub.verifySub'), to: '/me/verify' },
    { icon: Heart, label: t('ui.mehub.spotlight'), sub: t('ui.mehub.spotlightSub'), to: '/spotlight' },
    { icon: Package, label: t('ui.mehub.groupBuy'), sub: t('ui.mehub.groupBuySub'), to: '/group-buys' },
    { icon: Package, label: t('ui.mehub.dispute'), sub: t('ui.mehub.disputeSub'), to: '/disputes' },
    { icon: HeartPulse, label: t('ui.mehub.impact'), sub: t('ui.mehub.impactSub'), to: '/impact' },
    { icon: SettingsIcon, label: t('me.settings'), sub: t('ui.mehub.settingsSub'), to: '/settings' },
  ];

  return (
    <div>
      <Seo title={`${t('me.title')} | Sapne Sach`} canonicalPath="/me" noindex />
      <WalkthroughSheet screenKey="me" />
      <PageHeader title={t('me.title')} />
      <div className="page-pad">
        <AccountCard />
        {/* Role Mode Switcher (PRD Section 2) */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>
            {t('me.roleMode')}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            {[
              ['dreamer', t('me.roleDreamer')],
              ['seller', t('me.roleSeller')],
              ['buyer', t('me.roleBuyer')],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => updateUser({ roleMode: id })}
                className={`ss-chip ${role === id ? 'ss-chip-saffron' : ''}`}
                style={{ flex: '1 1 auto', justifyContent: 'center', fontWeight: 700 }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="ss-card ss-hang-list" style={{ paddingBlock: 'var(--space-2)' }}>
          {links.map((item, idx) => {
            const Icon = item.icon;
            const isSelected = idx === 0;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => navigate(item.to)}
                className={`ss-hang-row ${isSelected ? 'is-selected' : ''}`}
              >
                <span
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    background: 'var(--saffron-100)',
                    color: 'var(--indigo-900)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={20} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ color: 'var(--indigo-900)' }}>{item.label}</strong>
                  <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{item.sub}</div>
                </div>
                <ChevronRight size={19} color="var(--ink-500)" style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function MyShopEditorPage() {
  const { state, isLiveUser, t } = useApp();
  if (isLiveUser && !state.user?.hasShop) {
    return (
      <div>
        <Seo title={`${t('me.brandKit')} | Sapne Sach`} canonicalPath="/me/shop" noindex />
        <PageHeader title={t('me.brandKit')} backTo="/me" />
        <div className="page-pad">
          <NeedShop what={t('me.brandKit')} />
        </div>
      </div>
    );
  }
  return <MyShopEditorInner />;
}

function MyShopEditorInner() {
  const { state, myShop, isLiveUser, updateSellerProfile, showToast, t } = useApp();
  const navigate = useNavigate();

  const [shopName, setShopName] = useState(myShop?.shopName || '');
  const [story, setStory] = useState(myShop?.story || '');
  const [city, setCity] = useState(myShop?.city || state.user?.city || '');
  const [palette, setPalette] = useState(myShop?.brandColors || BRAND_PALETTES[0]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Real accounts: start from the shop saved on the server.
  useEffect(() => {
    if (!isLiveUser) return;
    build.get('/shop').then((s) => {
      if (!s) return;
      if (s.name) setShopName(s.name);
      if (s.description) setStory(s.description);
    }).catch(() => {});
  }, [isLiveUser]);

  const handleSave = async () => {
    if (shopName.trim().length < 2) {
      setSaveError(t('ui.shopEdit.nameNeeded'));
      return;
    }
    setSaveError('');
    if (isLiveUser) {
      setSaving(true);
      try {
        const cur = await build.get('/shop');
        await build.put('/shop', {
          name: shopName.trim(),
          category: cur?.category || state.user?.shopCategory || 'other',
          description: story.trim(),
          languages: cur?.languages?.length ? cur.languages : [state.lang],
          status: cur?.status || 'published',
        });
      } catch (e) {
        setSaving(false);
        setSaveError(e?.message || t('ui.signin.error'));
        return;
      }
      setSaving(false);
    }
    const otherSlugs = state.sellers.filter((s) => s.id !== myShop?.id).map((s) => s.slug);
    const nextSlug = isLiveUser ? myShop?.id : generateUniqueSlug(shopName, otherSlugs);
    if (myShop?.id) updateSellerProfile(myShop.id, { shopName, story, city, brandColors: palette, ...(isLiveUser ? {} : { slug: nextSlug }) });
    showToast(t('ui.shopEdit.saved'));
    if (nextSlug) navigate(`/shop/${nextSlug}`);
  };

  return (
    <div>
      <Seo title={`${t('me.brandKit')} | Sapne Sach`} canonicalPath="/me/shop" noindex />
      <PageHeader title={t('me.brandKit')} backTo="/me" />
      <div className="page-pad">
        {/* Live Logo Preview */}
        <div
          className="ss-card"
          style={{
            background: palette.bg,
            borderColor: palette.primary,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: palette.primary,
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-heading)',
              fontSize: 'var(--fs-display)',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {shopName.charAt(0) || 'S'}
          </div>
          <div>
            <h2 style={{ color: palette.accent }}>{shopName}</h2>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{city}</p>
          </div>
        </div>

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="ss-label">{t('ui.shopEdit.name')}</label>
            <input className="ss-input" value={shopName} onChange={(e) => setShopName(e.target.value)} />
          </div>
          <div>
            <label className="ss-label">{t('ui.shopEdit.city')}</label>
            <input className="ss-input" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <label className="ss-label">{t('ui.shopEdit.story')}</label>
            <textarea className="ss-textarea" value={story} onChange={(e) => setStory(e.target.value)} />
          </div>

          <div>
            <label className="ss-label">{t('ui.shopEdit.colours')}</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {BRAND_PALETTES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setPalette(p)}
                  className="ss-chip"
                  style={{
                    justifyContent: 'center',
                    borderColor: palette.primary === p.primary ? p.primary : 'var(--line)',
                    borderWidth: palette.primary === p.primary ? 2 : 1,
                    background: p.bg,
                  }}
                >
                  <span style={{ width: 14, height: 14, borderRadius: 99, background: p.primary }} />
                  <span style={{ fontSize: 'var(--fs-caption)' }}>{p.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {saveError && <p role="alert" style={{ color: 'var(--danger, #B42318)', margin: 0 }}>{saveError}</p>}
        <PrimaryButton icon={Check} onClick={handleSave} loading={saving}>
          {t('ui.shopEdit.save')}
        </PrimaryButton>
      </div>
    </div>
  );
}

export function PublicShopPage() {
  const { slug } = useParams();
  const { state, addReview, showToast, t } = useApp();
  const navigate = useNavigate();

  const seller = state.sellers.find((s) => s.slug === slug || s.id === slug);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stars, setStars] = useState(5);
  const [reviewText, setReviewText] = useState('');

  if (seller && seller.slug && slug !== seller.slug) {
    return <Navigate to={`/shop/${seller.slug}`} replace />;
  }

  if (!seller) {
    return <Navigate to="/404" state={{ missingShop: true }} replace />;
  }

  const shopListings = state.listings.filter((l) => l.sellerId === seller.id);
  const shopReviews = state.reviews.filter((r) => r.sellerId === seller.id);
  const realReviews = shopReviews.filter((r) => r.verified && !r.isDemo && !seller.isDemo);
  const shopSlug = seller.slug || seller.id;
  const shopCrumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.shops'), to: '/shops' },
    { label: seller.shopName, to: `/shop/${shopSlug}` },
  ];
  const shopSchema = buildShopSchema(seller, shopListings, realReviews);

  const shareShop = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: seller.shopName, text: seller.story, url });
        return;
      } catch {
        // fallback
      }
    }
    navigator.clipboard?.writeText(url);
    showToast('Shop link copied!');
  };

  const digits = (seller.phone || '+919840123456').replace(/\D/g, '');

  return (
    <div style={{ paddingBottom: 80 }}>
      <Seo
        title={`${seller.shopName} — ${seller.city} | Sapne Sach`}
        description={seller.story || t('seo.shopsDesc')}
        canonicalPath={`/shop/${shopSlug}`}
        type="business.business"
        noindex={Boolean(seller.isDemo)}
        jsonLd={[buildBreadcrumbJsonLd(shopCrumbs), ...(shopSchema ? [shopSchema] : [])]}
      />
      <PageHeader
        title={seller.shopName}
        backTo={-1}
        rightSlot={
          <button type="button" className="ss-chip" onClick={shareShop}>
            <Share2 size={16} /> {t('common.share')}
          </button>
        }
      />
      <Breadcrumbs items={shopCrumbs} />

      <div className="page-pad">
        {!seller.isDemo && (
          <a href={`/report?type=shop&id=${encodeURIComponent(seller.userId || seller.id)}`} style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)', alignSelf: 'flex-end' }}>
            Report this shop
          </a>
        )}
        {/* Hero Cover */}
        <div
          className="ss-card"
          style={{
            background: seller.brandColors?.bg || 'var(--saffron-100)',
            borderColor: seller.brandColors?.primary || 'var(--saffron-500)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 18,
                background: seller.brandColors?.primary || '#F59E0B',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-heading)',
                fontSize: 'var(--fs-display)',
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {seller.shopName.charAt(0)}
            </div>
            <div style={{ flex: '1 1 160px', minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {seller.isNew && (
                  <span className="ss-chip ss-chip-founding" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>
                    <Award size={13} /> {t('match.foundingSeller')}
                  </span>
                )}
                {seller.isDemo && <DemoDataChip />}
              </div>
              <h2 style={{ marginTop: 4 }}>{seller.shopName}</h2>
              <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
                {seller.name} · {seller.city}
              </p>
            </div>
            <InlineSpeak text={`${seller.shopName}. ${seller.story}`} />
          </div>
          <p>{seller.story}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(seller.languages || []).map((l) => (
              <span key={l} className="ss-chip" style={{ minHeight: 28, fontSize: 'var(--fs-caption)' }}>
                Speaks {l.toUpperCase()}
              </span>
            ))}
          </div>
        </div>

        {/* Listings Grid */}
        <h2 style={{ fontSize: 'var(--fs-h2)' }}>Products & Services ({shopListings.length})</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--grid-gutter)' }}>
          {shopListings.map((l) => (
            <ListingCard key={l.id} listing={l} seller={seller} onClick={() => navigate(`/market/listing/${l.id}`)} />
          ))}
        </div>

        {/* Reviews & Trust (PRD Section 7.25) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('shop.reviews')}</h2>
          <button type="button" className="ss-chip ss-chip-saffron" onClick={() => setReviewOpen(true)}>
            {t('shop.writeReview')}
          </button>
        </div>

        <AIBox title={t('shop.aiReviewSummary')} speakText="Buyers love fresh taste, neat packing, and warm polite communication.">
          <blockquote style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--indigo-900)' }}>
            ⭐ <strong>{seller.rating || 4.9}</strong> ({shopReviews.length || seller.reviewCount} reviews) — Buyers love: <em>fresh homemade quality, less sugar option, on-time delivery</em>.
          </blockquote>
        </AIBox>

        {shopReviews.map((rev) => (
          <div key={rev.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{rev.author}</strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--warning)', fontWeight: 700 }}>
                <Star size={14} fill="#F59E0B" color="#F59E0B" /> {rev.rating}
              </span>
            </div>
            <blockquote style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)' }}>{rev.text}</blockquote>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
              <span>{rev.date}</span>
              {rev.verified && (
                <span style={{ color: 'var(--success)', fontWeight: 700, display: 'inline-flex', gap: 4 }}>
                  <ShieldCheck size={14} /> Verified buyer
                </span>
              )}
            </div>
          </div>
        ))}

        <div className="ss-card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
          <Link to="/how-it-works" style={{ fontWeight: 700 }}>{t('footer.howItWorks')}</Link>
        </div>

        {/* Sticky Call & WhatsApp Bar (PRD Section 7.4) */}
        <div
          className="ss-card"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 'var(--grid-gutter)',
            position: 'sticky',
            bottom: 'calc(var(--space-2) + env(safe-area-inset-bottom, 0px))',
            zIndex: 15,
            borderColor: 'var(--saffron-500)',
          }}
        >
          <a href={`tel:+${digits}`} className="ss-btn ss-btn-secondary ss-btn-compact">
            <PhoneCall size={18} /> {t('shop.call')}
          </a>
          <a
            href={`https://wa.me/${digits}?text=${encodeURIComponent(`Namaste ${seller.name}, I saw ${seller.shopName} on Sapne Sach!`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ss-btn ss-btn-success ss-btn-compact"
          >
            {t('shop.whatsapp')}
          </a>
        </div>
      </div>

      <BottomSheet open={reviewOpen} onClose={() => setReviewOpen(false)} title={t('shop.writeReview')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStars(n)}
                className="ss-chip"
                style={{ minWidth: 48, minHeight: 48, justifyContent: 'center' }}
              >
                <Star size={22} fill={n <= stars ? '#F59E0B' : 'none'} color="#F59E0B" />
              </button>
            ))}
          </div>
          <MicButton
            value={reviewText}
            onChange={setReviewText}
            onSubmit={(txt) => {
              addReview({ sellerId: seller.id, author: state.user?.name || 'Neighbour', rating: stars, text: txt });
              setReviewText('');
              setReviewOpen(false);
              showToast('Thank you for your review!');
            }}
            submitLabel="Post review"
          />
        </div>
      </BottomSheet>
    </div>
  );
}

export function HealthScorePage() {
  const { state, t } = useApp();
  const navigate = useNavigate();

  // Smart Price Helper (PRD Section 7.23)
  const [materials, setMaterials] = useState(280);
  const [packaging, setPackaging] = useState(40);
  const [hours, setHours] = useState(2);

  const cost = Number(materials) + Number(packaging) + Number(hours) * 80;
  const suggestedPrice = Math.round(cost * 1.3);

  // Live: Part 2's health score (feature 33), from fixed rules and Part 3's shop stats.
  const liveScore = useLive(() => build.get('/health-score'), []);
  const PART_LABELS = { profile: t('ui.health.profile'), response_time: t('ui.health.replies'), reviews: t('ui.health.reviews') };
  const score = liveScore.data?.score ?? (state.user?.hasShop ? 78 : 54);
  const factors = liveScore.data?.parts
    ? liveScore.data.parts.map((p) => ({ label: PART_LABELS[p.key] || p.key, pct: p.max ? Math.round((p.points / p.max) * 100) : 0 }))
    : [
        { label: t('ui.health.profile'), pct: state.user?.skill ? 90 : 50 },
        { label: t('ui.health.photos'), pct: state.user?.hasShop ? 85 : 30 },
        { label: t('ui.health.replies'), pct: 80 },
        { label: t('ui.health.reviews'), pct: 60 },
      ];

  return (
    <div>
      <Seo title={`${t('health.title')} | Sapne Sach`} canonicalPath="/me/health" noindex />
      <PageHeader title={t('health.title')} backTo="/me" />
      <div className="page-pad">
        {/* Circular Health Score (PRD Section 7.24) */}
        <div className="ss-card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: 99,
              background: `conic-gradient(var(--success) ${score * 3.6}deg, #E8DFCC 0deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 99,
                background: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-heading)',
                fontSize: 'var(--fs-h1)',
                fontWeight: 700,
                color: 'var(--indigo-900)',
              }}
            >
              {score}
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 'var(--fs-h2)' }}>{score >= 70 ? t('ui.health.good') : score >= 30 ? t('ui.health.growing') : t('ui.health.start')}</h2>
              <EstimateChip />
            </div>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 4 }}>
              {state.user?.hasShop ? t('ui.health.tipShop') : t('ui.health.tipNoShop')}
            </p>
          </div>
        </div>

        <div className="ss-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {factors.map((f) => (
            <div key={f.label} style={{ background: 'var(--cream-50)', padding: 10, borderRadius: 12 }}>
              <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{f.label}</div>
              <strong style={{ color: 'var(--indigo-900)', fontSize: 'var(--fs-body)' }}>{f.pct}%</strong>
            </div>
          ))}
        </div>

        {liveScore.live && (
          <PrimaryButton compact onClick={() => navigate('/me/coach')}>
            {t('ui.health.coach')}
          </PrimaryButton>
        )}

        {/* Weekly Tips */}
        <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('health.tipsTitle')}</h2>
        <div className="ss-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div>
            <strong>{t('ui.health.task')}</strong>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{t('ui.health.taskWhy')}</p>
          </div>
          <PrimaryButton compact onClick={() => navigate('/me/ads')}>
            {t('health.doNow')}
          </PrimaryButton>
        </div>

        {/* Smart Price Helper Calculator (PRD Section 7.23) */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('ui.health.priceTitle')}</h2>
            <EstimateChip />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div>
              <label className="ss-label" style={{ fontSize: 'var(--fs-caption)' }}>{t('ui.health.materials')}</label>
              <input type="number" className="ss-input" value={materials} onChange={(e) => setMaterials(e.target.value)} />
            </div>
            <div>
              <label className="ss-label" style={{ fontSize: 'var(--fs-caption)' }}>{t('ui.health.packing')}</label>
              <input type="number" className="ss-input" value={packaging} onChange={(e) => setPackaging(e.target.value)} />
            </div>
            <div>
              <label className="ss-label" style={{ fontSize: 'var(--fs-caption)' }}>{t('ui.health.hours')}</label>
              <input type="number" className="ss-input" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
          </div>
          <div className="ss-card" style={{ background: 'var(--info-bg)', borderColor: 'var(--info-border)' }}>
            <strong style={{ color: 'var(--indigo-900)' }}>{t('ui.health.fair', { n: suggestedPrice })}</strong>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 2 }}>
              {t('ui.health.fairWhy', { cost, lo: Math.round(suggestedPrice * 0.9), hi: Math.round(suggestedPrice * 1.15) })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HelperPage() {
  const { state, isLiveUser, t } = useApp();
  const [messages, setMessages] = useState([
    { id: 'h1', role: 'ai', text: t('ui.helper.hello'), siteIds: ['udyam'] },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const ask = async (qText) => {
    const q = (qText ?? input).trim();
    if (!q) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setLoading(true);
    try {
      let reply;
      if (isLiveUser) {
        // Real AI answer from the server (uses your shop and profile, and only trusted links).
        try {
          const r = await build.post('/assistant/chat', { message: q, language: state.lang }, { timeoutMs: 60000 });
          reply = { text: [r?.answer, r?.nextStep ? `👉 ${r.nextStep}` : ''].filter(Boolean).join('\n\n'), siteIds: [] };
        } catch (e) {
          reply = { text: e?.code === 'ai_daily_limit' ? e.message : t('ui.helper.busy'), siteIds: [] };
        }
      } else {
        reply = await generateHelperReply(q, state.lang);
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'ai', text: reply.text, siteIds: reply.siteIds },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Seo title={`${t('helper.title')} | Sapne Sach`} canonicalPath="/helper" noindex />
      <PageHeader title={t('helper.title')} backTo={-1} />
      <div className="page-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[t('ui.helper.q1'), t('ui.helper.q2'), t('ui.helper.q3')].map((chip) => (
            <button key={chip} type="button" className="ss-chip ss-chip-saffron" onClick={() => ask(chip)}>
              {chip}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {messages.map((m) => (
            <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                className="ss-card"
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  background: m.role === 'user' ? 'var(--saffron-100)' : 'var(--indigo-50)',
                  borderColor: m.role === 'user' ? 'var(--saffron-500)' : 'var(--info-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <strong style={{ fontSize: 'var(--fs-caption)', color: 'var(--indigo-700)' }}>
                    {m.role === 'user' ? t('ui.helper.you') : t('helper.title')}
                  </strong>
                  {m.role === 'ai' && <InlineSpeak text={m.text} />}
                </div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>
              </div>
              {m.siteIds?.map((sid) => {
                const site = TRUSTED_SITES.find((s) => s.id === sid);
                return <TrustedLinkCard key={sid} site={site} />;
              })}
            </div>
          ))}
          {loading && <div className="ss-chip ss-chip-indigo">{t('common.loading')}</div>}
        </div>

        <div className="ss-card">
          <MicButton
            value={input}
            onChange={setInput}
            placeholder={t('helper.placeholder')}
            onSubmit={ask}
            submitLabel="Ask"
            compact
          />
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { state, setLang, toggleA11y, toggleVoiceHelp, toggleCelebrations, resetDemo, signOut, t } = useApp();
  const navigate = useNavigate();

  return (
    <div>
      <Seo title={`${t('settings.title')} | Sapne Sach`} canonicalPath="/settings" noindex />
      <PageHeader title={t('settings.title')} backTo="/me" />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2>{t('settings.language')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLang(l.code)}
                className={`ss-chip ${state.lang === l.code ? 'ss-chip-saffron' : ''}`}
                style={{ justifyContent: 'center', fontWeight: 700, minHeight: 48 }}
              >
                {l.nativeName}
              </button>
            ))}
          </div>
        </div>

        <VoicePicker lang={state.lang} />

        <button
          type="button"
          onClick={toggleA11y}
          className="ss-card ss-card-interactive"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span style={{ fontWeight: 700, textAlign: 'left' }}>{t('settings.accessibility')}</span>
          <span className={`ss-chip ${state.a11yMode ? 'ss-chip-indigo' : ''}`}>
            {state.a11yMode ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleVoiceHelp}
          className="ss-card ss-card-interactive"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span style={{ fontWeight: 700, textAlign: 'left' }}>{t('settings.voiceHelp')}</span>
          <span className={`ss-chip ${state.voiceHelp ? 'ss-chip-indigo' : ''}`}>
            {state.voiceHelp ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleCelebrations}
          className="ss-card ss-card-interactive"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span style={{ fontWeight: 700, textAlign: 'left' }}>{t('settings.celebrations')}</span>
          <span className={`ss-chip ${state.celebrationsEnabled ? 'ss-chip-indigo' : ''}`}>
            {state.celebrationsEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <SecondaryButton
          icon={RefreshCw}
          onClick={() => {
            resetDemo();
            navigate('/welcome');
          }}
        >
          {t('settings.resetDemo')}
        </SecondaryButton>

        <button
          type="button"
          className="ss-btn ss-btn-danger-outline"
          onClick={() => {
            signOut();
            navigate('/welcome');
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

/** Settings: choose the reading voice and speed for the current language (saved on this device). */
/** Sign in / sign out, always at the top of the Me page. */
export function AccountCard() {
  const { state, isLiveUser, signOut, t } = useApp();
  const navigate = useNavigate();
  const u = state.user;
  if (isLiveUser) {
    return (
      <div className="ss-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>{t('ui.acc.signedInAs')}</span>
          <div style={{ fontWeight: 800 }}>{u?.name || t('ui.acc.you')}</div>
        </div>
        <button type="button" className="ss-btn ss-btn-secondary" style={{ width: 'auto', minWidth: 120 }} onClick={() => navigate('/me/profile')}>
          {t('ui.acc.myProfile')}
        </button>
        <button
          type="button"
          className="ss-btn ss-btn-danger-outline"
          style={{ width: 'auto', minWidth: 120 }}
          onClick={() => {
            signOut();
            navigate('/welcome');
          }}
        >
          {t('ui.acc.signOut')}
        </button>
      </div>
    );
  }
  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong>{t('ui.acc.notSignedIn')}</strong>
      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.acc.signInHint')}</span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="ss-btn ss-btn-primary" style={{ width: 'auto', flex: 1 }} onClick={() => navigate('/signin?mode=email&next=/me')}>
          {t('ui.signin.title')}
        </button>
        <button type="button" className="ss-btn ss-btn-secondary" style={{ width: 'auto', flex: 1 }} onClick={() => navigate('/signin?mode=email&next=/onboarding/profile')}>
          {t('ui.signin.createAccount')}
        </button>
      </div>
    </div>
  );
}

function VoicePicker({ lang }) {
  const { t } = useApp();
  const [voices, setVoices] = useState(() => voicesFor(lang));
  const [pref, setPref] = useState(() => getVoicePref(lang));
  const [loading, setLoading] = useState(false);
  const aiPossible = LIVE && hasSession();

  useEffect(() => {
    setPref(getVoicePref(lang));
    const load = () => setVoices(voicesFor(lang));
    load();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [lang]);

  const update = (next) => {
    setVoicePref(lang, next);
    setPref(getVoicePref(lang));
  };

  const tryIt = () => {
    const sample = lang === 'en' ? 'Hello! This is how Sapne Sach will sound.' : (SPOKEN_GREETINGS[lang] || SPOKEN_GREETINGS.en);
    setLoading(false);
    speakAloud(sample, lang, { onLoading: setLoading });
  };

  const name = getLanguageMeta(lang)?.englishName || lang;
  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2>{t('ui.voice.title', { name })}</h2>
      {voices.length === 0 && !aiPossible ? (
        <p style={{ color: 'var(--ink-500)' }}>
          {t('ui.voice.none', { name })}
        </p>
      ) : (
        <>
          <label className="ss-label" htmlFor="voice-pick">{t('ui.voice.voice')}</label>
          <select id="voice-pick" className="ss-select ss-input" value={pref.voice} onChange={(e) => update({ voice: e.target.value })}>
            <option value="">{t('ui.voice.auto')}</option>
            {aiPossible && <option value="ai">✨ {t('ui.voice.ai')}</option>}
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <label className="ss-label" htmlFor="voice-rate">{t('ui.voice.speed')}: {Number(pref.rate).toFixed(2)}x</label>
          <input id="voice-rate" type="range" min="0.6" max="1.4" step="0.05" value={pref.rate} onChange={(e) => update({ rate: Number(e.target.value) })} />
          <p style={{ margin: 0, color: 'var(--ink-500)', fontSize: 14 }}>
            {usesAiVoice(lang) ? t('ui.voice.aiNote') : aiPossible ? t('ui.voice.deviceNote') : t('ui.voice.signInForAi')}
          </p>
          <SecondaryButton onClick={tryIt} disabled={loading}>{loading ? t('ui.voice.loading') : t('ui.voice.try')}</SecondaryButton>
        </>
      )}
    </div>
  );
}
