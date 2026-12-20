import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileText,
  Heart,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  Store,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES, loadScriptFont, translate } from '../../lib/i18n';
import { SITE_URL } from '../../config/site';
import {
  DemoDataChip,
  EmptyState,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { useCelebrate } from '../../components/ui/CelebrationLayer';
import { Code } from '../../components/ui/Code';
import { MiddleTruncate } from '../../components/ui/MiddleTruncate';
import { Seo } from '../../components/seo/Seo';
import { MyProductsEditor } from './MyProductsEditor';
import { NeedShop } from '../../components/ui/NeedShop';
import { build } from '../../lib/api';
import { loadMyProducts } from '../../lib/myProducts';

/**
 * F4: Share-ready shop card (1080x1350 portrait PNG) + QR code
 */
export function ShareShopPage() {
  const { state, isLiveUser, t } = useApp();
  if (isLiveUser && !state.user?.hasShop) {
    return (
      <div>
        <Seo title={`${t('shareCard.title')} | Sapne Sach`} canonicalPath="/me/share" noindex />
        <PageHeader title={t('shareCard.title')} subtitle={t('shareCard.subtitle')} backTo={-1} />
        <div className="page-pad">
          <NeedShop what={t('shareCard.title')} />
        </div>
      </div>
    );
  }
  return <ShareShopCard />;
}

function ShareShopCard() {
  const { state, myShop: ctxShop, isLiveUser, showToast, t } = useApp();
  // Real accounts: read my own shop and products from the server (not the nearby market list).
  const [liveShop, setLiveShop] = useState(null);
  const [liveProducts, setLiveProducts] = useState([]);
  useEffect(() => {
    if (!isLiveUser) return;
    build.get('/shop').then(setLiveShop).catch(() => {});
    loadMyProducts(state.user?.shopId).then(setLiveProducts);
  }, [isLiveUser, state.user?.shopId]);
  const myShop = isLiveUser
    ? {
        ...(ctxShop || {}),
        id: ctxShop?.id || liveShop?.id,
        shopName: liveShop?.name || ctxShop?.shopName || state.user?.name || '',
        story: liveShop?.description || ctxShop?.story || '',
        city: ctxShop?.city || liveShop?.approxAreaName || state.user?.city || '',
      }
    : ctxShop;
  const celebrate = useCelebrate();
  const [cardLang, setCardLang] = useState(state.lang || 'en');
  const [printMode, setPrintMode] = useState(false);

  const canvasRef = useRef(null);
  const qrCanvasWrapRef = useRef(null);

  const shopSlug = myShop?.slug || myShop?.id || '';
  const shopUrl = `${SITE_URL}/shop/${shopSlug}`;
  const shopListings = state.listings.filter((l) => l.sellerId === myShop?.id);
  const topListing = isLiveUser ? liveProducts[0] || null : shopListings[0] || state.listings[0];

  useEffect(() => {
    loadScriptFont(cardLang);
    const canvas = canvasRef.current;
    if (!canvas || !myShop) return;

    const drawCard = async () => {
      try {
        await document.fonts.ready;
      } catch {
        // ignore
      }
      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const primary = myShop.brandColors?.primary || '#F59E0B';
      const accent = myShop.brandColors?.accent || '#3730A3';
      const bg = myShop.brandColors?.bg || '#FFF8EC';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Header band
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, W, 240);

      // Initial badge
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(60, 56, 128, 128, 32);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.font = '800 72px "Baloo 2", sans-serif';
      ctx.fillText((myShop.shopName || 'S').charAt(0), 102, 144);

      // Shop Name & City
      ctx.fillStyle = '#1E1B4B';
      ctx.font = '800 54px "Baloo 2", "Noto Sans", sans-serif';
      ctx.fillText((myShop.shopName || 'Sapne Sach Shop').slice(0, 26), 218, 118);

      ctx.font = '600 32px "Noto Sans", sans-serif';
      if (myShop.city) ctx.fillText(`📍 ${myShop.city}`, 218, 174);

      // Story
      ctx.fillStyle = '#4A4338';
      ctx.font = '600 34px "Noto Sans", sans-serif';
      ctx.fillText((myShop.story || '').slice(0, 52), 60, 315);

      const finishFooter = () => {
        // Price starting from
        if (topListing?.price) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.roundRect(60, 960, 420, 110, 24);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 48px "Baloo 2", sans-serif';
          ctx.fillText(`₹${topListing.price}+`, 94, 1030);
        }

        ctx.fillStyle = '#1E1B4B';
        ctx.font = '700 34px "Noto Sans", sans-serif';
        ctx.fillText(translate(cardLang, 'shareCard.orderOn'), 60, 1140);

        // Draw QR from hidden QRCodeCanvas
        const qrCanvas = qrCanvasWrapRef.current?.querySelector('canvas');
        if (qrCanvas) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(700, 910, 320, 320, 24);
          ctx.fill();
          ctx.drawImage(qrCanvas, 725, 935, 270, 270);
        }

        // Footer
        ctx.fillStyle = '#6F6657';
        ctx.font = '600 28px "Noto Sans", sans-serif';
        ctx.fillText(translate(cardLang, 'shareCard.footer'), 60, 1285);
      };

      if (topListing?.photoUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(60, 360, W - 120, 500, 28);
          ctx.fill();
          ctx.drawImage(img, 80, 380, W - 160, 460);
          finishFooter();
        };
        img.onerror = finishFooter;
        img.src = topListing.photoUrl;
      } else {
        // No photo: show the product name (or the shop's line) big in the middle, so the card is never empty.
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(60, 360, W - 120, 500, 28);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.font = '120px "Noto Color Emoji", sans-serif';
        ctx.fillText('🛍️', W / 2, 560);
        ctx.fillStyle = accent;
        ctx.font = '800 56px "Baloo 2", "Noto Sans", sans-serif';
        const mid = topListing?.title || myShop.shopName || '';
        ctx.fillText(mid.slice(0, 28), W / 2, 700);
        if (topListing?.title && shopListings.length + liveProducts.length > 1) {
          ctx.fillStyle = '#6F6657';
          ctx.font = '600 32px "Noto Sans", sans-serif';
          ctx.fillText(`+ ${Math.max(shopListings.length, liveProducts.length) - 1}`, W / 2, 770);
        }
        ctx.textAlign = 'left';
        finishFooter();
      }
    };

    const timer = setTimeout(drawCard, 80);
    return () => clearTimeout(timer);
  }, [myShop, topListing, cardLang, shopUrl, printMode]);

  const shareFilename = `${(myShop?.shopName || 'sapne-sach').toLowerCase().replace(/\s+/g, '-')}-card.png`;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = shareFilename;
    a.click();
    showToast(t('ui.ad.downloaded'));
  };

  const handleShareWa = async () => {
    celebrate('adShared', t('celebrate.adShared'));
    const text = `${myShop?.shopName} (${myShop?.city}) — ${t('shareCard.orderOn')}: ${shopUrl}`;
    try {
      if (navigator.share && canvasRef.current) {
        const blob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/png'));
        const file = blob ? new File([blob], 'sapne-sach-shop.png', { type: 'image/png' }) : null;
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: myShop?.shopName, text, files: [file] });
          return;
        }
        await navigator.share({ title: myShop?.shopName, text, url: shopUrl });
        return;
      }
    } catch {
      // fallback
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div>
      <Seo title={`${t('shareCard.title')} | Sapne Sach`} canonicalPath="/me/share" noindex />
      <PageHeader title={t('shareCard.title')} subtitle={t('shareCard.subtitle')} backTo={-1} />
      <div className="page-pad">
        {/* Hidden QR canvas for embedding into 1080x1350 Shop Card PNG */}
        <div ref={qrCanvasWrapRef} style={{ position: 'absolute', left: -9999, top: -9999 }} aria-hidden="true">
          <QRCodeCanvas value={shopUrl} size={270} bgColor="#FFFFFF" fgColor="#1E1B4B" includeMargin={false} />
        </div>

        {/* Language Picker for Card */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label className="ss-label">{t('shareCard.cardLang')}</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setCardLang(l.code)}
                className={`ss-chip ${cardLang === l.code ? 'ss-chip-saffron' : ''}`}
              >
                {l.nativeName}
              </button>
            ))}
          </div>
        </div>

        {!printMode ? (
          <div className="ss-card" style={{ padding: 10 }}>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={t('imgAlt.shopCardPreview', { shopName: myShop?.shopName || '' })}
              style={{ width: '100%', aspectRatio: '4 / 5', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--cream-50)' }}
            />
          </div>
        ) : (
          /* A5 Print QR Layout */
          <div
            className="ss-card"
            style={{
              textAlign: 'center',
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              borderColor: '#1E1B4B',
              borderWidth: 2,
            }}
          >
            <h2>{myShop?.shopName}</h2>
            <p>{myShop?.city}</p>
            <QRCodeSVG value={shopUrl} size={200} fgColor="#1E1B4B" />
            <strong style={{ color: 'var(--indigo-700)' }}>{translate(cardLang, 'shareCard.orderOn')}</strong>
            <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', maxWidth: '100%' }}>
              <MiddleTruncate text={shopUrl} tailLength={16} />
            </span>
            <PrimaryButton compact icon={Printer} onClick={() => window.print()}>
              {t('shareCard.printQr')}
            </PrimaryButton>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>
          <MiddleTruncate text={shareFilename} tailLength={10} />
          <Code>{myShop?.slug || myShop?.id || 'shop'}</Code>
        </div>

        <PrimaryButton icon={Share2} onClick={handleShareWa}>
          {t('shareCard.shareWa')}
        </PrimaryButton>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          <SecondaryButton compact icon={Download} onClick={handleDownload}>
            PNG
          </SecondaryButton>
          <SecondaryButton
            compact
            icon={Copy}
            onClick={() => {
              navigator.clipboard?.writeText(shopUrl);
              showToast(t('common.copied'));
            }}
          >
            {t('common.copy')}
          </SecondaryButton>
          <SecondaryButton compact icon={QrCode} onClick={() => setPrintMode((v) => !v)}>
            {printMode ? 'Card' : 'A5 QR'}
          </SecondaryButton>
        </div>
      </div>
    </div>
  );
}

/**
 * F9: Catalogue / price-list PDF (lazy-loaded jsPDF + QR)
 */
export function CataloguePdfPage() {
  const { state, isLiveUser, t } = useApp();
  if (isLiveUser && !state.user?.hasShop) {
    return (
      <div>
        <Seo title={`${t('catalogue.title')} | Sapne Sach`} canonicalPath="/me/catalogue" noindex />
        <PageHeader title={t('catalogue.title')} backTo={-1} />
        <div className="page-pad">
          <NeedShop what={t('catalogue.title')} />
        </div>
      </div>
    );
  }
  return <CataloguePdfInner />;
}

function CataloguePdfInner() {
  const { state, myShop, showToast, isLiveUser, t } = useApp();
  // Real accounts: only your own products (loaded by the editor). Demo: the sample listings.
  const [mine, setMine] = useState(null);
  const products = isLiveUser ? mine || [] : state.listings;
  const [selectedIds, setSelectedIds] = useState(() => state.listings.map((l) => l.id));
  const onLoaded = (list) => {
    setMine(list);
    setSelectedIds(list.map((l) => l.id));
  };
  const [layout, setLayout] = useState('grid');
  const [generating, setGenerating] = useState(false);
  const pdfFilename = `${(myShop?.shopName || 'Sapne_Sach').replace(/\s+/g, '_')}_Catalogue_2026_v1.pdf`;

  const toggleId = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadPdf = async () => {
    setGenerating(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const chosen = products.filter((l) => selectedIds.includes(l.id));

      doc.setFillColor(245, 158, 11);
      doc.rect(0, 0, 595, 92, 'F');
      doc.setTextColor(30, 27, 75);
      doc.setFontSize(22);
      doc.text(myShop?.shopName || 'Sapne Sach Catalogue', 40, 48);
      doc.setFontSize(12);
      doc.text(`${myShop?.city || 'India'} · Order online: ${SITE_URL}/shop/${myShop?.slug || myShop?.id}`, 40, 72);

      let y = 130;
      chosen.forEach((item, idx) => {
        if (y > 760) {
          doc.addPage();
          y = 50;
        }
        doc.setTextColor(30, 27, 75);
        doc.setFontSize(14);
        doc.text(`${idx + 1}. ${item.title}`, 40, y);
        doc.setTextColor(55, 48, 163);
        doc.text(`Rs. ${item.price}`, 480, y);
        doc.setTextColor(74, 67, 56);
        doc.setFontSize(10);
        doc.text((item.description || '').slice(0, 88), 40, y + 16);
        y += layout === 'grid' ? 54 : 46;
      });

      doc.setFontSize(10);
      doc.setTextColor(111, 102, 87);
      doc.text('Made with Sapne Sach', 40, 815);
      doc.save(pdfFilename);
      showToast('A4 Catalogue PDF downloaded!');
    } catch {
      window.print();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <Seo title={`${t('catalogue.title')} | Sapne Sach`} canonicalPath="/me/catalogue" noindex />
      <PageHeader title={t('catalogue.title')} backTo="/me" />
      <div className="page-pad">
        <MyProductsEditor onLoaded={onLoaded} />
        <div className="ss-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>{t('catalogue.layout')}</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => setLayout('grid')}
              className={`ss-chip ${layout === 'grid' ? 'ss-chip-saffron' : ''}`}
            >
              {t('catalogue.grid')}
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              className={`ss-chip ${layout === 'list' ? 'ss-chip-saffron' : ''}`}
            >
              {t('catalogue.list')}
            </button>
          </div>
        </div>

        <div className="ss-card ss-hang-list" style={{ gap: 'var(--space-2)' }}>
          <strong>{t('catalogue.selectProducts')} ({selectedIds.length})</strong>
          {products.map((item) => {
            const checked = selectedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className={`ss-hang-row ${checked ? 'is-selected' : ''}`}
                style={{ justifyContent: 'space-between' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={checked} onChange={() => toggleId(item.id)} />
                  <span style={{ fontWeight: 600 }}>{item.title}</span>
                </span>
                <strong>₹{item.price}</strong>
              </label>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>
          <MiddleTruncate text={pdfFilename} tailLength={10} />
          <Code>{selectedIds.length}P</Code>
        </div>

        <PrimaryButton
          icon={FileText}
          loading={generating}
          disabled={selectedIds.length === 0}
          onClick={handleDownloadPdf}
        >
          {t('catalogue.downloadPdf')}
        </PrimaryButton>
      </div>
    </div>
  );
}

/**
 * F10: Saved Sellers + Order Again (Reorder)
 */
export function SavedSellersPage() {
  const { state, toggleSavedSeller, createOffer, showToast, t } = useApp();
  const navigate = useNavigate();

  const savedList = state.sellers.filter((s) => (state.savedSellers || []).includes(s.id));

  return (
    <div>
      <Seo title={`${t('saved.title')} | Sapne Sach`} canonicalPath="/me/saved" noindex />
      <PageHeader title={t('saved.title')} backTo="/me" rightSlot={<DemoDataChip />} />
      <div className="page-pad">
        {savedList.length === 0 ? (
          <EmptyState
            message={t('saved.empty')}
            actionLabel={t('nav.market')}
            onAction={() => navigate('/market')}
          />
        ) : (
          savedList.map((seller) => (
            <div key={seller.id} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--indigo-900)' }}>{seller.shopName}</h3>
                  <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
                    {seller.name} · {seller.city}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSavedSeller(seller.id)}
                  className="ss-chip"
                  aria-label="Remove saved seller"
                >
                  <Heart size={18} fill="var(--error)" color="var(--error)" />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <SecondaryButton compact icon={Store} onClick={() => navigate(`/shop/${seller.slug || seller.id}`)}>
                  {t('shopCreate.viewShop')}
                </SecondaryButton>
                <PrimaryButton
                  compact
                  icon={RefreshCw}
                  onClick={() => {
                    createOffer({
                      listingId: 'list-1',
                      listingTitle: `${seller.shopName} — Reorder`,
                      listedPrice: 900,
                      fromId: state.user?.id || 'buyer-ramesh',
                      fromName: state.user?.name || 'Ramesh Verma',
                      toId: seller.id,
                      toName: seller.shopName,
                      price: 900,
                      note: 'Repeat order',
                    });
                    showToast('Reorder offer prefilled and sent!');
                    navigate('/market?tab=offers');
                  }}
                >
                  {t('saved.orderAgain')}
                </PrimaryButton>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
