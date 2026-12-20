import React, { useState } from 'react';
import {
  CalendarHeart,
  Check,
  Package,
  Search,
  Sparkles,
  Truck,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { extractBuyerNeed } from '../../lib/aiEngine';
import { currentPosition, deal, find } from '../../lib/api';
import { mapSeller } from '../../lib/liveSync';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { Seo } from '../../components/seo/Seo';
import {
  AIBox,
  EmptyState,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { MicButton } from '../../components/voice/VoiceControls';
import { OfferSheet, SellerMatchCard } from '../../components/cards/Cards';
import { AIProgress } from '../../components/ui/AIProgress';
import { WalkthroughSheet } from '../../components/voice/WalkthroughSheet';

export function TalkToFindPage() {
  const { state, t, isLiveUser, showToast } = useApp();
  const navigate = useNavigate();
  const [finding, setFinding] = useState(false);
  const [question, setQuestion] = useState('');

  // Live: Half A's matching agent (features 17, 18, 68) finds up to 5 real nearby sellers.
  const handleFind = async () => {
    if (!isLiveUser) return navigate('/match/results', { state: { extracted } });
    setFinding(true);
    setQuestion('');
    try {
      const pos = await currentPosition();
      const words = Object.values(extracted || {}).filter(Boolean).join(', ');
      const out = await find.post('/talk-to-find', { text: `${query}. ${words}`.slice(0, 1000), lat: pos.lat, lng: pos.lng });
      if (!out.matches?.length && out.clarifyingQuestion) {
        setQuestion(out.clarifyingQuestion);
        return;
      }
      navigate('/match/results', { state: { extracted, liveMatches: out.matches || [], needId: out.need?.id } });
    } catch (e) {
      showToast(e?.message || 'Could not search right now.', 'error');
    } finally {
      setFinding(false);
    }
  };

  const [query, setQuery] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [aiStatus, setAiStatus] = useState('loading');
  const [extracted, setExtracted] = useState(null);

  const handleAnalyze = async (textToUse) => {
    setExtracting(true);
    setAiStatus('loading');
    try {
      const text = (textToUse || query).trim();
      // Only what the person actually said; anything not said stays empty (never invented).
      let chips;
      if (isLiveUser) {
        const n = await find.post('/needs/read', { text });
        chips = {
          what: n.category && n.category !== 'other' ? t(`ui.cat.${n.category}`) : '',
          qty: n.quantity ? String(n.quantity) : '',
          when: n.neededBy || '',
          budget: n.budget ? `₹${n.budget}` : '',
          area: n.area || state.user?.city || '',
        };
      } else {
        const d = await extractBuyerNeed(text, state.user?.city || '', state.lang);
        chips = { what: d.item, qty: d.qty, when: d.date, budget: d.budget, area: d.city };
      }
      setAiStatus('success');
      setExtracted(chips);
    } catch {
      setAiStatus('error');
      showToast(t('ui.need.readError'), 'error');
    } finally {
      setExtracting(false);
    }
  };
  const wantsToStart = /how to start|kaise shuru|कैसे शुरू|start (a|my) (business|work)|सामान|material|supplies|raw/i.test(query);

  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.match'), to: '/match' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.matchTitle')}
        description={t('seo.matchDesc')}
        canonicalPath="/match"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <WalkthroughSheet screenKey="match" />
      <PageHeader title={t('match.title')} />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('match.prompt')}</h2>
            <InlineSpeak text={t('match.prompt')} />
          </div>

          <MicButton
            value={query}
            onChange={setQuery}
            suggestions={[
              'Eggless cake, 20 people',
              '20 लोगों के लिए केक',
              'Mango pickle 5 jars',
              'Handloom cotton saree',
            ]}
            onSubmit={(val) => handleAnalyze(val)}
            submitLabel={t('ui.need.understand')}
          />
          {wantsToStart && (
            <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', background: '#fff8e6' }}>
              <span>{t('ui.need.startHint')}</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <SecondaryButton compact onClick={() => navigate('/start')}>{t('ui.need.goStart')}</SecondaryButton>
                <SecondaryButton compact icon={Package} onClick={() => navigate('/match/supplier')}>{t('ui.need.supplierHint')}</SecondaryButton>
              </div>
            </div>
          )}

          {!extracted && query.trim() && (
            <PrimaryButton icon={Search} loading={extracting} onClick={() => handleAnalyze(query)}>
              {t('match.findBtn')}
            </PrimaryButton>
          )}
        </div>

        {extracting && (
          <AIProgress
            steps={[
              t('ui.need.step1'),
            ]}
            status={aiStatus}
            onRetry={() => handleAnalyze(query)}
          />
        )}

        {extracted && !extracting && (
          <AIBox
            title={t('match.understanding')}
            speakText={Object.values(extracted).filter(Boolean).join(', ')}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {Object.entries(extracted).map(([k, v]) => (
                <label
                  key={k}
                  className="ss-chip ss-chip-saffron"
                  style={{ display: 'inline-flex', gap: 6, cursor: 'text' }}
                >
                  <span style={{ opacity: 0.7, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{t(`ui.need.${k}`)}:</span>
                  <input
                    value={v}
                    placeholder={t('ui.need.notSaid')}
                    onChange={(e) => setExtracted({ ...extracted, [k]: e.target.value })}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      fontWeight: 700,
                      color: 'var(--indigo-900)',
                      width: Math.max(90, String(v).length * 9),
                      fontSize: 'var(--fs-caption)',
                      padding: 0,
                    }}
                  />
                </label>
              ))}
            </div>
            {Object.values(extracted).some((v) => !v) && (
              <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)', marginBottom: 8 }}>{t('ui.need.fillHint')}</p>
            )}
            <PrimaryButton icon={Sparkles} loading={finding} onClick={handleFind}>
              {t('match.findBtn')}
            </PrimaryButton>
            {question && (
              <p role="status" className="ss-card" style={{ fontWeight: 600 }}>
                {question}
              </p>
            )}
          </AIBox>
        )}

        <div className="ss-2col-stack">
          <SecondaryButton compact icon={CalendarHeart} onClick={() => navigate('/match/event-bundle')}>
            {t('match.bundleBtn')}
          </SecondaryButton>
          <SecondaryButton compact icon={Package} onClick={() => navigate('/match/supplier')}>
            {t('match.supplierBtn')}
          </SecondaryButton>
        </div>

        <div className="ss-card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
          <Link to="/market" style={{ fontWeight: 700 }}>{t('market.title')}</Link>
        </div>
      </div>
    </div>
  );
}

