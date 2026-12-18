import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BottomSheet, DemoDataChip, InlineSpeak, PrimaryButton, SecondaryButton } from '../ui/Buttons';
import { CrossfadeImage } from '../ui/CrossfadeImage';
import { UrgencyBadge } from '../ui/UrgencyBadge';

export function ListingCard({ listing, seller, onClick }) {
  const { state, toggleSavedSeller, t } = useApp();
  const isSaved = seller && (state.savedSellers || []).includes(seller.id);

  return (
    <article
      className="ss-card ss-card-interactive"
      style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
    >
      <div className="ss-overlap-group" style={{ position: 'relative', aspectRatio: '4 / 3', background: '#FEF3C7' }}>
        <button
          type="button"
          onClick={onClick}
          aria-label={listing.title}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
          }}
        >
          <CrossfadeImage
            src={listing.photoUrl}
            alt={listing.title}
            width={400}
            height={300}
            aspectRatio="4 / 3"
            loading="lazy"
          />
        </button>
        {listing.isDemo && (
          <div style={{ position: 'absolute', top: 8, left: 8, pointerEvents: 'none' }}>
            <DemoDataChip />
          </div>
        )}
        {seller && (
          <button
            type="button"
            aria-label={isSaved ? 'Remove from saved' : 'Save seller'}
            onClick={() => toggleSavedSeller(seller.id)}
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              width: 36,
              height: 36,
              borderRadius: 99,
              border: '1px solid var(--line)',
              background: 'rgba(255,255,255,0.92)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Heart size={18} fill={isSaved ? 'var(--error)' : 'none'} color={isSaved ? 'var(--error)' : 'var(--indigo-700)'} />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onClick}
        className="ss-card-content-btn"
        style={{
          padding: 'var(--card-pad)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
          flex: 1,
          border: 'none',
          background: 'transparent',
          textAlign: 'left',
          cursor: 'pointer',
          width: '100%',
          minWidth: 0,
        }}
      >
        <h3 style={{ fontSize: 'var(--fs-body)', lineHeight: 1.35, color: 'var(--indigo-900)', margin: 0, whiteSpace: 'normal' }}>
          {listing.title}
        </h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          <strong style={{ color: 'var(--indigo-700)', fontSize: 'var(--fs-body)' }}>₹{listing.price}</strong>
          <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <MapPin size={13} /> {listing.city}
          </span>
        </div>
        {seller && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 'auto', paddingTop: 4, width: '100%' }}>
            <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)', fontWeight: 600, whiteSpace: 'normal' }}>
              {seller.shopName}
            </span>
            <span className="ss-chip" style={{ minHeight: 24, padding: '1px 8px', fontSize: 'var(--fs-caption)' }}>
              {(seller.languages || ['en']).map((l) => l.toUpperCase()).join(' · ')}
            </span>
          </div>
        )}
      </button>
    </article>
  );
}

