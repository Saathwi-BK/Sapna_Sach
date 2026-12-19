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
  const { state, isLiveUser, showToast, refreshLive } = useApp();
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
      showToast(e?.message || 'Could not load your products');
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => { load(); }, [load]);

  if (!isLiveUser) return null;
  if (!shopId) {
    return (
      <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <strong>My products</strong>
        <span>You need a shop first. It takes a minute.</span>
        <PrimaryButton onClick={() => navigate('/onboarding/shop')}>Start my shop</PrimaryButton>
      </div>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    const price = Number(String(form.price).replace(/[^\d.]/g, ''));
    if (!form.title.trim() || form.title.trim().length < 2) return showToast('Please write a product name');
    if (!Number.isFinite(price)) return showToast('Please write a price in rupees');
    setBusy(true);
    try {
      if (form.id) {
        await find.patch(`/listings/${form.id}`, { title: form.title.trim(), price, description: form.description.trim() });
        showToast('Product updated');
      } else {
        await find.post('/listings', { title: form.title.trim(), price, category: form.category, description: form.description.trim() });
        showToast('Product added. Buyers near you can find it now.');
      }
      setForm(null);
      await load();
      refreshLive();
    } catch (err) {
      showToast(err?.message || 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove "${item.title}" from your shop?`)) return;
    try {
      await find.del(`/listings/${item.id}`);
      showToast('Product removed');
      await load();
      refreshLive();
    } catch (err) {
      showToast(err?.message || 'Could not remove it');
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong style={{ fontSize: 'var(--fs-h3, 18px)' }}>My products ({items.length})</strong>
        {!form && (
          <button type="button" className="ss-btn ss-btn-primary" style={{ width: 'auto' }} onClick={() => setForm({ ...EMPTY })}>
            <Plus size={18} aria-hidden="true" /> Add product
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 8, border: '2px solid var(--saffron-500)', borderRadius: 14, padding: 12, background: '#fff8e6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{form.id ? 'Change product' : 'New product'}</strong>
            <button type="button" className="ss-chip" onClick={() => setForm(null)} aria-label="Close"><X size={16} /></button>
          </div>
          <label className="ss-label" htmlFor="pr-title">Product name</label>
          <input id="pr-title" className="ss-input" value={form.title} onChange={set('title')} maxLength={120} placeholder="For example: Cotton blouse stitching" required />
          <label className="ss-label" htmlFor="pr-price">Price (₹)</label>
          <input id="pr-price" className="ss-input" inputMode="decimal" value={form.price} onChange={set('price')} placeholder="For example: 350" required />
          {!form.id && (
            <>
              <label className="ss-label" htmlFor="pr-cat">Type</label>
              <select id="pr-cat" className="ss-input" value={form.category} onChange={set('category')}>
                {CATEGORIES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </>
          )}
          <label className="ss-label" htmlFor="pr-desc">About it (size, colour, time to make…)</label>
          <textarea id="pr-desc" className="ss-input" rows={3} value={form.description} onChange={set('description')} maxLength={1000} />
          <PrimaryButton type="submit" loading={busy}>{form.id ? 'Save changes' : 'Add to my shop'}</PrimaryButton>
        </form>
      )}

      {loading ? (
        <span>Loading…</span>
      ) : items.length === 0 && !form ? (
        <span>No products yet. Tap “Add product” to add your first one.</span>
      ) : (
        items.map((item) => (
          <div key={item.id} className="ss-hang-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <strong>{item.title}</strong>
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>₹{item.price}{item.description ? ` · ${item.description.slice(0, 60)}` : ''}</span>
            </span>
            <span style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="ss-chip" onClick={() => setForm({ id: item.id, title: item.title, price: String(item.price), category: item.category, description: item.description })} aria-label={`Change ${item.title}`}>
                <Pencil size={16} /> Edit
              </button>
              <button type="button" className="ss-chip" onClick={() => remove(item)} aria-label={`Remove ${item.title}`}>
                <Trash2 size={16} />
              </button>
            </span>
          </div>
        ))
      )}
      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
        Product photos: add them from “Snap a photo” in shop setup. Photo upload needs the online storage service, so it does not work in the local test.
      </span>
    </div>
  );
}
