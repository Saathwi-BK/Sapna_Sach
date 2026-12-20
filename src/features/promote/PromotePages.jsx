import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Copy, Download, Share2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { FESTIVALS, SOCIAL_GUIDES } from '../../data/demoData';
import { generateAdAssets } from '../../lib/aiEngine';
import { LANGUAGES, loadScriptFont } from '../../lib/i18n';
import { SITE_HOST, SITE_URL } from '../../config/site';
import { loadMyProducts } from '../../lib/myProducts';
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
import { QRCodeCanvas } from 'qrcode.react';

const POSTER_TEMPLATES = [
  { id: 'festival', name: 'Festival', badge: '🪔 Festive Special', bg: '#FEF3C7', band: '#D97706', text: '#FFFFFF', accent: '#1E1B4B' },
  { id: 'discount', name: 'Discount', badge: '🏷️ Special Offer', bg: '#FFF8EC', band: '#F59E0B', text: '#1E1B4B', accent: '#B23A2E' },
  { id: 'new', name: 'New Arrival', badge: '✨ Fresh Launch', bg: '#EEF2FF', band: '#3730A3', text: '#FFFFFF', accent: '#F59E0B' },
  { id: 'handmade', name: 'Handmade', badge: '🧶 Crafted Locally', bg: '#FFF8EC', band: '#92400E', text: '#FFFFFF', accent: '#3730A3' },
  { id: 'food', name: 'Food', badge: '🍲 Homemade Fresh', bg: '#FFFFFF', band: '#2B7549', text: '#FFFFFF', accent: '#1E1B4B' },
  { id: 'service', name: 'Service', badge: '🛠️ Trusted Service', bg: '#F5F3FF', band: '#4F46E5', text: '#FFFFFF', accent: '#F59E0B' },
];