export function SellerMatchCard({
  seller,
  isNewAndNearby = false,
  onChat,
  onOffer,
  onViewShop,
}) {
  const { state, toggleSavedSeller, t } = useApp();
  const isSaved = (state.savedSellers || []).includes(seller.id);

  return (
    <article
      className="ss-card"
      style={{
        borderColor: isNewAndNearby ? 'var(--saffron-500)' : 'var(--line)',
        borderWidth: isNewAndNearby ? 2 : 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        position: 'relative',
      }}
    >
      {isNewAndNearby && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span className="ss-chip ss-chip-founding" style={{ minHeight: 28, fontSize: 'var(--fs-caption)' }}>
            <Award size={14} /> {t('match.foundingSeller')}
          </span>
          <span className="ss-chip ss-chip-saffron" style={{ minHeight: 28, fontSize: 'var(--fs-caption)' }}>
            {t('match.newNearYou')}
          </span>
          {seller.foundingUntilDays > 0 && (
            <UrgencyBadge daysDelta={seller.foundingUntilDays} />
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button
          type="button"
          onClick={onViewShop}
          aria-label={seller.shopName}
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            border: 'none',
            background: seller.brandColors?.primary || '#F59E0B',
            color: '#1E1B4B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            fontSize: 'var(--fs-h1)',
            flexShrink: 0,
            cursor: 'pointer',
          }}
        >
          {seller.shopName?.charAt(0) || 'S'}
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-body)', color: 'var(--indigo-900)' }}>
              <button
                type="button"
                onClick={onViewShop}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  margin: 0,
                  font: 'inherit',
                  color: 'inherit',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                {seller.shopName}
              </button>
            </h3>
            {seller.isDemo && <DemoDataChip />}
          </div>
          <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
            {seller.name} · {seller.city} ({seller.distanceKm} km)
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
            <strong style={{ color: 'var(--indigo-700)' }}>{seller.priceRange}</strong>
            {seller.rating > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--warning)', fontWeight: 700 }}>
                <Star size={14} fill="var(--saffron-500)" color="var(--saffron-500)" /> {seller.rating}
              </span>
            )}
          </div>
        </div>
        <InlineSpeak text={`${seller.shopName}. ${seller.whyReasons?.join('. ')}`} />
        <button
          type="button"
          aria-label={isSaved ? 'Remove from saved' : 'Save seller'}
          onClick={() => toggleSavedSeller(seller.id)}
          className="ss-chip"
          style={{ minWidth: 44, minHeight: 44, padding: 0, justifyContent: 'center' }}
        >
          <Heart size={18} fill={isSaved ? 'var(--error)' : 'none'} color={isSaved ? 'var(--error)' : 'var(--indigo-700)'} />
        </button>
      </div>

      <div
        style={{
          background: 'var(--cream-50)',
          borderRadius: 14,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)', textTransform: 'uppercase' }}>
          {t('match.whyMatch')}
        </span>
        {(seller.whyReasons || []).slice(0, 2).map((reason, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
            <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} />
            <span>{reason}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <SecondaryButton compact icon={MessageCircle} onClick={onChat}>
          {t('match.chatBtn')}
        </SecondaryButton>
        <PrimaryButton compact icon={Tag} onClick={onOffer}>
          {t('match.offerBtn')}
        </PrimaryButton>
      </div>
    </article>
  );
}

export function TrustedLinkCard({ site }) {
  const { t } = useApp();
  if (!site) return null;

  return (
    <div
      className="ss-card"
      style={{
        background: '#FFFFFF',
        borderColor: 'var(--info-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={20} color="var(--success)" style={{ flexShrink: 0 }} />
          <strong style={{ color: 'var(--indigo-900)', fontSize: 'var(--fs-body)' }}>{site.name}</strong>
        </div>
        <InlineSpeak text={`${site.name}. ${site.purpose}`} />
      </div>
      <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)' }}>{site.purpose}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {site.bestFor.map((b) => (
          <span key={b} className="ss-chip ss-chip-saffron" style={{ minHeight: 28, fontSize: 'var(--fs-caption)' }}>
            {b}
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
        <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
          {t('plan.checkedOn', { date: site.checkedOn })} · {t('common.verifyHint')}
        </span>
        <a
          href={site.url}
          target="_blank"
          rel="noopener noreferrer"
          className="ss-btn ss-btn-secondary ss-btn-compact"
        >
          <span>{t('plan.openOfficial')}</span>
          <ExternalLink size={16} />
        </a>
      </div>
    </div>
  );
}

export function OfferSheet({ open, onClose, target, onSubmit }) {
  const { t } = useApp();
  const basePrice = Number(target?.listedPrice || 950);
  const [price, setPrice] = useState(Math.max(100, basePrice - 50));
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (open) {
      const p = Number(target?.listedPrice || 950);
      setPrice(Math.max(50, p - 50));
      setNote('');
    }
  }, [open, target]);

  return (
    <BottomSheet open={open} onClose={onClose} title={t('offer.makeTitle')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ss-card" style={{ background: 'var(--cream-50)' }}>
          <strong style={{ color: 'var(--indigo-900)' }}>{target?.title}</strong>
          <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 4 }}>
            {t('offer.listedPrice', { price: basePrice })}
          </p>
        </div>

        <div>
          <label className="ss-label">{t('offer.yourOffer')}</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="ss-chip"
              style={{ minWidth: 52, minHeight: 52, justifyContent: 'center' }}
              onClick={() => setPrice((p) => Math.max(50, p - 50))}
              aria-label="Decrease offer by 50"
            >
              <Minus size={20} />
            </button>
            <input
              type="number"
              className="ss-input"
              style={{ textAlign: 'center', fontWeight: 700, fontSize: 'var(--fs-h2)' }}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value) || 0)}
            />
            <button
              type="button"
              className="ss-chip"
              style={{ minWidth: 52, minHeight: 52, justifyContent: 'center' }}
              onClick={() => setPrice((p) => p + 50)}
              aria-label="Increase offer by 50"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>

        <div>
          <label className="ss-label">{t('offer.note')}</label>
          <textarea
            className="ss-textarea"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Need by Saturday 5 PM"
          />
        </div>

        <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <ShieldCheck size={16} color="#3730A3" /> {t('offer.phoneHidden')}
        </p>

        <PrimaryButton
          icon={Sparkles}
          onClick={() => {
            onSubmit({ price, note });
            onClose();
          }}
        >
          {t('offer.send')}
        </PrimaryButton>
      </div>
    </BottomSheet>
  );
}
