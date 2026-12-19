import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, LocateFixed, MapPin, Megaphone, Plus, RefreshCw, Store, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { build, find } from '../../lib/api';
import { categoryLabel } from '../../lib/liveSync';
import { PageHeader, PrimaryButton } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';
import { CATEGORIES } from './MyProductsEditor';

const DEFAULT_PLACE = { lat: 12.9716, lng: 77.5946, label: 'Bengaluru city centre' };

/** Guess a category from what someone wrote as their skill (beginners have no shop yet). */
export function categoryFromSkill(skill = '') {
  const s = skill.toLowerCase();
  if (/cake|bak|bread|cookie/.test(s)) return 'bakery';
  if (/sweet|laddu|mithai/.test(s)) return 'sweets';
  if (/pickle|achar|snack|papad/.test(s)) return 'pickles';
  if (/tailor|stitch|blouse|sew|embroider/.test(s)) return 'tailoring';
  if (/craft|weav|saree|pottery|carpent|jewel/.test(s)) return 'handicrafts';
  if (/mehendi|mehndi|beauty|makeup|salon|hair/.test(s)) return 'beauty';
  if (/cater|tiffin|food|cook|meal/.test(s)) return 'catering';
  return '';
}

/**
 * Near me: what is happening around you for your kind of work.
 * - Buyer requests nearby in your category (Half A wanted board; buyer identity stays hidden).
 * - Similar shops nearby (Half A map).
 * - Upcoming festivals for your category (Part 2, dates entered by an admin).
 * Location is used only after the person allows it in the browser.
 */