// Words printed ON the poster, in the ad's language (not the app's language).
const POSTER_WORDS = {
  en: { scan: 'Scan to see all products', visit: 'Visit our shop', from: 'from', order: 'Order on WhatsApp', festival: '🪔 Festive Special', discount: '🏷️ Special Offer', new: '✨ New Arrival', handmade: '🧶 Handmade', food: '🍲 Homemade Fresh', service: '🛠️ Trusted Service' },
  hi: { scan: 'सारा सामान देखने के लिए स्कैन करें', visit: 'हमारी दुकान पर आइए', from: 'से शुरू', order: 'WhatsApp पर ऑर्डर करें', festival: '🪔 त्योहार स्पेशल', discount: '🏷️ ख़ास ऑफ़र', new: '✨ नया आया', handmade: '🧶 हाथ से बना', food: '🍲 घर का ताज़ा', service: '🛠️ भरोसेमंद सेवा' },
  ta: { scan: 'எல்லாப் பொருட்களையும் பார்க்க ஸ்கேன் செய்யுங்கள்', visit: 'எங்கள் கடைக்கு வாருங்கள்', from: 'முதல்', order: 'WhatsApp-இல் ஆர்டர் செய்யுங்கள்', festival: '🪔 பண்டிகை சிறப்பு', discount: '🏷️ சிறப்புச் சலுகை', new: '✨ புதிய வரவு', handmade: '🧶 கையால் செய்தது', food: '🍲 வீட்டுச் சுவை', service: '🛠️ நம்பகமான சேவை' },
  bn: { scan: 'সব জিনিস দেখতে স্ক্যান করুন', visit: 'আমাদের দোকানে আসুন', from: 'থেকে', order: 'WhatsApp-এ অর্ডার করুন', festival: '🪔 উৎসব স্পেশাল', discount: '🏷️ বিশেষ অফার', new: '✨ নতুন এসেছে', handmade: '🧶 হাতে তৈরি', food: '🍲 ঘরের তাজা', service: '🛠️ ভরসার পরিষেবা' },
  kn: { scan: 'ಎಲ್ಲ ವಸ್ತುಗಳನ್ನು ನೋಡಲು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', visit: 'ನಮ್ಮ ಅಂಗಡಿಗೆ ಬನ್ನಿ', from: 'ರಿಂದ', order: 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ', festival: '🪔 ಹಬ್ಬದ ವಿಶೇಷ', discount: '🏷️ ವಿಶೇಷ ಆಫರ್', new: '✨ ಹೊಸ ಆಗಮನ', handmade: '🧶 ಕೈಯಿಂದ ಮಾಡಿದ್ದು', food: '🍲 ಮನೆಯ ತಾಜಾ', service: '🛠️ ನಂಬಿಕೆಯ ಸೇವೆ' },
};

export function AdMakerPage() {
  const { state, myShop: ctxShop, isLiveUser, showToast, setAdDraftSeed, t } = useApp();
  const celebrate = useCelebrate();
  const canvasRef = useRef(null);

  // Signed-in people advertise THEIR OWN products (not other sellers' market items).
  const [myProducts, setMyProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(isLiveUser);
  useEffect(() => {
    if (!isLiveUser) return undefined;
    let on = true;
    loadMyProducts(state.user?.shopId)
      .then((list) => on && setMyProducts(list.map((p) => ({ ...p, city: state.user?.city || '' }))))
      .finally(() => on && setLoadingProducts(false));
    return () => {
      on = false;
    };
  }, [isLiveUser, state.user?.shopId]);
  const products = isLiveUser ? myProducts : state.listings;
  // The shop shown on the poster: your own shop, or your name if you have no shop yet.
  const myShop = isLiveUser
    ? state.user?.hasShop
      ? { ...ctxShop, city: state.user?.city || ctxShop?.city || '' }
      : { shopName: state.user?.name || 'Sapne Sach', city: state.user?.city || '', slug: '' }
    : ctxShop;

  // Poster for the WHOLE shop (several products + QR) or for one product
  const [mode, setMode] = useState('shop');
  const shopProducts = isLiveUser
    ? myProducts
    : (state.listings.filter((l) => l.sellerId === ctxShop?.id).length ? state.listings.filter((l) => l.sellerId === ctxShop?.id) : state.listings);
  const shopSlug = myShop?.slug || (isLiveUser ? state.user?.shopId : myShop?.id) || '';
  const shopUrl = shopSlug ? `${SITE_URL}/shop/${shopSlug}` : SITE_URL;
  const qrWrapRef = useRef(null);

  const [selectedListingId, setSelectedListingId] = useState(isLiveUser ? 'custom' : state.listings[0]?.id || 'custom');
  useEffect(() => {
    if (isLiveUser && myProducts.length && selectedListingId === 'custom') setSelectedListingId(myProducts[0].id);
  }, [myProducts]);
  // "Write my own product": works even before you have a shop.
  const [customTitle, setCustomTitle] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customPhoto, setCustomPhoto] = useState('');
  const [adLang, setAdLang] = useState(state.lang || 'ta');
  const [activeTab, setActiveTab] = useState('poster'); // poster | whatsapp | caption | reel
  const [templateId, setTemplateId] = useState('festival');
  const [aspectRatio, setAspectRatio] = useState('1:1'); // '1:1' | '9:16'
  const [showPrice, setShowPrice] = useState(true);
  const [customAccent, setCustomAccent] = useState(myShop?.brandColors?.primary || '');
  const [overlayText, setOverlayText] = useState(state.adDraftSeed || '');
  const [assets, setAssets] = useState({ whatsapp: '', caption: '', reel: '', headline: '' });

  const custom = {
    id: 'custom',
    title: customTitle.trim() || t('ui.ad.yourProduct'),
    price: customPrice === '' ? '' : Number(customPrice),
    photoUrl: customPhoto,
    description: '',
    city: myShop?.city || state.user?.city || '',
  };
  const listing = selectedListingId === 'custom' ? custom : products.find((l) => l.id === selectedListingId) || custom;
  const words = POSTER_WORDS[adLang] || POSTER_WORDS.en;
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
  }, [selectedListingId, adLang, overlayText, customTitle, customPrice, myProducts]);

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
      const tall = aspectRatio === '9:16';
      const H = tall ? 1280 : 720;
      canvas.width = W;
      canvas.height = H;
      const band = customAccent || tpl.band;
      const ink = '#1E1B4B';
      const FONT_HEAD = '"Baloo 2", "Noto Sans", sans-serif';
      const FONT_BODY = '"Noto Sans", sans-serif';
      const badgeWords = words[tpl.id] || tpl.badge;
      const emoji = badgeWords.split(' ')[0];
      const badgeText = badgeWords.split(' ').slice(1).join(' ');

      const rr = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
      };
      // Fit text into maxW by shrinking, then cut with "…" if still too long.
      const fitText = (text, maxW, size, weight, family, min = 18) => {
        let s = size;
        ctx.font = `${weight} ${s}px ${family}`;
        while (ctx.measureText(text).width > maxW && s > min) {
          s -= 2;
          ctx.font = `${weight} ${s}px ${family}`;
        }
        let t = text;
        while (ctx.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -2) + '…';
        return t;
      };
      const wrap = (text, maxW, maxLines) => {
        const out = [];
        let line = '';
        for (const w of String(text).split(/\s+/)) {
          const next = line ? `${line} ${w}` : w;
          if (ctx.measureText(next).width > maxW && line) {
            out.push(line);
            line = w;
          } else line = next;
        }
        if (line) out.push(line);
        if (out.length > maxLines) {
          out.length = maxLines;
          out[maxLines - 1] = out[maxLines - 1].replace(/.{0,2}$/, '…');
        }
        return out;
      };

      // Background: soft colour wash with two large decorative circles
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, tpl.bg);
      bgGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = band;
      ctx.beginPath();
      ctx.arc(W - 40, 30, 190, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.09;
      ctx.beginPath();
      ctx.arc(30, H - 40, 160, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Badge pill
      ctx.font = `700 22px ${FONT_BODY}`;
      const pillW = Math.min(ctx.measureText(`${emoji}  ${badgeText}`).width + 44, W - 80);
      ctx.fillStyle = band;
      rr(40, 36, pillW, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(fitText(`${emoji}  ${badgeText}`, pillW - 40, 22, 700, FONT_BODY), 62, 67);

      // Shop name and city
      ctx.fillStyle = ink;
      ctx.fillText(fitText(myShop?.shopName || 'Sapne Sach', W - 80, 46, 800, FONT_HEAD, 26), 40, 136);
      const cityName = mode === 'shop' ? myShop?.city || state.user?.city || '' : listing.city;
      if (mode === 'shop' && overlayText) {
        ctx.fillStyle = band;
        ctx.fillText(fitText(overlayText, W - 80, 24, 700, FONT_BODY, 14), 40, 172);
      } else if (cityName) {
        ctx.fillStyle = '#6F6657';
        ctx.font = `600 21px ${FONT_BODY}`;
        ctx.fillText(`📍 ${cityName}`, 40, 170);
      }

      // ---------- Whole-shop poster: product grid + QR code ----------
      const loadImg = (src) =>
        new Promise((res) => {
          if (!src) return res(null);
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => res(im);
          im.onerror = () => res(null);
          im.src = src;
        });
      const coverDraw = (im, x, y, w, h) => {
        const sc = Math.max(w / im.width, h / im.height);
        ctx.drawImage(im, x + (w - im.width * sc) / 2, y + (h - im.height * sc) / 2, im.width * sc, im.height * sc);
      };
      const emojiCard = (x, y, w, h, size) => {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, band);
        g.addColorStop(1, tpl.accent);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${size}px "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(emoji, x + w / 2, y + h / 2 + 4);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      };
      const drawShop = async () => {
        const items = shopProducts.slice(0, tall ? 6 : 4);
        const imgs = await Promise.all(items.map((it) => loadImg(it.photoUrl)));
        const footH = tall ? 170 : 124;
        const footY = H - footH - 32;
        const top = 196;
        const bottom = footY - 22;
        if (!items.length) {
          ctx.save();
          rr(40, top, W - 80, bottom - top, 26);
          ctx.clip();
          emojiCard(40, top, W - 80, bottom - top, tall ? 200 : 120);
          ctx.restore();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(fitText(overlayText || words.visit, W - 140, tall ? 52 : 38, 800, FONT_HEAD), W / 2, bottom - 36);
          ctx.textAlign = 'left';
        } else {
          const cols = items.length === 1 ? 1 : 2;
          const rows = Math.ceil(items.length / cols);
          const gap = 18;
          const tw = (W - 80 - gap * (cols - 1)) / cols;
          const th = (bottom - top - gap * (rows - 1)) / rows;
          const textH = 70;
          items.forEach((it, i) => {
            const isLastAlone = cols === 2 && i === items.length - 1 && items.length % 2 === 1;
            const x = isLastAlone ? 40 : 40 + (i % cols) * (tw + gap);
            const w = isLastAlone ? W - 80 : tw;
            const y = top + Math.floor(i / cols) * (th + gap);
            ctx.save();
            ctx.shadowColor = 'rgba(30,27,75,0.14)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 5;
            ctx.fillStyle = '#FFFFFF';
            rr(x, y, w, th, 20);
            ctx.fill();
            ctx.restore();
            ctx.save();
            rr(x, y, w, th - textH, [20, 20, 0, 0]);
            ctx.clip();
            if (imgs[i]) coverDraw(imgs[i], x, y, w, th - textH);
            else emojiCard(x, y, w, th - textH, Math.min(w, th - textH) * 0.42);
            ctx.restore();
            ctx.fillStyle = ink;
            ctx.fillText(fitText(it.title || '', w - 28, 22, 700, FONT_HEAD, 20), x + 14, y + th - textH + 30);
            if (showPrice && it.price !== '' && it.price != null) {
              ctx.fillStyle = tpl.accent === '#1E1B4B' ? '#B23A2E' : tpl.accent;
              ctx.font = `800 22px ${FONT_HEAD}`;
              ctx.fillText(`₹${it.price}`, x + 14, y + th - 14);
            }
          });
        }
        // Footer: QR to the shop + how to order
        ctx.save();
        ctx.shadowColor = 'rgba(30,27,75,0.12)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#FFFFFF';
        rr(40, footY, W - 80, footH, 24);
        ctx.fill();
        ctx.restore();
        const qr = qrWrapRef.current?.querySelector('canvas');
        const q = footH - 24;
        if (qr) ctx.drawImage(qr, 52, footY + 12, q, q);
        const tx = 52 + q + 22;
        const maxW = W - 40 - tx - 20;
        ctx.fillStyle = ink;
        ctx.fillText(fitText(`📱 ${words.scan}`, maxW, tall ? 28 : 22, 800, FONT_BODY, 14), tx, footY + (tall ? 50 : 38));
        ctx.fillStyle = '#25A244';
        ctx.fillText(fitText(`💬 ${words.order}`, maxW, tall ? 26 : 20, 700, FONT_BODY, 14), tx, footY + (tall ? 94 : 70));
        ctx.fillStyle = '#6F6657';
        ctx.font = `600 ${tall ? 22 : 17}px ${FONT_BODY}`;
        ctx.fillText(SITE_HOST, tx, footY + (tall ? 134 : 100));
      };
      if (mode === 'shop') {
        await drawShop();
        return;
      }

      const finish = (img) => {
        const photoY = 192;
        const photoH = tall ? 700 : 262;
        const photoW = W - 80;
        // Photo card with a soft shadow; photo is cropped to fill (not stretched)
        ctx.save();
        ctx.shadowColor = 'rgba(30,27,75,0.18)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        ctx.fillStyle = '#FFFFFF';
        rr(40, photoY, photoW, photoH, 26);
        ctx.fill();
        ctx.restore();
        ctx.save();
        rr(40, photoY, photoW, photoH, 26);
        ctx.clip();
        if (img) {
          const s = Math.max(photoW / img.width, photoH / img.height);
          const dw = img.width * s;
          const dh = img.height * s;
          ctx.drawImage(img, 40 + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
        } else {
          // No photo: a coloured card with the badge emoji and a dotted pattern, so it never looks empty
          const g = ctx.createLinearGradient(40, photoY, 40 + photoW, photoY + photoH);
          g.addColorStop(0, band);
          g.addColorStop(1, tpl.accent);
          ctx.fillStyle = g;
          ctx.fillRect(40, photoY, photoW, photoH);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          for (let x = 60; x < 40 + photoW; x += 34) {
            for (let y = photoY + 20; y < photoY + photoH; y += 34) {
              ctx.beginPath();
              ctx.arc(x, y, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(W / 2, photoY + photoH / 2, Math.min(photoH, photoW) * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = `${Math.round(Math.min(photoH, photoW) * 0.4)}px "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(emoji, W / 2, photoY + photoH / 2 + 6);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        }
        ctx.restore();

        // Product title (up to 2 lines) and short description, centred between photo and footer
        const footH = 88;
        const footY = H - footH - 32;
        const titleSize = tall ? 48 : 38;
        const titleGap = tall ? 56 : 44;
        const descSize = tall ? 26 : 22;
        const descGap = tall ? 36 : 30;
        ctx.font = `800 ${titleSize}px ${FONT_HEAD}`;
        const titleLines = wrap(overlayText || listing.title, W - 80, 2);
        ctx.font = `500 ${descSize}px ${FONT_BODY}`;
        const descLines = listing.description && (tall || titleLines.length < 2) ? wrap(listing.description, W - 80, tall ? 3 : 1) : [];
        const blockH = titleLines.length * titleGap + descLines.length * descGap;
        const space = footY - (photoY + photoH);
        let y = photoY + photoH + Math.max(14, (space - blockH) / 2) + titleSize * 0.85;
        ctx.fillStyle = ink;
        ctx.font = `800 ${titleSize}px ${FONT_HEAD}`;
        for (const l of titleLines) {
          ctx.fillText(l, 40, y);
          y += titleGap;
        }
        ctx.fillStyle = '#4A4338';
        ctx.font = `500 ${descSize}px ${FONT_BODY}`;
        for (const l of descLines) {
          ctx.fillText(l, 40, y - titleGap + descGap + 4);
          y += descGap;
        }

        // Footer card: price + how to order
        ctx.save();
        ctx.shadowColor = 'rgba(30,27,75,0.12)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#FFFFFF';
        rr(40, footY, W - 80, footH, 24);
        ctx.fill();
        ctx.restore();
        const hasPrice = showPrice && listing.price !== '' && listing.price != null;
        let tx = 68;
        if (hasPrice) {
          ctx.font = `800 40px ${FONT_HEAD}`;
          const priceTxt = `₹${listing.price}`;
          const pw = Math.max(ctx.measureText(priceTxt).width + 44, 130);
          ctx.fillStyle = tpl.accent;
          rr(52, footY + 12, pw, footH - 24, 18);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(priceTxt, 74, footY + 59);
          tx = 52 + pw + 24;
        }
        ctx.fillStyle = '#25A244';
        ctx.fillText(fitText(`💬 ${words.order}`, W - 40 - tx - 24, 24, 700, FONT_BODY, 16), tx, footY + 40);
        ctx.fillStyle = '#6F6657';
        ctx.font = `600 19px ${FONT_BODY}`;
        ctx.fillText(SITE_HOST, tx, footY + 68);
      };
      if (listing.photoUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => finish(img);
        img.onerror = () => finish(null);
        img.src = listing.photoUrl;
      } else {
        finish(null);
      }
    };

    drawPoster();
  }, [mode, shopUrl, selectedListingId, customTitle, customPrice, customPhoto, myProducts, tpl, overlayText, adLang, aspectRatio, showPrice, customAccent]);

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `sapne-sach-${listing?.id || 'poster'}.png`;
    a.click();
    showToast(t('ui.ad.downloaded'));
  };

  const handleShare = async () => {
    celebrate('adShared', t('celebrate.adShared'));
    const shareText = assets.whatsapp || `${listing?.title}${listing?.price !== '' ? ` - ₹${listing?.price}` : ''}`;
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
      showToast(t('common.copied'));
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
            <label className="ss-label">{t('ui.ad.whatFor')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setMode('shop')} className={`ss-chip ${mode === 'shop' ? 'ss-chip-saffron' : ''}`}>
                🏪 {t('ui.ad.wholeShop')}
              </button>
              <button type="button" onClick={() => setMode('product')} className={`ss-chip ${mode === 'product' ? 'ss-chip-saffron' : ''}`}>
                📦 {t('ui.ad.oneProduct')}
              </button>
            </div>
            {mode === 'shop' && isLiveUser && !loadingProducts && !myProducts.length && (
              <p style={{ margin: '6px 0 0', fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.ad.shopNoProducts')}</p>
            )}
          </div>
          {mode === 'product' && (
          <div>
            <label className="ss-label" htmlFor="ad-product">{t('promote.pickProduct')}</label>
            <select id="ad-product" className="ss-select" value={selectedListingId} onChange={(e) => setSelectedListingId(e.target.value)}>
              {products.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}{l.price !== '' && l.price != null ? ` (₹${l.price})` : ''}
                </option>
              ))}
              <option value="custom">✍️ {t('ui.ad.writeOwn')}</option>
            </select>
            {isLiveUser && !loadingProducts && !myProducts.length && (
              <p style={{ margin: '6px 0 0', fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.ad.noProducts')}</p>
            )}
          </div>
          )}
          {mode === 'product' && selectedListingId === 'custom' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label className="ss-label" htmlFor="ad-title">{t('ui.ad.productName')}</label>
              <input id="ad-title" className="ss-input" value={customTitle} maxLength={60} placeholder={t('ui.ad.productNameEg')} onChange={(e) => setCustomTitle(e.target.value)} />
              <label className="ss-label" htmlFor="ad-price">{t('ui.ad.price')}</label>
              <input id="ad-price" className="ss-input" inputMode="numeric" value={customPrice} placeholder="450" onChange={(e) => setCustomPrice(e.target.value.replace(/[^0-9]/g, '').slice(0, 7))} />
              <label className="ss-label" htmlFor="ad-photo">{t('ui.ad.photo')}</label>
              <input
                id="ad-photo"
                type="file"
                accept="image/*"
                className="ss-input"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setCustomPhoto(URL.createObjectURL(f));
                }}
              />
            </div>
          )}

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
                  {t(`ui.ad.tpl.${p.id}`)}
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
                  {t('ui.ad.square')}
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio('9:16')}
                  className={`ss-chip ${aspectRatio === '9:16' ? 'ss-chip-indigo' : ''}`}
                >
                  {t('ui.ad.status')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowPrice((v) => !v)}
                className={`ss-chip ${showPrice ? 'ss-chip-saffron' : ''}`}
              >
                {showPrice ? t('ui.ad.priceOn') : t('ui.ad.priceOff')}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--ink-500)' }}>{t('ui.ad.colour')}</span>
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
              placeholder={t('ui.ad.headline')}
              aria-label={t('ui.ad.headline')}
            />

            <div ref={qrWrapRef} style={{ display: 'none' }} aria-hidden="true">
              <QRCodeCanvas value={shopUrl} size={300} bgColor="#FFFFFF" fgColor="#1E1B4B" includeMargin={false} />
            </div>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={t('imgAlt.posterPreview', { title: listing?.title || '' })}
              style={{
                width: '100%',
                maxWidth: aspectRatio === '9:16' ? 340 : 480,
                alignSelf: 'center',
                aspectRatio: aspectRatio === '9:16' ? '9 / 16' : '1 / 1',
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: '#FFF8EC',
              }}
            />

            <div style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <MiddleTruncate text={`${(myShop?.slug || 'sapne-sach')}-poster-${tpl.id}.png`} tailLength={10} />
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
              <SecondaryButton compact onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(myShop?.slug || myShop?.id ? `${SITE_URL}/shop/${myShop.slug || myShop.id}` : SITE_URL)}`, '_blank', 'noopener,noreferrer')}>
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
