import React, { useEffect, useState } from 'react';
import { LogOut, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { LANGUAGES } from '../../lib/i18n';
import { PageHeader, PrimaryButton } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';
import { STAGES } from '../onboarding/WhoAreYouPage';

/** My profile: name, who I am, skill, price, city, language. Sign out at the bottom. */
export function AccountProfilePage() {
  const { state, isLiveUser, saveProfile, setLang, signOut, showToast, t } = useApp();
  const navigate = useNavigate();
  const u = state.user || {};
  const [form, setForm] = useState({ name: '', stage: '', skill: '', charge: '', challenge: '', city: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({
      name: u.name && !u.name.includes('@') ? u.name : '',
      stage: u.stage || (u.roleMode === 'buyer' ? 'buyer' : u.hasShop ? 'selling' : 'beginner'),
      skill: u.skill || '',
      charge: u.charge || '',
      challenge: u.challenge || '',
      city: u.city || '',
    });
  }, [u.name, u.stage, u.skill, u.charge, u.challenge, u.city, u.roleMode, u.hasShop]);

  if (!isLiveUser) {
    return (
      <div>
        <PageHeader title={t('ui.acc.myProfile')} backTo="/me" />
        <div className="page-pad">
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>{t('ui.acc.notSignedIn')}</strong>
            <PrimaryButton onClick={() => navigate('/signin?mode=email&next=/me/profile')}>{t('ui.signin.title')}</PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    try {
      await saveProfile(form);
      showToast(t('ui.prof.saved'));
    } catch (e) {
      showToast(e?.message || t('ui.common.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, placeholder) => (
    <>
      <label className="ss-label" htmlFor={`p-${key}`}>{label}</label>
      <input id={`p-${key}`} className="ss-input" value={form[key]} onChange={set(key)} placeholder={placeholder} maxLength={key === 'challenge' ? 160 : 80} />
    </>
  );

  return (
    <div>
      <Seo title={`${t('ui.acc.myProfile')} | Sapne Sach`} canonicalPath="/me/profile" noindex />
      <PageHeader title={t('ui.acc.myProfile')} backTo="/me" />
      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>{t('ui.prof.signedInWith')}</span>
          {u.email && <span>{t('ui.prof.email')}: <strong>{u.email}</strong></span>}
          {u.phone && <span>{t('ui.prof.mobile')}: <strong>{u.phone}</strong>{u.phoneVerified ? ' ✓' : ''}</span>}
        </div>

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {field('name', t('ui.signin.yourName'), t('ui.who.namePh'))}

          <span className="ss-label" id="p-stage">{t('ui.who.title')}</span>
          <div role="radiogroup" aria-labelledby="p-stage" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {STAGES.map(({ key, icon: Icon, title }) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={form.stage === key}
                onClick={() => setForm((f) => ({ ...f, stage: key }))}
                className={`ss-hang-row ${form.stage === key ? 'is-selected' : ''}`}
                style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, border: form.stage === key ? '2px solid var(--saffron-500)' : '1px solid var(--line)', borderRadius: 12, padding: '8px 12px', background: form.stage === key ? '#fff8e6' : 'var(--white)', textAlign: 'left' }}
              >
                <Icon size={20} /> <strong>{t(title)}</strong>
              </button>
            ))}
          </div>

          {form.stage !== 'buyer' && (
            <>
              {field('skill', t('profile.q1'), t('ui.prof.skillPh'))}
              {field('charge', t('profile.q2'), t('ui.prof.chargePh'))}
              {field('challenge', t('profile.q3'), t('ui.prof.challengePh'))}
            </>
          )}
          {field('city', t('profile.q4'), t('ui.prof.cityPh'))}

          <label className="ss-label" htmlFor="p-lang">{t('ui.prof.appLanguage')}</label>
          <select id="p-lang" className="ss-input" value={state.lang} onChange={(e) => setLang(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.nativeName} ({l.englishName})</option>
            ))}
          </select>
        </div>

        <PrimaryButton icon={Save} onClick={save} loading={busy}>{t('ui.prof.save')}</PrimaryButton>

        <button
          type="button"
          className="ss-btn ss-btn-danger-outline"
          onClick={() => {
            signOut();
            navigate('/welcome');
          }}
        >
          <LogOut size={18} aria-hidden="true" /> {t('ui.acc.signOut')}
        </button>
      </div>
    </div>
  );
}
