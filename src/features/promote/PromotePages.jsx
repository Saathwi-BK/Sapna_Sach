import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Copy, Download, Share2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { FESTIVALS, SOCIAL_GUIDES } from '../../data/demoData';
import { generateAdAssets } from '../../lib/aiEngine';
import { LANGUAGES, loadScriptFont } from '../../lib/i18n';
import {
  AIChip,
  BottomSheet,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';

const POSTER_TEMPLATES = [
  { id: 'saffron', name: 'Warm Saffron', bg: '#FFF8EC', band: '#F59E0B', text: '#1E1B4B', accent: '#3730A3' },
  { id: 'indigo', name: 'Royal Indigo', bg: '#EEF2FF', band: '#3730A3', text: '#FFFFFF', accent: '#F59E0B' },
  { id: 'festive', name: 'Festive Gold', bg: '#FEF3C7', band: '#D97706', text: '#FFFFFF', accent: '#1E1B4B' },
  { id: 'fresh', name: 'Clean Cream', bg: '#FFFFFF', band: '#16A34A', text: '#FFFFFF', accent: '#3730A3' },
];

export function AdMakerPage() {
  const { state, myShop, showToast, setAdDraftSeed, t } = useApp();
  const canvasRef = useRef(null);

  const [selectedListingId, setSelectedListingId] = useState(state.listings[0]?.id || 'list-1');
  const [adLang, setAdLang] = useState(state.lang || 'ta');
  const [activeTab, setActiveTab] = useState('poster'); // poster | whatsapp | caption | reel
  const [templateId, setTemplateId] = useState('saffron');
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
      const H = 900;
      canvas.width = W;
      canvas.height = H;

      // Background
      ctx.fillStyle = tpl.bg;
      ctx.fillRect(0, 0, W, H);

      // Top brand header band
      ctx.fillStyle = tpl.band;
      ctx.fillRect(0, 0, W, 140);

      ctx.fillStyle = tpl.text;
      ctx.font = '700 40px "Baloo 2", "Noto Sans", sans-serif';
      ctx.fillText(myShop?.shopName || 'Sapne Sach Shop', 42, 74);

      ctx.font = '600 24px "Noto Sans", sans-serif';
      ctx.fillText(`📍 ${listing.city}  ·  Sapne Sach`, 42, 114);

      // Product photo frame
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(42, 175, W - 84, 410);
        ctx.drawImage(img, 54, 187, W - 108, 386);
        ctx.restore();

        // Title & overlay
        ctx.fillStyle = '#1E1B4B';
        ctx.font = '700 34px "Baloo 2", "Noto Sans", sans-serif';
        const titleLine = (overlayText || listing.title).slice(0, 40);
        ctx.fillText(titleLine, 42, 650);

        ctx.fillStyle = '#374151';
        ctx.font = '500 24px "Noto Sans", sans-serif';
        ctx.fillText(listing.description.slice(0, 56), 42, 700);

        // Price pill
        ctx.fillStyle = tpl.accent;
        ctx.beginPath();
        ctx.roundRect(42, 745, 250, 88, 22);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 44px "Baloo 2", sans-serif';
        ctx.fillText(`₹${listing.price}`, 74, 804);

        // CTA right side
        ctx.fillStyle = '#1E1B4B';
        ctx.font = '700 26px "Noto Sans", sans-serif';
        ctx.fillText('Order via WhatsApp', 325, 785);
        ctx.fillStyle = '#6B7280';
        ctx.font = '600 22px "Noto Sans", sans-serif';
        ctx.fillText('sapnesach.app', 325, 822);
      };
      img.src = listing.photoUrl;
    };

    drawPoster();
  }, [listing, tpl, myShop, overlayText, adLang]);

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
                  onClick={() => setTemplateId(p.id)}
                  className={`ss-chip ${templateId === p.id ? 'ss-chip-saffron' : ''}`}
                >
                  {p.name}
                </button>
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
              style={{
                width: '100%',
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: '#FFF8EC',
              }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SecondaryButton compact icon={Download} onClick={handleDownloadPoster}>
                {t('common.download')}
              </SecondaryButton>
              <PrimaryButton compact icon={Share2} onClick={handleShare}>
                {t('common.share')}
              </PrimaryButton>
            </div>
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
      <PageHeader title={t('promote.festivalTitle')} backTo="/home" />
      <div className="page-pad">
        {FESTIVALS.map((f) => (
          <div key={f.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ss-chip ss-chip-saffron">
                <Calendar size={14} /> {f.date}
              </span>
              <InlineSpeak text={`${f.name}. ${f.tip}. ${f.offerText}`} />
            </div>
            <h2 style={{ fontSize: '1.15rem' }}>{f.name}</h2>
            <p style={{ fontSize: '0.92rem' }}>{f.tip}</p>
            <div
              style={{
                background: 'var(--indigo-50)',
                padding: 10,
                borderRadius: 12,
                fontSize: '0.9rem',
                fontWeight: 600,
                color: 'var(--indigo-900)',
              }}
            >
              “{f.offerText}”
            </div>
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
      <PageHeader title={t('promote.socialTitle')} backTo="/me" />
      <div className="page-pad">
        <div className="ss-card" style={{ background: 'var(--indigo-50)', borderColor: '#C7D2FE' }}>
          <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--indigo-900)' }}>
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
              <span style={{ fontSize: '2.2rem' }}>{g.icon}</span>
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
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <span>{st}</span>
              </div>
            ))}

            <div className="ss-card" style={{ borderColor: '#C7D2FE', background: 'var(--indigo-50)' }}>
              <strong style={{ fontSize: '0.88rem' }}>Ready-to-paste Bio:</strong>
              <p style={{ marginTop: 6, whiteSpace: 'pre-line', fontSize: '0.92rem' }}>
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