export function MatchResultsPage() {
  const { state, ensureThreadForSeller, createOffer, showToast, t, isLiveUser } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [offerSeller, setOfferSeller] = useState(null);
  const liveMatches = location.state?.liveMatches;
  const needId = location.state?.needId;

  // Max 3 sellers + 1 New & Nearby (PRD Section 7.13)
  const newNearby = state.sellers.find((s) => s.isNew) || state.sellers[0];
  const regularTop = state.sellers.filter((s) => s.id !== newNearby?.id).slice(0, 2);
  const results = liveMatches
    ? liveMatches.map((m) => ({
        ...mapSeller(m),
        priceRange: m.priceFrom ? `from ₹${m.priceFrom}` : '',
        whyReasons: m.why || [],
      }))
    : [newNearby, ...regularTop].filter(Boolean).slice(0, 3);

  const handleChat = async (seller) => {
    if (isLiveUser) {
      // Half B opens a chat about a request (or an offer). The search just saved this request.
      if (!needId || !seller.userId) return showToast('Send an offer first; the chat opens with it.');
      try {
        const chat = await deal.post('/chats', { participantUserId: seller.userId, needId });
        navigate(`/chat/${chat.id}`);
      } catch (e) {
        showToast(e.message, 'error');
      }
      return;
    }
    const threadId = ensureThreadForSeller(seller);
    navigate(`/chat/${threadId}`);
  };

  return (
    <div>
      <Seo title={`${t('match.resultsTitle')} | Sapne Sach`} canonicalPath="/match/results" noindex />
      <PageHeader title={t('match.resultsTitle')} backTo="/match" />
      <div className="page-pad">
        {liveMatches && results.length === 0 && (
          <EmptyState message="No sellers nearby match this yet. Your request is saved on the Wanted board, and sellers will be told." actionLabel="See the Wanted board" onAction={() => navigate('/market?tab=wanted')} />
        )}
        {results.map((seller, idx) => (
          <SellerMatchCard
            key={seller.id}
            seller={seller}
            isNewAndNearby={idx === 0 && seller.isNew}
            onViewShop={() => navigate(`/shop/${seller.slug || seller.id}`)}
            onChat={() => handleChat(seller)}
            onOffer={() => setOfferSeller(seller)}
          />
        ))}
      </div>

      <OfferSheet
        open={Boolean(offerSeller)}
        onClose={() => setOfferSeller(null)}
        target={
          offerSeller
            ? {
                title: `${offerSeller.shopName} — Custom order`,
                listedPrice: 950,
              }
            : null
        }
        onSubmit={({ price, note }) => {
          createOffer({
            listingId: 'list-1',
            listingTitle: `${offerSeller.shopName} order`,
            listedPrice: 950,
            fromId: state.user?.id || 'buyer-ramesh',
            fromName: state.user?.name || 'Ramesh Verma',
            toId: offerSeller.id,
            toUserId: offerSeller.userId,
            toName: offerSeller.shopName,
            needId,
            price,
            note,
          });
          showToast(`Offer of ₹${price} sent to ${offerSeller.shopName}!`);
          navigate('/market?tab=offers');
        }}
      />
    </div>
  );
}