export function NearMePage() {
  const { state, isLiveUser } = useApp();
  const navigate = useNavigate();
  const u = state.user || {};
  const [category, setCategory] = useState(u.shopCategory || categoryFromSkill(u.skill) || 'bakery');
  const [radiusKm, setRadiusKm] = useState(5);
  const [place, setPlace] = useState(null); // { lat, lng, label }
  const [askingLocation, setAskingLocation] = useState(false);
  const [data, setData] = useState({ needs: null, shops: null, festivals: null, needsNote: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (u.shopCategory) setCategory(u.shopCategory);
  }, [u.shopCategory]);

  const askLocation = () => {
    if (!navigator.geolocation) return setPlace({ ...DEFAULT_PLACE, label: `${DEFAULT_PLACE.label} (this device has no location)` });
    setAskingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setAskingLocation(false);
        setPlace({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'Your location (approximate)' });
      },
      () => {
        setAskingLocation(false);
        setPlace({ ...DEFAULT_PLACE, label: `${DEFAULT_PLACE.label} (location not allowed)` });
      },
      { maximumAge: 600000, timeout: 8000 }
    );
  };

  const load = useCallback(async () => {
    if (!place || !isLiveUser) return;
    setLoading(true);
    const near = `lat=${place.lat}&lng=${place.lng}&radiusKm=${radiusKm}`;
    const settle = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));
    const [needs, shops, fests] = await Promise.all([
      settle(find.get(`/needs?scope=nearby&${near}&category=${category}&limit=20`)),
      settle(find.get(`/map/sellers?${near}&category=${category}&limit=30`)),
      settle(build.get('/festivals')),
    ]);
    const myShopId = u.shopId;
    setData({
      needs: needs.ok ? needs.v.needs || [] : [],
      needsNote: needs.ok ? '' : needs.e?.status === 403 || needs.e?.code === 'forbidden' || /seller|shop/i.test(needs.e?.message || '') ? 'shop' : 'error',
      // Half A ranks by category but also returns others; keep only this category, nearest first.
      shops: shops.ok
        ? (shops.v.sellers || [])
            .filter((s) => s.shopId !== myShopId && s.category === category)
            .sort((a, b) => (a.approxDistanceM ?? 1e9) - (b.approxDistanceM ?? 1e9))
        : [],
      festivals: fests.ok
        ? (fests.v || []).filter((f) => !f.categories?.length || f.categories.includes(category))
        : [],
    });
    setLoading(false);
  }, [place, radiusKm, category, isLiveUser, u.shopId]);

  useEffect(() => { load(); }, [load]);

  if (!isLiveUser) {
    return (
      <div>
        <PageHeader title="Near me" backTo="/home" />
        <div className="page-pad">
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Sign in to see what is happening near you</strong>
            <PrimaryButton onClick={() => navigate('/signin?mode=email&next=/near-me')}>Sign in</PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  const daysTo = (d) => Math.round((new Date(`${d}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);

  return (
    <div>
      <Seo title="Near me | Sapne Sach" canonicalPath="/near-me" noindex />
      <PageHeader title="Near me" subtitle="Buyers, shops and festivals around you" backTo="/home" />
      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Settings: place, distance, category */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!place ? (
            <>
              <strong>See what is near you</strong>
              <span style={{ fontSize: 'var(--fs-small)', color: 'var(--ink-700)' }}>
                We ask your browser for your location. It is used only to search nearby and is not shown to anyone.
              </span>
              <PrimaryButton icon={LocateFixed} onClick={askLocation} loading={askingLocation}>Use my location</PrimaryButton>
              <button type="button" className="ss-btn ss-btn-secondary" onClick={() => setPlace(DEFAULT_PLACE)}>
                Use {DEFAULT_PLACE.label} instead
              </button>
            </>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <MapPin size={18} aria-hidden="true" /> <strong>{place.label}</strong>
              <button type="button" className="ss-chip" onClick={askLocation}>Change</button>
            </span>
          )}

          <label className="ss-label" htmlFor="nm-cat">My kind of work</label>
          <select id="nm-cat" className="ss-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.filter(([v]) => v !== 'other').map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>

          <span className="ss-label" id="nm-radius">How far</span>
          <div role="radiogroup" aria-labelledby="nm-radius" style={{ display: 'flex', gap: 8 }}>
            {[2, 5, 10].map((km) => (
              <button key={km} type="button" role="radio" aria-checked={radiusKm === km} className={`ss-chip ${radiusKm === km ? 'ss-chip-saffron' : ''}`} onClick={() => setRadiusKm(km)}>
                {km} km
              </button>
            ))}
            {place && (
              <button type="button" className="ss-chip" onClick={load} aria-label="Refresh"><RefreshCw size={14} /> Refresh</button>
            )}
          </div>
        </div>

        {place && (
          <>
            {/* Buyer requests */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-needs">
              <h2 id="nm-needs" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={22} aria-hidden="true" /> Buyers looking for {categoryLabel(category)}
              </h2>
              {loading || data.needs === null ? (
                <span>Looking…</span>
              ) : data.needsNote === 'shop' ? (
                <>
                  <span>Open your shop to see buyer requests near you.</span>
                  <PrimaryButton icon={Store} onClick={() => navigate('/onboarding/shop')}>Start my shop</PrimaryButton>
                </>
              ) : data.needsNote === 'error' ? (
                <span>Could not load buyer requests right now. Tap Refresh.</span>
              ) : data.needs.length === 0 ? (
                <span>No open requests within {radiusKm} km right now. Try a bigger distance.</span>
              ) : (
                <>
                  {data.needs.map((n) => (
                    <div key={n.id} className="ss-hang-row" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <strong>{n.details || categoryLabel(n.category)}</strong>
                      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                        {n.budget ? `Budget ₹${Number(n.budget)} · ` : ''}
                        {n.area ? `${n.area} · ` : ''}
                        {n.neededBy ? `Needed by ${String(n.neededBy).slice(0, 10)}` : `Posted ${String(n.createdAt).slice(0, 10)}`}
                      </span>
                    </div>
                  ))}
                  <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                    Buyers' names stay private. They see sellers whose products match, so make sure your matching items are in your catalogue.
                  </span>
                  <button type="button" className="ss-btn ss-btn-secondary" onClick={() => navigate('/me/catalogue')}>
                    <Plus size={18} aria-hidden="true" /> Add a matching product
                  </button>
                </>
              )}
            </section>

            {/* Similar shops */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-shops">
              <h2 id="nm-shops" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Store size={22} aria-hidden="true" /> {categoryLabel(category)} shops near you
              </h2>
              {loading || data.shops === null ? (
                <span>Looking…</span>
              ) : data.shops.length === 0 ? (
                <span>No {categoryLabel(category).toLowerCase()} shops on Sapne Sach within {radiusKm} km. You could be the first!</span>
              ) : (
                <>
                  <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{data.shops.length} shop(s). Look at their prices to price yours fairly.</span>
                  {data.shops.slice(0, 10).map((s) => (
                    <button key={s.shopId} type="button" className="ss-hang-row" onClick={() => navigate(`/shop/${s.shopId}`)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }}>
                      <strong>{s.name}</strong>
                      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                        {s.approxDistanceM != null ? `${(s.approxDistanceM / 1000).toFixed(1)} km` : ''}{s.isNew ? ' · New' : ''}
                      </span>
                    </button>
                  ))}
                </>
              )}
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                Only shops on Sapne Sach are shown. Shops from Google Maps need a Google Places key (not set up yet).
              </span>
            </section>

            {/* Festivals */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-fests">
              <h2 id="nm-fests" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={22} aria-hidden="true" /> Festivals coming up
              </h2>
              {loading || data.festivals === null ? (
                <span>Looking…</span>
              ) : data.festivals.length === 0 ? (
                <span>No festival dates added yet. An admin adds them in the app, so they are always correct.</span>
              ) : (
                data.festivals.slice(0, 6).map((f) => {
                  const d = daysTo(f.date);
                  return (
                    <div key={f.id} className="ss-hang-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ display: 'flex', flexDirection: 'column' }}>
                        <strong>{f.name}</strong>
                        <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{f.date} · {d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}</span>
                      </span>
                      <button type="button" className="ss-chip ss-chip-saffron" onClick={() => navigate('/me/ads/festival')}>
                        <Megaphone size={14} /> Make an offer
                      </button>
                    </div>
                  );
                })
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
