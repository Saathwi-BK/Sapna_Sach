import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  PhoneCall,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { extractBuyerNeed } from '../../lib/aiEngine';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { CrossfadeImage } from '../../components/ui/CrossfadeImage';
import { UrgencyBadge } from '../../components/ui/UrgencyBadge';
import { Seo } from '../../components/seo/Seo';
import {
  ConfettiBurst,
  DemoDataChip,
  EmptyState,
  EstimateChip,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { ListingCard, OfferSheet } from '../../components/cards/Cards';
import { MicButton } from '../../components/voice/VoiceControls';
import { WalkthroughSheet } from '../../components/voice/WalkthroughSheet';
import { useCelebrate } from '../../components/ui/CelebrationLayer';

const CATEGORIES = ['All', 'Bakery & Cakes', 'Pickles & Snacks', 'Sarees & Tailoring', 'Decoration'];

export function MarketPage() {
  const { state, updateOfferStatus, showToast, t } = useApp();
  const celebrate = useCelebrate();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTab = searchParams.get('tab') || 'sale';
  const [tab, setTab] = useState(initialTab);
  const [cat, setCat] = useState('All');

  const changeTab = (next) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const filteredListings = state.listings.filter((l) => cat === 'All' || l.category === cat);

  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.market'), to: '/market' },
  ];

  return (
    <div style={{ position: 'relative' }}>
      <Seo
        title={t('seo.marketTitle')}
        description={t('seo.marketDesc')}
        canonicalPath="/market"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <WalkthroughSheet screenKey="market" />
      <PageHeader title={t('market.title')} rightSlot={<DemoDataChip />} />
      <Breadcrumbs items={crumbs} />

      <div className="page-pad">
        {/* Segmented Control */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
            gap: 'var(--space-2)',
            background: '#FFFFFF',
            padding: 'var(--space-1)',
            borderRadius: 16,
            border: '1px solid var(--line)',
          }}
        >
          {[
            ['sale', t('market.forSale')],
            ['wanted', t('market.wanted')],
            ['offers', `${t('market.offers')} (${state.offers.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => changeTab(id)}
              className="ss-btn"
              style={{
                minHeight: 42,
                padding: '6px 8px',
                fontSize: 'var(--fs-caption)',
                borderRadius: 12,
                background: tab === id ? 'var(--saffron-500)' : 'transparent',
                color: tab === id ? 'var(--indigo-900)' : 'var(--ink-500)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'sale' && (
          <>
            <div className="h-scroll">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={`ss-chip ${cat === c ? 'ss-chip-saffron' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>

            {filteredListings.length === 0 ? (
              <EmptyState
                message={t('market.empty')}
                actionLabel="Show all"
                onAction={() => setCat('All')}
              />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {filteredListings.map((listing) => {
                  const seller = state.sellers.find((s) => s.id === listing.sellerId);
                  return (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      seller={seller}
                      onClick={() => navigate(`/market/listing/${listing.id}`)}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'wanted' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <PrimaryButton icon={Plus} onClick={() => navigate('/market/wanted/new')}>
              {t('market.postNeed')}
            </PrimaryButton>

            {state.needs.map((need, idx) => (
              <div key={need.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: 'var(--indigo-900)' }}>{need.extracted?.item || 'Buyer need'}</strong>
                  {need.isDemo && <DemoDataChip />}
                </div>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{need.text}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <span className="ss-chip ss-chip-saffron">{need.extracted?.budget}</span>
                  <UrgencyBadge daysDelta={idx === 0 ? 1 : 2} />
                  <span className="ss-chip">
                    <MapPin size={13} /> {need.extracted?.city}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
                  <span>{need.buyerName} · {need.createdAt}</span>
                  <span>{need.offerCount} offers</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'offers' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {state.offers.map((offer) => {
              const seller = state.sellers.find((s) => s.id === offer.toId);
              const statusColor =
                offer.status === 'accepted'
                  ? 'ss-chip-success'
                  : offer.status === 'rejected'
                  ? 'ss-chip-danger'
                  : 'ss-chip-warning';

              return (
                <div key={offer.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className={`ss-chip ${statusColor}`} style={{ textTransform: 'capitalize' }}>
                      {offer.status === 'accepted' ? (
                        <CheckCircle2 size={14} aria-hidden="true" />
                      ) : offer.status === 'rejected' ? (
                        <XCircle size={14} aria-hidden="true" />
                      ) : (
                        <Clock size={14} aria-hidden="true" />
                      )}
                      <span>{offer.status}</span>
                    </span>
                    {offer.status === 'pending' ? (
                      <UrgencyBadge hoursDelta={5} />
                    ) : (
                      <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{offer.createdAt}</span>
                    )}
                  </div>

                  <div>
                    <h3 style={{ margin: 0, fontSize: 'var(--fs-body)', color: 'var(--indigo-900)' }}>{offer.listingTitle}</h3>
                    <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
                      {offer.fromName} → {offer.toName}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                    <strong style={{ fontSize: 'var(--fs-h2)', color: 'var(--indigo-700)' }}>₹{offer.price}</strong>
                    <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', textDecoration: 'line-through' }}>
                      ₹{offer.listedPrice}
                    </span>
                  </div>

                  {offer.note && <blockquote style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)' }}>{offer.note}</blockquote>}

                  {/* Strict phone masking rule (PRD Section 7.17): phone NEVER in DOM until accepted */}
                  {offer.status !== 'accepted' ? (
                    <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ShieldCheck size={16} color="#3730A3" /> {t('offer.phoneHidden')}
                    </p>
                  ) : (
                    <div
                      className="ss-card"
                      style={{
                        background: 'var(--success-bg)',
                        borderColor: 'var(--success-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <strong style={{ color: 'var(--success)' }}>
                        {t('offer.phoneUnlocked', { phone: seller?.phone || '+91 98401 23456' })}
                      </strong>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <a
                          href={`tel:${(seller?.phone || '+919840123456').replace(/\s+/g, '')}`}
                          className="ss-btn ss-btn-secondary ss-btn-compact"
                        >
                          <PhoneCall size={16} /> {t('shop.call')}
                        </a>
                        <a
                          href={`https://wa.me/${(seller?.phone || '919840123456').replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ss-btn ss-btn-success ss-btn-compact"
                        >
                          {t('offer.whatsappNow')}
                        </a>
                      </div>
                    </div>
                  )}

                  {offer.status === 'pending' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="ss-btn ss-btn-danger-outline ss-btn-compact"
                        onClick={() => updateOfferStatus(offer.id, 'rejected')}
                      >
                        <X size={17} /> {t('offer.reject')}
                      </button>
                      <button
                        type="button"
                        className="ss-btn ss-btn-success ss-btn-compact"
                        onClick={() => {
                          updateOfferStatus(offer.id, 'accepted');
                          celebrate('firstOffer', t('celebrate.firstOffer'));
                          showToast('Offer accepted! Phone & WhatsApp unlocked.');
                        }}
                      >
                        <Check size={17} /> {t('offer.accept')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Phase 2 Escrow Roadmap note (PRD Section 7.18) */}
            <div className="ss-card" style={{ background: 'var(--info-bg)', borderColor: 'var(--info-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>UPI Escrow Protection (Phase 2 roadmap)</span>
              <DemoDataChip simulated />
            </div>
          </div>
        )}

        <div className="ss-card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
          <Link to="/match" style={{ fontWeight: 700 }}>{t('match.title')}</Link>
        </div>
      </div>
    </div>
  );
}

export function ListingDetailPage() {
  const { id } = useParams();
  const { state, ensureThreadForSeller, createOffer, showToast, t } = useApp();
  const navigate = useNavigate();
  const [offerOpen, setOfferOpen] = useState(false);

  const listing = state.listings.find((l) => l.id === id) || state.listings[0];
  const seller = state.sellers.find((s) => s.id === listing?.sellerId) || state.sellers[0];

  if (!listing) return null;

  return (
    <div>
      <Seo title={`${listing.title} | Sapne Sach`} description={listing.description} canonicalPath={`/market/listing/${listing.id}`} noindex={Boolean(listing.isDemo)} />
      <PageHeader title={listing.category} backTo="/market" />
      <div className="page-pad">
        <div className="ss-card" style={{ padding: 0, overflow: 'hidden' }}>
          <CrossfadeImage
            src={listing.photoUrl}
            alt={listing.title}
            width={480}
            height={360}
            aspectRatio="4 / 3"
            loading="eager"
            fetchPriority="high"
            preloadSrcs={state.listings.map((l) => l.photoUrl)}
            style={{ maxHeight: 260 }}
          />
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <h2 style={{ fontSize: 'var(--fs-h2)' }}>{listing.title}</h2>
              <InlineSpeak text={`${listing.title}. ₹${listing.price}. ${listing.description}`} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong style={{ fontSize: 'var(--fs-h1)', color: 'var(--indigo-700)' }}>₹{listing.price}</strong>
              {listing.isDemo && <DemoDataChip />}
            </div>
            <p>{listing.description}</p>
          </div>
        </div>

        {/* Smart Price Helper glimpse (PRD Section 7.23) */}
        <div className="ss-card" style={{ background: 'var(--cream-50)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <strong style={{ fontSize: 'var(--fs-caption)' }}>Nearby price range: ₹{Math.round(listing.price * 0.85)} – ₹{Math.round(listing.price * 1.25)}</strong>
            <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>Fair price for {listing.city}</div>
          </div>
          <EstimateChip />
        </div>

        {seller && (
          <button
            type="button"
            className="ss-card ss-card-interactive"
            onClick={() => navigate(`/shop/${seller.slug || seller.id}`)}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'left' }}
          >
            <div>
              <strong style={{ color: 'var(--indigo-900)' }}>{seller.shopName}</strong>
              <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{seller.name} · {seller.city}</p>
            </div>
            <span className="ss-chip ss-chip-saffron">View shop</span>
          </button>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <SecondaryButton
            icon={MessageCircle}
            onClick={() => {
              const threadId = ensureThreadForSeller(seller);
              navigate(`/chat/${threadId}`);
            }}
          >
            {t('match.chatBtn')}
          </SecondaryButton>
          <PrimaryButton icon={Tag} onClick={() => setOfferOpen(true)}>
            {t('match.offerBtn')}
          </PrimaryButton>
        </div>
      </div>

      <OfferSheet
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        target={{ title: listing.title, listedPrice: listing.price }}
        onSubmit={({ price, note }) => {
          createOffer({
            listingId: listing.id,
            listingTitle: listing.title,
            listedPrice: listing.price,
            fromId: state.user?.id || 'buyer-ramesh',
            fromName: state.user?.name || 'Ramesh Verma',
            toId: seller.id,
            toName: seller.shopName,
            price,
            note,
          });
          showToast(`Offer of ₹${price} sent!`);
          navigate('/market?tab=offers');
        }}
      />
    </div>
  );
}

export function PostNeedPage() {
  const { state, addNeed, showToast, t } = useApp();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePost = async (val) => {
    setSaving(true);
    try {
      const extracted = await extractBuyerNeed(val, state.user?.city || 'Chennai', state.lang);
      addNeed({
        buyerId: state.user?.id || 'buyer-guest',
        buyerName: state.user?.name || 'Buyer',
        text: val,
        extracted,
      });
      showToast('Your need is posted on the Wanted board!');
      navigate('/market?tab=wanted');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Seo title={`${t('market.postNeed')} | Sapne Sach`} canonicalPath="/market/wanted/new" noindex />
      <PageHeader title={t('market.postNeed')} backTo="/market?tab=wanted" />
      <div className="page-pad">
        <div className="ss-card">
          <MicButton
            value={text}
            onChange={setText}
            suggestions={[
              'Need 25 homemade snack boxes on Sunday ₹2000',
              'Looking for blouse stitching by Wednesday',
            ]}
            onSubmit={handlePost}
            submitLabel={saving ? t('common.loading') : t('market.postNeed')}
          />
        </div>
      </div>
    </div>
  );
}