export function EventBundlePage() {
  const { t, isLiveUser, showToast } = useApp();
  const navigate = useNavigate();
  const [eventInput, setEventInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [bundle, setBundle] = useState(null);

  // Real plan from Half A: splits the event into parts and finds real sellers nearby for each part.
  const plan = async () => {
    if (eventInput.trim().length < 5) return showToast(t('ui.ev.tellUs'));
    setBusy(true);
    try {
      const pos = await currentPosition();
      const out = await find.post('/event-bundles', { text: eventInput.trim(), lat: pos.lat, lng: pos.lng });
      setBundle(out.bundle);
    } catch (e) {
      showToast(e?.message || t('ui.ev.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Seo title={`${t('bundle.title')} | Sapne Sach`} canonicalPath="/match/event-bundle" noindex />
      <PageHeader title={t('bundle.title')} subtitle={t('bundle.subtitle')} backTo="/match" />
      <div className="page-pad">
        {!isLiveUser ? (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>{t('ui.ev.signIn')}</span>
            <PrimaryButton onClick={() => navigate('/signin?mode=email&next=/match/event-bundle')}>{t('ui.signin.title')}</PrimaryButton>
          </div>
        ) : (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>{t('ui.ev.tellUs')}</span>
            <MicButton value={eventInput} onChange={setEventInput} compact placeholder={t('ui.ev.placeholder')} />
            <PrimaryButton icon={Sparkles} loading={busy} onClick={plan}>{t('ui.ev.plan')}</PrimaryButton>
          </div>
        )}

        {bundle && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {bundle.eventType && <span className="ss-chip ss-chip-indigo">{tOr(t, `ui.evtype.${bundle.eventType}`, bundle.eventType)}</span>}
              {bundle.guests && <span className="ss-chip">{t('ui.ev.guests', { n: bundle.guests })}</span>}
              {bundle.eventDate && <span className="ss-chip">{bundle.eventDate}</span>}
              {bundle.budget && <span className="ss-chip">{t('ui.need.budget')}: ₹{Number(bundle.budget).toLocaleString('en-IN')}</span>}
            </div>
            {bundle.parts.map((p) => (
              <div key={p.category + p.label} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <span className="ss-chip ss-chip-indigo" style={{ minHeight: 26 }}>{tOr(t, `ui.evpart.${String(p.label).toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '')}`, tOr(t, `ui.cat.${p.category}`, p.label))}</span>
                  {p.estimate !== null && (
                    <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                      {t('ui.ev.estimate', { n: Number(p.estimate).toLocaleString('en-IN') })}
                      {p.estimateIsGuess ? ` (${t('ui.ev.guess')})` : ''}
                    </span>
                  )}
                </div>
                {p.matches.length === 0 ? (
                  <span style={{ color: 'var(--ink-500)' }}>{t('ui.ev.noSeller')}</span>
                ) : (
                  p.matches.map((m) => (
                    <div key={m.shopId} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <span style={{ display: 'flex', flexDirection: 'column' }}>
                        <strong>{m.name}</strong>
                        <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                          {t('ui.ev.km', { n: (m.approxDistanceM / 1000).toFixed(1) })}
                          {m.priceFrom ? ` · ${t('ui.ev.from', { n: m.priceFrom })}` : ''}
                        </span>
                      </span>
                      <button type="button" className="ss-chip" onClick={() => navigate(`/shop/${m.shopId}`)}>{t('ui.ev.viewShop')}</button>
                    </div>
                  ))
                )}
              </div>
            ))}
            <div className="ss-card" style={{ background: 'var(--saffron-100)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <strong>{t('ui.ev.total')}: ₹{Number(bundle.quote.estimatedTotal || 0).toLocaleString('en-IN')}</strong>
              <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>
                {bundle.parts.some((p) => p.estimateIsGuess) ? t('ui.ev.noteGuess') : t('ui.ev.noteReal')}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function SupplierMatchPage() {
  const { state, t, isLiveUser, showToast } = useApp();
  const navigate = useNavigate();
  const [needText, setNeedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const hasShop = isLiveUser && state.user?.hasShop;

  // Real suppliers registered on Sapne Sach near the seller (Half A). Nothing is invented.
  const search = async () => {
    setBusy(true);
    try {
      const pos = await currentPosition();
      const q = new URLSearchParams({ lat: pos.lat, lng: pos.lng, radiusKm: 15, limit: 20 });
      if (needText.trim()) q.set('buys', needText.trim().slice(0, 80));
      setRes(await find.get(`/nearby/suppliers?${q}`));
    } catch (e) {
      showToast(e?.message || t('ui.sup.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Seo title={`${t('supplier.title')} | Sapne Sach`} canonicalPath="/match/supplier" noindex />
      <PageHeader title={t('supplier.title')} backTo="/match" />
      <div className="page-pad">
        {!hasShop ? (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>{t('ui.sup.needShop')}</span>
            <PrimaryButton onClick={() => navigate(isLiveUser ? '/onboarding/shop' : '/signin?mode=email&next=/match/supplier')}>
              {isLiveUser ? t('ui.acc.startMyShop') : t('ui.signin.title')}
            </PrimaryButton>
          </div>
        ) : (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ fontWeight: 700, color: 'var(--indigo-900)' }}>{t('supplier.prompt')}</p>
            <MicButton value={needText} onChange={setNeedText} compact placeholder={t('ui.sup.placeholder')} />
            <PrimaryButton icon={Search} loading={busy} onClick={search}>{t('ui.sup.find')}</PrimaryButton>
          </div>
        )}

        {res && (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {res.suppliers?.length ? (
              <>
                {res.suppliers.map((s) => (
                  <div key={s.shopId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'flex', flexDirection: 'column' }}>
                      <strong>{s.name}</strong>
                      <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-700)' }}>{t('ui.ev.km', { n: (s.approxDistanceM / 1000).toFixed(1) })}</span>
                    </span>
                    <button type="button" className="ss-chip" onClick={() => navigate(`/shop/${s.shopId}`)}>{t('ui.ev.viewShop')}</button>
                  </div>
                ))}
                <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{t('ui.sup.contactNote')}</span>
              </>
            ) : (
              <>
                <span>{t('ui.sup.none')}</span>
                <SecondaryButton compact onClick={() => navigate('/near-me')}>{t('ui.near.title')}</SecondaryButton>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Translated text if the key exists, otherwise the given fallback (server text).
function tOr(t, key, fallback) {
  const v = t(key);
  return v && v !== key ? v : fallback;
}
