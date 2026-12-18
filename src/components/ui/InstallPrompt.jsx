import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PrimaryButton } from './Buttons';

/**
 * F8 Installable PWA card: shown on Home after the user's 2nd visit, dismissible.
 */
export function InstallPrompt() {
  const { state, dismissInstallPrompt, showToast, t } = useApp();
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (state.installPromptDismissed || (state.visitCount || 1) < 2) {
    return null;
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      dismissInstallPrompt();
    } else {
      showToast('Tap your browser menu → Add to Home screen!');
      dismissInstallPrompt();
    }
  };

  return (
    <div
      className="ss-card"
      style={{
        background: 'var(--info-bg)',
        borderColor: 'var(--info-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        position: 'relative',
      }}
    >
      <button
        type="button"
        onClick={dismissInstallPrompt}
        aria-label={t('common.close')}
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          minWidth: 36,
          minHeight: 36,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <X size={18} color="#3730A3" />
      </button>
      <div style={{ paddingRight: 28 }}>
        <strong style={{ color: 'var(--indigo-900)', fontFamily: 'var(--font-heading)', fontSize: 'var(--fs-body)' }}>
          📲 {t('pwa.installTitle')}
        </strong>
        <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)', marginTop: 2 }}>{t('pwa.installDesc')}</p>
      </div>
      <PrimaryButton compact icon={Download} onClick={handleInstall}>
        {t('pwa.installBtn')}
      </PrimaryButton>
    </div>
  );
}
