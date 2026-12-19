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
  const { state, isLiveUser, saveProfile, setLang, signOut, showToast } = useApp();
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
        <PageHeader title="My profile" backTo="/me" />
        <div className="page-pad">
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>You are not signed in</strong>
            <PrimaryButton onClick={() => navigate('/signin?mode=email&next=/me/profile')}>Sign in</PrimaryButton>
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
      showToast('Profile saved');
    } catch (e) {
      showToast(e?.message || 'Could not save. Please try again.');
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
      <Seo title="My profile | Sapne Sach" canonicalPath="/me/profile" noindex />
      <PageHeader title="My profile" backTo="/me" />
      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>Signed in with</span>
          {u.email && <span>Email: <strong>{u.email}</strong></span>}
          {u.phone && <span>Mobile: <strong>{u.phone}</strong>{u.phoneVerified ? ' ✓' : ''}</span>}
        </div>

        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {field('name', 'Your name', 'For example: Meena')}

          <span className="ss-label" id="p-stage">Who are you?</span>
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
                <Icon size={20} /> <strong>{title}</strong>
              </button>
            ))}
          </div>

          {form.stage !== 'buyer' && (
            <>
              {field('skill', 'What work can you do?', 'For example: Tailoring')}
              {field('charge', 'How much do you charge (rough idea)?', 'For example: ₹300 / item')}
              {field('challenge', 'What problem do you face right now?', 'For example: Finding buyers')}
            </>
          )}
          {field('city', 'Where are you (city or town)?', 'For example: Bengaluru')}

          <label className="ss-label" htmlFor="p-lang">App language</label>
          <select id="p-lang" className="ss-input" value={state.lang} onChange={(e) => setLang(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.nativeName} ({l.englishName})</option>
            ))}
          </select>
        </div>

        <PrimaryButton icon={Save} onClick={save} loading={busy}>Save profile</PrimaryButton>

        <button
          type="button"
          className="ss-btn ss-btn-danger-outline"
          onClick={() => {
            signOut();
            navigate('/welcome');
          }}
        >
          <LogOut size={18} aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  );
}
