import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Copy, Download, Share2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { FESTIVALS, SOCIAL_GUIDES } from '../../data/demoData';
import { generateAdAssets } from '../../lib/aiEngine';
import { LANGUAGES, loadScriptFont } from '../../lib/i18n';
import { SITE_HOST, SITE_URL } from '../../config/site';
import {
  AIChip,
  BottomSheet,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { useCelebrate } from '../../components/ui/CelebrationLayer';
import { MiddleTruncate } from '../../components/ui/MiddleTruncate';
import { UrgencyBadge } from '../../components/ui/UrgencyBadge';
import { Seo } from '../../components/seo/Seo';

const POSTER_TEMPLATES = [
  { id: 'festival', name: 'Festival', badge: '🪔 Festive Special', bg: '#FEF3C7', band: '#D97706', text: '#FFFFFF', accent: '#1E1B4B' },
  { id: 'discount', name: 'Discount', badge: '🏷️ Special Offer', bg: '#FFF8EC', band: '#F59E0B', text: '#1E1B4B', accent: '#B23A2E' },
  { id: 'new', name: 'New Arrival', badge: '✨ Fresh Launch', bg: '#EEF2FF', band: '#3730A3', text: '#FFFFFF', accent: '#F59E0B' },
  { id: 'handmade', name: 'Handmade', badge: '🧶 Crafted Locally', bg: '#FFF8EC', band: '#92400E', text: '#FFFFFF', accent: '#3730A3' },
  { id: 'food', name: 'Food', badge: '🍲 Homemade Fresh', bg: '#FFFFFF', band: '#2B7549', text: '#FFFFFF', accent: '#1E1B4B' },
  { id: 'service', name: 'Service', badge: '🛠️ Trusted Service', bg: '#F5F3FF', band: '#4F46E5', text: '#FFFFFF', accent: '#F59E0B' },
];

export function AdMakerPage() {
  const { state, myShop, showToast, setAdDraftSeed, t } = useApp();
  const celebrate = useCelebrate();
  const canvasRef = useRef(null);

  const [selectedListingId, setSelectedListingId] = useState(state.listings[0]?.id || 'list-1');
  const [adLang, setAdLang] = useState(state.lang || 'ta');
  const [activeTab, setActiveTab] = useState('poster'); // poster | whatsapp | caption | reel
  const [templateId, setTemplateId] = useState('festival');
  const [aspectRatio, setAspectRatio] = useState('1:1'); // '1:1' | '9:16'
  const [showPrice, setShowPrice] = useState(true);
  const [customAccent, setCustomAccent] = useState(myShop?.brandColors?.primary || '');
  const [overlayText, setOverlayText] = useState(state.adDraftSeed || '');
  const [assets, setAssets] = useState({ whatsapp: '', caption: '', reel: '', headline: '' });

  const listing = state.listings.find((l) => l.id === selectedListingId) || state.listings[0];
  const tpl = POSTER_TEMPLATES.find((p) => p.id === templateId) || POSTER_TEMPLATES[0];

  useEffect(() => {
    if (state.adDraftSeed) {
      setOverlayText(state.adDraftSeed);
      setAdDraftSeed(null);
    }
  }, [state.adDraftSeed]);

  useEffect(() => {
    let active = true;
    loadScriptFont(adLang);
    generateAdAssets(listing, myShop, adLang, overlayText).then((res) => {
      if (active) setAssets(res);
    });
    return () => {
      active = false;
    };
  }, [selectedListingId, adLang, overlayText]);

  // Render real PNG poster onto HTML5 Canvas (PRD Section 7.10)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !listing) return;

    const drawPoster = async () => {
      try {
        await document.fonts.load('700 24px "Baloo 2"');
        await document.fonts.load('600 18px "Noto Sans"');
      } catch {
        // proceed even if offline
      }

      const ctx = canvas.getContext('2d');
      const W = 720;
      const H = aspectRatio === '9:16' ? 1280 : 720;
      canvas.width = W;
      canvas.height = H;

      // Background
      ctx.fillStyle = tpl.bg;
      ctx.fillRect(0, 0, W, H);

      // Top brand header band
      ctx.fillStyle = customAccent || tpl.band;
      ctx.fillRect(0, 0, W, 132);

      ctx.fillStyle = tpl.text;
      ctx.font = '700 36px "Baloo 2", "Noto Sans", sans-serif';
      ctx.fillText(myShop?.shopName || 'Sapne Sach Shop', 36, 66);

      ctx.font = '600 21px "Noto Sans", sans-serif';
      ctx.fillText(`${tpl.badge}  ·  ${listing.city}`, 36, 106);

      // Product photo frame
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const photoH = aspectRatio === '9:16' ? 540 : 320;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(36, 160, W - 72, photoH);
        ctx.drawImage(img, 46, 170, W - 92, photoH - 20);
        ctx.restore();

        const titleY = 160 + photoH + 54;
        ctx.fillStyle = '#1E1B4B';
        ctx.font = '700 32px "Baloo 2", "Noto Sans", sans-serif';
        const titleLine = (overlayText || listing.title).slice(0, 40);
        ctx.fillText(titleLine, 36, titleY);

        ctx.fillStyle = '#4A4338';
        ctx.font = '500 22px "Noto Sans", sans-serif';
        ctx.fillText(listing.description.slice(0, 52), 36, titleY + 42);

        const footerY = H - 118;
        if (showPrice) {
          ctx.fillStyle = tpl.accent;
          ctx.beginPath();
          ctx.roundRect(36, footerY, 220, 78, 20);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 40px "Baloo 2", sans-serif';
          ctx.fillText(`₹${listing.price}`, 64, footerY + 52);
        }

        const ctaX = showPrice ? 286 : 36;
        ctx.fillStyle = '#1E1B4B';
        ctx.font = '700 24px "Noto Sans", sans-serif';
        ctx.fillText('Order via WhatsApp', ctaX, footerY + 34);
        ctx.fillStyle = '#6F6657';
        ctx.font = '600 20px "Noto Sans", sans-serif';
        ctx.fillText(SITE_HOST, ctaX, footerY + 68);
      };
      img.src = listing.photoUrl;
    };

    drawPoster();
  }, [listing, tpl, myShop, overlayText, adLang, aspectRatio, showPrice, customAccent]);

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `sapne-sach-${listing?.id || 'poster'}.png`;
    a.click();
    showToast('Poster PNG downloaded!');
  };

  const handleShare = async () => {
    celebrate('adShared', t('celebrate.adShared'));
    const shareText = assets.whatsapp || `${listing?.title} - ₹${listing?.price}`;
    try {
      if (navigator.share && canvasRef.current) {
        const blob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/png'));
        const file = blob ? new File([blob], 'sapne-sach-poster.png', { type: 'image/png' }) : null;
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: myShop?.shopName, text: shareText, files: [file] });
          return;
        }
        await navigator.share({ title: myShop?.shopName, text: shareText });
        return;
      }
    } catch {
      // user cancelled or unsupported
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(t('common.copied'));
    } catch {
      showToast('Copy ready');
    }
  };

  return (
    <div>
      <Seo title={`${t('promote.title')} | Sapne Sach`} canonicalPath="/me/ads" noindex />
      <PageHeader title={t('promote.title')} backTo="/me" rightSlot={<AIChip />} />
      <div className="page-pad">
        {/* Product & Language Pickers */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label className="ss-label">{t('promote.pickProduct')}</label>
            <select
              className="ss-select"
              value={selectedListingId}
              onChange={(e) => setSelectedListingId(e.target.value)}
            >
              {state.listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} (₹{l.price})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ss-label">{t('promote.adLanguage')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setAdLang(l.code)}
                  className={`ss-chip ${adLang === l.code ? 'ss-chip-saffron' : ''}`}
                >
                  {l.nativeName}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4 Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {[
            ['poster', t('promote.tabPoster')],
            ['whatsapp', t('promote.tabWhatsapp')],
            ['caption', t('promote.tabCaption')],
            ['reel', t('promote.tabReel')],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`ss-chip ${activeTab === id ? 'ss-chip-indigo' : ''}`}
              style={{ justifyContent: 'center', fontWeight: 700 }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        {activeTab === 'poster' && (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="h-scroll">
              {POSTER_TEMPLATES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(p.id);
                    setCustomAccent('');
                  }}
                  className={`ss-chip ${templateId === p.id ? 'ss-chip-saffron' : ''}`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setAspectRatio('1:1')}
                  className={`ss-chip ${aspectRatio === '1:1' ? 'ss-chip-indigo' : ''}`}
                >
                  1:1 Post
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio('9:16')}
                  className={`ss-chip ${aspectRatio === '9:16' ? 'ss-chip-indigo' : ''}`}
                >
                  9:16 Status
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowPrice((v) => !v)}
                className={`ss-chip ${showPrice ? 'ss-chip-saffron' : ''}`}
              >
                {showPrice ? '₹ Price ON' : 'Price OFF'}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--ink-500)' }}>Accent:</span>
              {['#F59E0B', '#3730A3', '#2B7549', '#D97706'].map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Use accent ${col}`}
                  onClick={() => setCustomAccent(col)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 99,
                    background: col,
                    border: customAccent === col ? '3px solid #1E1B4B' : '2px solid #FFFFFF',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>

            <input
              className="ss-input"
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              placeholder="Custom poster headline (optional)…"
              aria-label="Custom poster headline"
            />

            <canvas
              ref={canvasRef}
              role="img"
              aria-label={t('imgAlt.posterPreview', { title: listing?.title || '' })}
              style={{
                width: '100%',
                aspectRatio: aspectRatio === '9:16' ? '9 / 16' : '1 / 1',
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: '#FFF8EC',
              }}
            />

            <div style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <MiddleTruncate text={`${(myShop?.slug || 'sapne-sach')}-poster-${tpl.id}_v1.png`} tailLength={10} />
            </div>

            <div className="ss-2col-stack">
              <SecondaryButton compact icon={Download} onClick={handleDownloadPoster}>
                {t('common.download')}
              </SecondaryButton>
              <PrimaryButton compact icon={Share2} onClick={handleShare}>
                {t('common.share')}
              </PrimaryButton>
            </div>
            {/* Direct buttons too, for phones and computers where the share menu does not open. No account or approval needed. */}
            <div className="ss-2col-stack">
              <SecondaryButton compact onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(assets.whatsapp || `${listing?.title || ''} - ₹${listing?.price || ''}`)}`, '_blank', 'noopener,noreferrer')}>
                {t('ui.share.whatsapp')}
              </SecondaryButton>
              <SecondaryButton compact onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SITE_URL}/shop/${myShop?.slug || myShop?.id || ''}`)}`, '_blank', 'noopener,noreferrer')}>
                {t('ui.share.facebook')}
              </SecondaryButton>
            </div>
            <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.share.instagramTip')}</span>
          </div>
        )}

        {activeTab !== 'poster' && (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <AIChip />
              <InlineSpeak text={assets[activeTab]} langOverride={adLang} />
            </div>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                margin: 0,
                background: 'var(--cream-50)',
                padding: 14,
                borderRadius: 14,
                border: '1px solid var(--line)',
              }}
            >
              {assets[activeTab]}
            </pre>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SecondaryButton compact icon={Copy} onClick={() => handleCopyText(assets[activeTab])}>
                {t('common.copy')}
              </SecondaryButton>
              <PrimaryButton compact icon={Share2} onClick={handleShare}>
                {t('common.share')}
              </PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function FestivalPlannerPage() {
  const { setAdDraftSeed, t } = useApp();
  const navigate = useNavigate();

  return (
    <div>
      <Seo title={`${t('promote.festivalTitle')} | Sapne Sach`} canonicalPath="/me/ads/festival" noindex />
      <PageHeader title={t('promote.festivalTitle')} backTo="/home" />
      <div className="page-pad">
        {FESTIVALS.map((f) => (
          <div key={f.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="ss-chip ss-chip-saffron">
                  <Calendar size={14} /> {f.date}
                </span>
                <UrgencyBadge daysDelta={f.id === 'wedding' ? 3 : f.id === 'pongal' ? 14 : 21} />
              </div>
              <InlineSpeak text={`${f.name}. ${f.tip}. ${f.offerText}`} />
            </div>
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{f.name}</h2>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{f.tip}</p>
            <blockquote
              style={{
                background: 'var(--indigo-50)',
                padding: 'var(--space-3)',
                borderRadius: 12,
                fontSize: 'var(--fs-caption)',
                fontWeight: 600,
                color: 'var(--indigo-900)',
              }}
            >
              {f.offerText}
            </blockquote>
            <PrimaryButton
              compact
              icon={Sparkles}
              onClick={() => {
                setAdDraftSeed(f.offerText);
                navigate('/me/ads');
              }}
            >
              {t('promote.makeOffer')}
            </PrimaryButton>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SocialSetupPage() {
  const { myShop, showToast, t } = useApp();
  const [activeGuide, setActiveGuide] = useState(null);

  const formatBio = (tpl) =>
    tpl
      .replaceAll('{{shopName}}', myShop?.shopName || 'My Shop')
      .replaceAll('{{city}}', myShop?.city || 'Chennai');

  return (
    <div>
      <Seo title={`${t('promote.socialTitle')} | Sapne Sach`} canonicalPath="/me/social-setup" noindex />
      <PageHeader title={t('promote.socialTitle')} backTo="/me" />
      <div className="page-pad">
        <div className="ss-card" style={{ background: 'var(--info-bg)', borderColor: 'var(--info-border)' }}>
          <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 600, color: 'var(--indigo-900)' }}>
            {t('promote.socialDisclaimer')}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {SOCIAL_GUIDES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGuide(g)}
              className="ss-card ss-card-interactive"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: 18,
                textAlign: 'center',
              }}
            >
              <span style={{ fontSize: 'var(--fs-display)' }}>{g.icon}</span>
              <strong style={{ color: 'var(--indigo-900)' }}>{g.name}</strong>
            </button>
          ))}
        </div>
      </div>

      <BottomSheet
        open={Boolean(activeGuide)}
        onClose={() => setActiveGuide(null)}
        title={activeGuide?.name || ''}
      >
        {activeGuide && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <InlineSpeak text={activeGuide.steps.join('. ')} />
            </div>
            {activeGuide.steps.map((st, idx) => (
              <div key={idx} className="ss-card" style={{ background: 'var(--cream-50)', display: 'flex', gap: 10 }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 99,
                    background: 'var(--saffron-500)',
                    color: 'var(--indigo-900)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <span>{st}</span>
              </div>
            ))}

            <div className="ss-card" style={{ borderColor: 'var(--info-border)', background: 'var(--info-bg)' }}>
              <strong style={{ fontSize: 'var(--fs-caption)' }}>Ready-to-paste Bio:</strong>
              <p style={{ marginTop: 6, whiteSpace: 'pre-line', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
                {formatBio(activeGuide.bioTemplate)}
              </p>
              <SecondaryButton
                compact
                icon={Copy}
                style={{ marginTop: 10 }}
                onClick={() => {
                  navigator.clipboard?.writeText(formatBio(activeGuide.bioTemplate));
                  showToast(t('common.copied'));
                }}
              >
                {t('promote.copyBio')}
              </SecondaryButton>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
