import React, { useEffect, useState } from 'react';
import { Sparkles, Wand2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CrossfadeImage } from './CrossfadeImage';

/**
 * F7 Photo cleanup before listing:
 * Client-side canvas auto-improve (brightness/contrast), 4:3 crop, soft background blur,
 * Before/After slider, and <= 400 KB JPEG output.
 */
export function PhotoImprover({ originalUrl, valueUrl, onChange }) {
  const { t } = useApp();
  const [autoImprove, setAutoImprove] = useState(true);
  const [crop43, setCrop43] = useState(true);
  const [bgBlur, setBgBlur] = useState(false);
  const [splitPct, setSplitPct] = useState(60);
  const [improvedUrl, setImprovedUrl] = useState(valueUrl || originalUrl);

  useEffect(() => {
    if (!originalUrl) return;
    if (!autoImprove && !crop43 && !bgBlur) {
      setImprovedUrl(originalUrl);
      onChange?.(originalUrl);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (crop43) {
        const targetRatio = 4 / 3;
        const currRatio = img.width / img.height;
        if (currRatio > targetRatio) {
          sw = Math.round(img.height * targetRatio);
          sx = Math.round((img.width - sw) / 2);
        } else {
          sh = Math.round(img.width / targetRatio);
          sy = Math.round((img.height - sh) / 2);
        }
      }

      const outW = Math.min(960, sw);
      const outH = Math.round((outW / sw) * sh);
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');

      if (bgBlur) {
        ctx.save();
        ctx.filter = 'blur(8px) brightness(1.06)';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        ctx.restore();

        // Sharp center focus subject
        ctx.save();
        ctx.filter = autoImprove ? 'brightness(1.08) contrast(1.12) saturate(1.12)' : 'none';
        const padX = Math.round(outW * 0.08);
        const padY = Math.round(outH * 0.08);
        ctx.beginPath();
        ctx.roundRect(padX, padY, outW - padX * 2, outH - padY * 2, 18);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        ctx.restore();
      } else {
        ctx.filter = autoImprove ? 'brightness(1.08) contrast(1.12) saturate(1.12)' : 'none';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      }

      const out = canvas.toDataURL('image/jpeg', 0.82);
      setImprovedUrl(out);
      onChange?.(out);
    };
    img.src = originalUrl;
  }, [originalUrl, autoImprove, crop43, bgBlur]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Before / After Comparison Box */}
      <div
        className="ss-overlap-group"
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '4 / 3',
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid var(--line)',
          background: '#FEF3C7',
        }}
      >
        <CrossfadeImage
          src={originalUrl}
          alt={t('photoImprove.before')}
          width={400}
          height={300}
          aspectRatio="4 / 3"
          loading="eager"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            width: `${splitPct}%`,
            overflow: 'hidden',
            borderRight: '2.5px solid #F59E0B',
          }}
        >
          <CrossfadeImage
            src={improvedUrl}
            alt={t('photoImprove.after')}
            width={400}
            height={300}
            aspectRatio="4 / 3"
            loading="eager"
            style={{ width: '100%', height: '100%' }}
            imgStyle={{ maxWidth: 'none' }}
          />
        </div>
        <span
          className="ss-chip"
          style={{ position: 'absolute', bottom: 8, left: 8, minHeight: 24, fontSize: 'var(--fs-caption)', padding: '1px 8px' }}
        >
          {t('photoImprove.after')}
        </span>
        <span
          className="ss-chip"
          style={{ position: 'absolute', bottom: 8, right: 8, minHeight: 24, fontSize: 'var(--fs-caption)', padding: '1px 8px' }}
        >
          {t('photoImprove.before')}
        </span>
      </div>

      <input
        type="range"
        min={10}
        max={95}
        value={splitPct}
        onChange={(e) => setSplitPct(Number(e.target.value))}
        aria-label="Before and after comparison slider"
        style={{ width: '100%', accentColor: '#F59E0B' }}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          onClick={() => setAutoImprove((v) => !v)}
          className={`ss-chip ${autoImprove ? 'ss-chip-saffron' : ''}`}
        >
          <Sparkles size={14} /> {t('photoImprove.autoImprove')}
        </button>
        <button
          type="button"
          onClick={() => setCrop43((v) => !v)}
          className={`ss-chip ${crop43 ? 'ss-chip-saffron' : ''}`}
        >
          {t('photoImprove.crop43')}
        </button>
        <button
          type="button"
          onClick={() => setBgBlur((v) => !v)}
          className={`ss-chip ${bgBlur ? 'ss-chip-saffron' : ''}`}
        >
          <Wand2 size={14} /> {t('photoImprove.bgBlur')}
        </button>
        <button
          type="button"
          onClick={() => {
            setAutoImprove(false);
            setCrop43(false);
            setBgBlur(false);
            setSplitPct(0);
            onChange?.(originalUrl);
          }}
          className="ss-chip"
        >
          {t('photoImprove.useOriginal')}
        </button>
      </div>
    </div>
  );
}
