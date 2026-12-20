import React from 'react';
import { Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { PrimaryButton } from './Buttons';

/** Shown instead of an empty screen when a feature needs your shop and you have not made one yet. */
export function NeedShop({ what }) {
  const { t } = useApp();
  const navigate = useNavigate();
  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 40 }} aria-hidden="true">🏪</span>
      <h2 style={{ fontSize: 'var(--fs-h2)', margin: 0 }}>{t('ui.needShop.title')}</h2>
      <p style={{ margin: 0, color: 'var(--ink-700)' }}>{t('ui.needShop.body', { what: what || '' })}</p>
      <PrimaryButton icon={Store} onClick={() => navigate('/onboarding/shop')}>{t('ui.needShop.button')}</PrimaryButton>
    </div>
  );
}
