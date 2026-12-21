import { categoryFromSkill } from '../../lib/jobs';
import { englishCity, cityLabel } from '../../lib/cityNames';
import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, ExternalLink, Globe, LocateFixed, MapPin, Megaphone, Plus, RefreshCw, Search, Store, Users } from 'lucide-react';
import { MicButton } from '../../components/voice/VoiceControls';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { build, find } from '../../lib/api';
import { PageHeader, PrimaryButton, SecondaryButton } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';
import { CATEGORIES } from './MyProductsEditor';

const DEFAULT_PLACE = { lat: 12.9716, lng: 77.5946 };

/** Guess a category from what someone wrote as their skill (beginners have no shop yet). */
export { categoryFromSkill };

/**
 * Near me: what is happening around you for your kind of work.
 * - Buyer requests nearby in your category (Half A wanted board; buyer identity stays hidden).
 * - Similar shops nearby (Half A map).
 * - Upcoming festivals for your category (Part 2, dates entered by an admin).
 * Location is used only after the person allows it in the browser.
 */
export function NearMePage() {
  const { state, isLiveUser, t } = useApp();
  const cat = (c) => t(`ui.cat.${c || 'other'}`);
  const centre = () => ({ ...DEFAULT_PLACE, label: t('ui.near.cityCentre') });
  const navigate = useNavigate();
  const u = state.user || {};
  const [category, setCategory] = useState(u.shopCategory || categoryFromSkill(u.skill) || 'bakery');
  const [radiusKm, setRadiusKm] = useState(5);
  const [festAsk, setFestAsk] = useState(null); // asks the internet search box to look up festivals
  const [place, setPlace] = useState(null); // { lat, lng, label }
  const [askingLocation, setAskingLocation] = useState(false);
  const [data, setData] = useState({ needs: null, shops: null, festivals: null, needsNote: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (u.shopCategory) setCategory(u.shopCategory);
  }, [u.shopCategory]);

  const askLocation = () => {
    if (!navigator.geolocation) return setPlace({ ...centre(), label: `${t('ui.near.cityCentre')} (${t('ui.near.noDeviceLocation')})` });
    setAskingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setAskingLocation(false);
        setPlace({ lat: p.coords.latitude, lng: p.coords.longitude, label: t('ui.near.yourLocation'), mine: true });
      },
      () => {
        setAskingLocation(false);
        setPlace({ ...centre(), label: `${t('ui.near.cityCentre')} (${t('ui.near.notAllowed')})` });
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
        <PageHeader title={t('ui.near.title')} backTo="/home" />
        <div className="page-pad">
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>{t('ui.near.signInPrompt')}</strong>
            <PrimaryButton onClick={() => navigate('/signin?mode=email&next=/near-me')}>{t('ui.signin.title')}</PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  const daysTo = (d) => Math.round((new Date(`${d}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);

  return (
    <div>
      <Seo title={`${t('ui.near.title')} | Sapne Sach`} canonicalPath="/near-me" noindex />
      <PageHeader title={t('ui.near.title')} subtitle={t('ui.near.sub')} backTo="/home" />
      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Settings: place, distance, category */}
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!place ? (
            <>
              <strong>{t('ui.near.seeWhat')}</strong>
              <span style={{ fontSize: 'var(--fs-small)', color: 'var(--ink-700)' }}>
                {t('ui.near.locationNote')}
              </span>
              <PrimaryButton icon={LocateFixed} onClick={askLocation} loading={askingLocation}>{t('ui.near.useMyLocation')}</PrimaryButton>
              <button type="button" className="ss-btn ss-btn-secondary" onClick={() => setPlace(centre())}>
                {t('ui.near.useInstead', { place: t('ui.near.cityCentre') })}
              </button>
            </>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <MapPin size={18} aria-hidden="true" /> <strong>{place.label}</strong>
              <button type="button" className="ss-chip" onClick={askLocation}>{t('ui.common.change')}</button>
            </span>
          )}

          <label className="ss-label" htmlFor="nm-cat">{t('ui.near.myWork')}</label>
          <select id="nm-cat" className="ss-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.filter(([v]) => v !== 'other').map(([v]) => <option key={v} value={v}>{cat(v)}</option>)}
          </select>

          <span className="ss-label" id="nm-radius">{t('ui.near.howFar')}</span>
          <div role="radiogroup" aria-labelledby="nm-radius" style={{ display: 'flex', gap: 8 }}>
            {[2, 5, 10].map((km) => (
              <button key={km} type="button" role="radio" aria-checked={radiusKm === km} className={`ss-chip ${radiusKm === km ? 'ss-chip-saffron' : ''}`} onClick={() => setRadiusKm(km)}>
                {km} km
              </button>
            ))}
            {place && (
              <button type="button" className="ss-chip" onClick={load} aria-label={t('ui.common.refresh')}><RefreshCw size={14} /> {t('ui.common.refresh')}</button>
            )}
          </div>
        </div>

        {place && (
          <>
            {/* Buyer requests */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-needs">
              <h2 id="nm-needs" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={22} aria-hidden="true" /> {t('ui.near.buyersLooking', { cat: cat(category) })}
              </h2>
              {loading || data.needs === null ? (
                <span>{t('ui.near.looking')}</span>
              ) : data.needsNote === 'shop' ? (
                <>
                  <span>{t('ui.near.openShopForRequests')}</span>
                  <PrimaryButton icon={Store} onClick={() => navigate('/onboarding/shop')}>{t('ui.acc.startMyShop')}</PrimaryButton>
                </>
              ) : data.needsNote === 'error' ? (
                <span>{t('ui.near.requestsError')}</span>
              ) : data.needs.length === 0 ? (
                <span>{t('ui.near.noRequests', { km: radiusKm })}</span>
              ) : (
                <>
                  {data.needs.map((n) => (
                    <div key={n.id} className="ss-hang-row" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <strong>{n.details || cat(n.category)}</strong>
                      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                        {n.budget ? `Budget ₹${Number(n.budget)} · ` : ''}
                        {n.area ? `${n.area} · ` : ''}
                        {n.neededBy ? t('ui.near.neededBy', { d: String(n.neededBy).slice(0, 10) }) : t('ui.near.posted', { d: String(n.createdAt).slice(0, 10) })}
                      </span>
                    </div>
                  ))}
                  <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                    {t('ui.near.privacy')}
                  </span>
                  <button type="button" className="ss-btn ss-btn-secondary" onClick={() => navigate('/me/catalogue')}>
                    <Plus size={18} aria-hidden="true" /> {t('ui.near.addMatching')}
                  </button>
                </>
              )}
            </section>

            {/* Similar shops */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-shops">
              <h2 id="nm-shops" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Store size={22} aria-hidden="true" /> {t('ui.near.shopsNear', { cat: cat(category) })}
              </h2>
              {loading || data.shops === null ? (
                <span>{t('ui.near.looking')}</span>
              ) : data.shops.length === 0 ? (
                <span>{t('ui.near.noShops', { cat: cat(category), km: radiusKm })}</span>
              ) : (
                <>
                  <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{t('ui.near.shopCount', { n: data.shops.length })}</span>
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
                {t('ui.near.onlySapne')}
              </span>
            </section>

            <OutsidePlaces place={place} radiusKm={radiusKm} category={category} />
            <AskInternet area={englishCity(u.city) || (place.mine ? '' : 'Bengaluru')} category={category} askNow={festAsk} />

            {/* Festivals */}
            <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-fests">
              <h2 id="nm-fests" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={22} aria-hidden="true" /> {t('ui.near.festivals')}
              </h2>
              {loading || data.festivals === null ? (
                <span>{t('ui.near.looking')}</span>
              ) : data.festivals.length === 0 ? (
                <>
                <span>{t('ui.near.noFestivals')}</span>
                <SecondaryButton
                  onClick={() => {
                    const where = cityLabel(u.city || (place.mine ? '' : 'Bengaluru'), t) || t('ui.web.myArea');
                    setFestAsk({ q: t('ui.web.festQ', { where, cat: t(`ui.cat.${category || 'other'}`) }), at: Date.now() });
                    document.getElementById('ask-internet')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  <Globe size={16} aria-hidden="true" /> {t('ui.near.findFestivals')}
                </SecondaryButton>
                </>
              ) : (
                data.festivals.slice(0, 6).map((f) => {
                  const d = daysTo(f.date);
                  return (
                    <div key={f.id} className="ss-hang-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ display: 'flex', flexDirection: 'column' }}>
                        <strong>{f.name}</strong>
                        <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{f.date} · {d === 0 ? t('ui.near.today') : d === 1 ? t('ui.near.tomorrow') : t('ui.near.inDays', { n: d })}</span>
                      </span>
                      <button type="button" className="ss-chip ss-chip-saffron" onClick={() => navigate('/me/ads/festival')}>
                        <Megaphone size={14} /> {t('ui.near.makeOffer')}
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

/** Real places around you from OpenStreetMap: same kind of work, or places that may buy from you. */
function OutsidePlaces({ place, radiusKm, category }) {
  const { t } = useApp();
  const [group, setGroup] = useState('same');
  const [res, setRes] = useState({ loading: false, places: null, error: '', attribution: '' });

  useEffect(() => {
    let live = true;
    setRes((r) => ({ ...r, loading: true, error: '' }));
    build
      .post('/nearby/places', { lat: place.lat, lng: place.lng, radiusKm, category, group })
      .then((d) => live && setRes({ loading: false, places: d.places || [], error: '', attribution: d.attribution }))
      .catch(() => live && setRes({ loading: false, places: [], error: t('ui.osm.error'), attribution: '' }));
    return () => { live = false; };
  }, [place.lat, place.lng, radiusKm, category, group]);

  return (
    <section className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="nm-osm">
      <h2 id="nm-osm" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <MapPin size={22} aria-hidden="true" /> {t('ui.osm.title')}
      </h2>
      <div role="radiogroup" aria-label={t('ui.osm.title')} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" role="radio" aria-checked={group === 'same'} className={`ss-chip ${group === 'same' ? 'ss-chip-saffron' : ''}`} onClick={() => setGroup('same')}>
          {t('ui.osm.same')}
        </button>
        <button type="button" role="radio" aria-checked={group === 'buyers'} className={`ss-chip ${group === 'buyers' ? 'ss-chip-saffron' : ''}`} onClick={() => setGroup('buyers')}>
          {t('ui.osm.buyers')}
        </button>
      </div>
      {group === 'buyers' && (
        <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
          {t('ui.osm.buyersNote')}
        </span>
      )}
      {res.loading || res.places === null ? (
        <span>{t('ui.osm.searching')}</span>
      ) : res.error ? (
        <span>{res.error}</span>
      ) : res.places.length === 0 ? (
        <span>{t('ui.osm.none', { km: radiusKm })}</span>
      ) : (
        res.places.slice(0, 15).map((p) => (
          <div key={p.mapUrl} className="ss-hang-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <strong>{p.name}</strong>
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                {p.kind.replace(/_/g, ' ')} · {(p.distanceM / 1000).toFixed(1)} km{p.address ? ` · ${p.address}` : ''}
              </span>
            </span>
            <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              {p.website && (
                <a className="ss-chip" href={p.website} target="_blank" rel="noopener noreferrer nofollow">{t('ui.osm.website')}</a>
              )}
              <a className="ss-chip" href={p.mapUrl} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on the map`}>
                <ExternalLink size={14} /> {t('ui.osm.map')}
              </a>
            </span>
          </div>
        ))
      )}
      {res.attribution && <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.osm.mapData')} {res.attribution}</span>}
    </section>
  );
}

