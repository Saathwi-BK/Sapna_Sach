import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { find } from '../../lib/api';
import { PrimaryButton } from '../../components/ui/Buttons';

export const CATEGORIES = [
  ['bakery', 'Bakery & Cakes'],
  ['sweets', 'Sweets'],
  ['pickles', 'Pickles & Snacks'],
  ['tailoring', 'Tailoring'],
  ['handicrafts', 'Handicrafts'],
  ['beauty', 'Beauty & Mehendi'],
  ['catering', 'Catering'],
  ['other', 'Other'],
];
const EMPTY = { title: '', price: '', category: 'other', description: '' };

/**
 * My products: add, change and remove your own items. They are saved in Half A (find_listings),
 * so buyers see them in search and on the map. Returns the list to the parent for the PDF.
 */
export function MyProductsEditor({ onLoaded }) {
  const { state, isLiveUser, showToast, refreshLive, t } = useApp();
  const navigate = useNavigate();
  const shopId = state.user?.shopId;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null = closed; { id?, ...fields }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!shopId) return setLoading(false);
    setLoading(true);
    try {
      const r = await find.get(`/listings?shopId=${encodeURIComponent(shopId)}&limit=50`);
      const list = (r.listings || []).map((l) => ({ id: l.id, title: l.title, price: Number(l.price), category: l.category, description: l.description || '' }));
      setItems(list);
      onLoaded?.(list);
    } catch (e) {
      showToast(e?.message || t('ui.prod.loadError'));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => { load(); }, [load]);

  if (!isLiveUser) return null;
  if (!shopId) {
    return (
      <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <strong>{t('ui.prod.title')}</strong>
        <span>{t('ui.prod.needShop')}</span>
        <PrimaryButton onClick={() => navigate('/onboarding/shop')}>{t('ui.acc.startMyShop')}</PrimaryButton>
      </div>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    const price = Number(String(form.price).replace(/[^\d.]/g, ''));
    if (!form.title.trim() || form.title.trim().length < 2) return showToast(t('ui.prod.needName'));
    if (!Number.isFinite(price)) return showToast(t('ui.prod.needPrice'));
    setBusy(true);
    try {
      if (form.id) {
        await find.patch(`/listings/${form.id}`, { title: form.title.trim(), price, description: form.description.trim() });
        showToast(t('ui.prod.updated'));
      } else {
        await find.post('/listings', { title: form.title.trim(), price, category: form.category, description: form.description.trim() });
        showToast(t('ui.prod.added'));
      }
      setForm(null);
      await load();
      refreshLive();
    } catch (err) {
      showToast(err?.message || t('ui.common.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(t('ui.prod.confirmRemove', { name: item.title }))) return;
    try {
      await find.del(`/listings/${item.id}`);
      showToast(t('ui.prod.removed'));
      await load();
      refreshLive();
    } catch (err) {
      showToast(err?.message || t('ui.prod.removeError'));
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong style={{ fontSize: 'var(--fs-h3, 18px)' }}>{t('ui.prod.title')} ({items.length})</strong>
        {!form && (
          <button type="button" className="ss-btn ss-btn-primary" style={{ width: 'auto' }} onClick={() => setForm({ ...EMPTY })}>
            <Plus size={18} aria-hidden="true" /> {t('ui.prod.add')}
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 8, border: '2px solid var(--saffron-500)', borderRadius: 14, padding: 12, background: '#fff8e6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{form.id ? t('ui.prod.change') : t('ui.prod.new')}</strong>
            <button type="button" className="ss-chip" onClick={() => setForm(null)} aria-label={t('ui.prod.close')}><X size={16} /></button>
          </div>
          <label className="ss-label" htmlFor="pr-title">{t('ui.prod.name')}</label>
          <input id="pr-title" className="ss-input" value={form.title} onChange={set('title')} maxLength={120} placeholder={t('ui.prod.namePh')} required />
          <label className="ss-label" htmlFor="pr-price">{t('ui.prod.price')}</label>
          <input id="pr-price" className="ss-input" inputMode="decimal" value={form.price} onChange={set('price')} placeholder={t('ui.prod.pricePh')} required />
          {!form.id && (
            <>
              <label className="ss-label" htmlFor="pr-cat">{t('ui.prod.type')}</label>
              <select id="pr-cat" className="ss-input" value={form.category} onChange={set('category')}>
                {CATEGORIES.map(([v]) => <option key={v} value={v}>{t(`ui.cat.${v}`)}</option>)}
              </select>
            </>
          )}
          <label className="ss-label" htmlFor="pr-desc">{t('ui.prod.about')}</label>
          <textarea id="pr-desc" className="ss-input" rows={3} value={form.description} onChange={set('description')} maxLength={1000} />
          <PrimaryButton type="submit" loading={busy}>{form.id ? t('ui.prod.saveChanges') : t('ui.prod.addToShop')}</PrimaryButton>
        </form>
      )}

      {loading ? (
        <span>{t('ui.common.loading')}</span>
      ) : items.length === 0 && !form ? (
        <span>{t('ui.prod.empty')}</span>
      ) : (
        items.map((item) => (
          <div key={item.id} className="ss-hang-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <strong>{item.title}</strong>
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>₹{item.price}{item.description ? ` · ${item.description.slice(0, 60)}` : ''}</span>
            </span>
            <span style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="ss-chip" onClick={() => setForm({ id: item.id, title: item.title, price: String(item.price), category: item.category, description: item.description })} aria-label={`${t('ui.common.edit')}: ${item.title}`}>
                <Pencil size={16} /> {t('ui.common.edit')}
              </button>
              <button type="button" className="ss-chip" onClick={() => remove(item)} aria-label={`${t('ui.prod.remove')}: ${item.title}`}>
                <Trash2 size={16} />
              </button>
            </span>
          </div>
        ))
      )}
      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
        {t('ui.prod.photoNote')}
      </span>
    </div>
  );
}
