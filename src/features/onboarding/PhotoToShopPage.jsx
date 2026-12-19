import React, { useRef, useState } from 'react';
import { Camera, Check, Megaphone, Mic, QrCode, Sparkles, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { analyzeListingInput } from '../../lib/aiEngine';
import { compressImageFile } from '../../lib/image';
import {
  AIChip,
  EstimateChip,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { AIProgress } from '../../components/ui/AIProgress';
import { PhotoImprover } from '../../components/ui/PhotoImprover';
import { MiddleTruncate } from '../../components/ui/MiddleTruncate';
import { useCelebrate } from '../../components/ui/CelebrationLayer';
import { MicButton } from '../../components/voice/VoiceControls';
import { Seo } from '../../components/seo/Seo';

const SAMPLE_CAKE_PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#FEF3C7"/><circle cx="200" cy="145" r="88" fill="#FFFFFF"/><text x="200" y="172" font-size="86" text-anchor="middle">🎂</text><rect x="75" y="242" width="250" height="34" rx="17" fill="#3730A3"/><text x="200" y="264" font-size="16" font-family="sans-serif" fill="#FFF8EC" font-weight="bold" text-anchor="middle">Homemade Eggless Cake</text></svg>'
)}`;

export function PhotoToShopPage() {
  const { state, createShopAndListing, showToast, t } = useApp();
  const celebrate = useCelebrate();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [mode, setMode] = useState('choose'); // choose | voice | processing | draft | success
  const [aiStatus, setAiStatus] = useState('loading');
  const [lastArgs, setLastArgs] = useState(null);
  const [voiceNote, setVoiceNote] = useState('');
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState(SAMPLE_CAKE_PHOTO);
  const [photoUrl, setPhotoUrl] = useState(SAMPLE_CAKE_PHOTO);
  const [photoName, setPhotoName] = useState('homemade_cake_sample_photo_v1.jpg');
  const [draft, setDraft] = useState({
    shopName: `${state.user?.name || 'Lakshmi'} Home Bakes`,
    title: '',
    category: 'Bakery & Cakes',
    price: 650,
    description: '',
    city: state.user?.city || 'Chennai',
    language: state.lang,
  });
  const [createdIds, setCreatedIds] = useState(null);

  const runAnalysis = async ({ text = '', hasPhoto = false, imgUrl = SAMPLE_CAKE_PHOTO }) => {
    setLastArgs({ text, hasPhoto, imgUrl });
    setOriginalPhotoUrl(imgUrl);
    setPhotoUrl(imgUrl);
    setAiStatus('loading');
    setMode('processing');

    try {
      const result = await analyzeListingInput({
        text,
        hasPhoto,
        lang: state.lang,
        city: state.user?.city || 'Chennai',
      });
      setDraft((prev) => ({
        ...prev,
        ...result,
        shopName: `${state.user?.name || 'Lakshmi'} Home Bakes`,
      }));
      setAiStatus('success');
      setTimeout(() => setMode('draft'), 250);
    } catch {
      setAiStatus('error');
      showToast('Could not read automatically — please fill manually', 'error');
    }
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name || 'uploaded_product_photo_v1.jpg');
    try {
      const compressed = await compressImageFile(file);
      runAnalysis({ text: voiceNote, hasPhoto: true, imgUrl: compressed.dataUrl });
    } catch {
      runAnalysis({ text: voiceNote, hasPhoto: true, imgUrl: SAMPLE_CAKE_PHOTO });
    }
  };

  const handleCreateShop = () => {
    const res = createShopAndListing({
      ...draft,
      photoUrl,
    });
    setCreatedIds(res);
    setMode('success');
    celebrate('shopCreated', t('celebrate.shopCreated'));
  };

  return (
    <div style={{ position: 'relative', minHeight: '100%' }}>
      <Seo title={`${t('shopCreate.title')} | Sapne Sach`} canonicalPath="/onboarding/shop" noindex />

      <PageHeader
        title={t('shopCreate.title')}
        backTo="/home"
        rightSlot={
          mode === 'choose' && (
            <button type="button" className="ss-chip" onClick={() => navigate('/home')}>
              {t('common.skip')}
            </button>
          )
        }
      />

      <div className="page-pad">
        {mode === 'choose' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handlePhotoSelect}
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="ss-card ss-card-interactive"
              style={{
                background: 'var(--saffron-500)',
                color: 'var(--indigo-900)',
                minHeight: 132,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                border: 'none',
              }}
            >
              <Camera size={40} />
              <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--fs-h1)', fontWeight: 700 }}>
                {t('shopCreate.takePhoto')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('voice')}
              className="ss-card ss-card-interactive"
              style={{
                background: 'var(--white)',
                borderColor: 'var(--indigo-700)',
                borderWidth: 2,
                color: 'var(--indigo-700)',
                minHeight: 120,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Mic size={36} />
              <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--fs-h2)', fontWeight: 700 }}>
                {t('shopCreate.tellUs')}
              </span>
            </button>

            <button
              type="button"
              className="ss-btn ss-btn-secondary"
              onClick={() => runAnalysis({ text: 'eggless vanilla cake 650', hasPhoto: true })}
            >
              <Sparkles size={18} />
              <span>Try instant sample cake photo</span>
            </button>
          </div>
        )}

        {mode === 'voice' && (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>{t('shopCreate.tellUs')}</h2>
              <InlineSpeak text={t('shopCreate.tellUs')} />
            </div>
            <MicButton
              value={voiceNote}
              onChange={setVoiceNote}
              suggestions={[
                'Homemade eggless vanilla cake 1 kg ₹650',
                'Sun-dried mango pickle 500g ₹260',
                'Handloom cotton saree with blouse ₹1550',
              ]}
              onSubmit={(val) => runAnalysis({ text: val, hasPhoto: false })}
              submitLabel={t('common.next')}
            />
          </div>
        )}

        {mode === 'processing' && (
          <AIProgress
            steps={[
              t('shopCreate.processing1'),
              t('shopCreate.processing2'),
              t('shopCreate.processing3'),
              t('aiProgress.step4'),
            ]}
            status={aiStatus}
            onRetry={() => lastArgs && runAnalysis(lastArgs)}
            onTypeInstead={() => setMode('draft')}
          />
        )}

        {mode === 'draft' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <AIChip />
                  <EstimateChip label="Price hint" />
                </div>
                <InlineSpeak text={`${draft.title}. ₹${draft.price}. ${draft.description}`} />
              </div>

              <PhotoImprover
                originalUrl={originalPhotoUrl}
                valueUrl={photoUrl}
                onChange={setPhotoUrl}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>
                <MiddleTruncate text={photoName} tailLength={10} />
              </div>

              <div>
                <label className="ss-label">Shop name</label>
                <input
                  className="ss-input"
                  value={draft.shopName}
                  onChange={(e) => setDraft({ ...draft, shopName: e.target.value })}
                />
              </div>

              <div>
                <label className="ss-label">{t('shopCreate.fieldTitle')}</label>
                <input
                  className="ss-input"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="ss-label">{t('shopCreate.fieldPrice')}</label>
                  <input
                    type="number"
                    className="ss-input"
                    value={draft.price}
                    onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="ss-label">{t('shopCreate.fieldCity')}</label>
                  <input
                    className="ss-input"
                    value={draft.city}
                    onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="ss-label">{t('shopCreate.fieldDesc')}</label>
                <textarea
                  className="ss-textarea"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>
            </div>

            <PrimaryButton icon={Check} onClick={handleCreateShop}>
              {t('shopCreate.createBtn')}
            </PrimaryButton>
          </div>
        )}

        {mode === 'success' && (
          <div className="ss-card" style={{ textAlign: 'center', padding: 24, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
            <div style={{ fontSize: 'var(--fs-display)' }}>🎉</div>
            <h2>{t('shopCreate.successTitle')}</h2>
            <p style={{ color: 'var(--ink-700)' }}>{t('shopCreate.successBody')}</p>
            <span className="ss-chip ss-chip-founding">{t('match.foundingSeller')}</span>
            <PrimaryButton
              icon={QrCode}
              onClick={() => navigate('/me/share')}
            >
              {t('shareCard.title')}
            </PrimaryButton>
            <SecondaryButton
              icon={Megaphone}
              onClick={() => navigate('/me/ads')}
            >
              {t('shopCreate.makeAd')}
            </SecondaryButton>
            <SecondaryButton
              icon={Store}
              onClick={() => navigate(`/shop/${createdIds?.slug || createdIds?.sellerId || 'seller-me'}`)}
            >
              {t('shopCreate.viewShop')}
            </SecondaryButton>
          </div>
        )}
      </div>
    </div>
  );
}