/** Ask the internet (Gemini + Google Search). Type or speak; answers show their sources. */
function AskInternet({ area, category, askNow }) {
  const { showToast, t } = useApp();
  const label = t(`ui.cat.${category || 'other'}`);
  const where = cityLabel(area, t) || t('ui.web.myArea');
  const suggestions = [
    t('ui.web.s1', { where }),
    t('ui.web.s2', { where, cat: label }),
    t('ui.web.s3', { where, cat: label }),
  ];
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [summarising, setSummarising] = useState(false);

  const ask = async (q = question) => {
    const text = q.trim();
    if (text.length < 3) return showToast(t('ui.web.needQuestion'));
    setBusy(true);
    setResult(null);
    try {
      const found = await build.post('/nearby/search', { question: text, area }, { timeoutMs: 45000 });
      setResult(found);
      // Free path: the list is shown now; the short AI summary of those articles follows.
      if (found?.canSummarise) {
        setSummarising(true);
        build.post('/nearby/summary', {
          question: text, area,
          titles: found.results.filter((x) => x.kind !== 'news').slice(0, 5).map((x) => x.title),
          news: found.results.filter((x) => x.kind === 'news').slice(0, 8).map((x) => ({ title: x.title, source: x.source || '', date: x.date || '' })),
        }, { timeoutMs: 60000 })
          .then((s) => s?.answer && setResult((cur) => (cur === found ? { ...found, answer: s.answer } : cur)))
          .catch(() => {})
          .finally(() => setSummarising(false));
      }
    } catch (e) {
      if (e?.code === 'search_no_results') setResult({ error: t('ui.web.noResults'), detail: t('ui.web.noResultsHint', { where }) });
      else if (e?.code === 'search_unavailable') setResult({ error: t('ui.web.error'), detail: t('ui.web.busyHint') });
      else setResult({ error: t('ui.web.error'), detail: e?.message || '' });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (askNow?.q) { setQuestion(askNow.q); ask(askNow.q); }
  }, [askNow?.at]);

  const free = !!result && /wikipedia|news/.test(result.provider || '');
  return (
    <section id="ask-internet" className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, scrollMarginTop: 90 }} aria-labelledby="nm-web">
      <h2 id="nm-web" style={{ fontSize: 'var(--fs-h2)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Globe size={22} aria-hidden="true" /> {t('ui.web.title')}
      </h2>
      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
        {t('ui.web.note')}
      </span>
      <MicButton value={question} onChange={setQuestion} suggestions={suggestions} />
      <PrimaryButton icon={Search} onClick={() => ask()} loading={busy}>{t('ui.web.search')}</PrimaryButton>
      {result?.error && (
        <span role="alert">
          {result.error}
          {result.detail && <small style={{ display: 'block', color: 'var(--ink-500)' }}>{result.detail}</small>}
        </span>
      )}
      {result && !result.error && (
        <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--indigo-50, #eef2ff)', borderRadius: 12, padding: 12 }}>
          <span className="ss-chip" style={{ alignSelf: 'flex-start' }}><Globe size={14} /> {free ? (result.answer ? t('ui.web.labelFreeAi') : /news/.test(result.provider) ? t('ui.web.labelNews') : t('ui.web.labelWiki')) : t('ui.web.label')}</span>
          {free ? (
            <>
              {summarising && !result.answer && <span style={{ color: 'var(--ink-500)' }}>{t('ui.web.summarising')}</span>}
              {result.answer && <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{result.answer}</div>}
              {result.googleError && (
                <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>
                  {/ limit | 429|used up|allowance/i.test(result.googleError) ? t('ui.web.noFreeGoogle') : `${t('ui.web.googleFailed')} ${result.googleError}`}
                </span>
              )}
              {result.answer && result.results?.length > 0 && <strong style={{ fontSize: 'var(--fs-caption)' }}>{t('ui.web.articles')}</strong>}
              {result.results?.length ? result.results.map((r) => (
                <div key={r.url} style={{ background: 'var(--white)', borderRadius: 10, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <strong>{r.title}</strong>
                  {r.snippet && <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{r.kind === 'news' ? `📰 ${r.snippet}` : `${r.snippet}…`}</span>}
                  <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="ss-chip" style={{ alignSelf: 'flex-start' }}>
                    <ExternalLink size={14} /> {t('ui.web.read')}
                  </a>
                </div>
              )) : <span>{t('ui.web.nothing')}</span>}
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.web.wikiNote')}</span>
            </>
          ) : (
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{result.answer || t('ui.web.nothing')}</div>
          )}
          {!free && result.sources?.length > 0 && (
            <>
              <strong style={{ fontSize: 'var(--fs-caption)' }}>{t('ui.web.sources')}</strong>
              {result.sources.map((src) => (
                <a key={src.url} href={src.url} target="_blank" rel="noopener noreferrer nofollow" style={{ fontSize: 'var(--fs-caption)', color: 'var(--indigo-700)', wordBreak: 'break-word' }}>
                  {src.title || src.url}
                </a>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}
