import React from 'react';
import { Globe } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES, ensureLocaleLoaded } from '../../lib/i18n';

/** Small "🌐 हिन्दी ▾" picker so the language can be changed from any screen, not only at the start. */
export function LanguageSwitch({ style }) {
  const { state, setLang, t } = useApp();
  const change = (code) => {
    ensureLocaleLoaded(code).then(() => setLang(code));
    setLang(code);
  };
  return (
    <label
      className="ss-chip"
      title={t('settings.language')}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 10px', flexShrink: 0, cursor: 'pointer', ...style }}
    >
      <Globe size={16} aria-hidden="true" color="#1E1B4B" />
      <span style={{ fontWeight: 700, fontSize: 'var(--fs-caption)', whiteSpace: 'nowrap' }}>
        {LANGUAGES.find((l) => l.code === state.lang)?.nativeName || 'English'} ▾
      </span>
      <select
        aria-label={t('settings.language')}
        value={state.lang}
        onChange={(e) => change(e.target.value)}
        style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer', fontSize: 16 }}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
