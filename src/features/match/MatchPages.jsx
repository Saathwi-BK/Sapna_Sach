import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CalendarHeart,
  Check,
  Package,
  Search,
  Sparkles,
  Truck,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { DEMO_SUPPLIERS } from '../../data/demoData';
import { extractBuyerNeed } from '../../lib/aiEngine';
import { currentPosition, deal, find } from '../../lib/api';
import { mapSeller } from '../../lib/liveSync';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { Seo } from '../../components/seo/Seo';
import {
  AIBox,
  DemoDataChip,
  EmptyState,
  EstimateChip,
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

  const [query, setQuery] = useState('Eggless cake for 20 people, Saturday, Chennai');
  const [extracting, setExtracting] = useState(false);
  const [aiStatus, setAiStatus] = useState('loading');
  const [extracted, setExtracted] = useState(null);

  const handleAnalyze = async (textToUse) => {
    setExtracting(true);
    setAiStatus('loading');
    try {
      const chips = await extractBuyerNeed(
        textToUse || query,
        state.user?.city || 'Chennai',
        state.lang
      );
      setAiStatus('success');
      setExtracted(chips);
    } catch {
      setAiStatus('error');
    } finally {
      setExtracting(false);
    }
  };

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
            submitLabel="Understand my need"
          />

          {!extracted && query.trim() && (
            <PrimaryButton icon={Search} loading={extracting} onClick={() => handleAnalyze(query)}>
              {t('match.findBtn')}
            </PrimaryButton>
          )}
        </div>

        {extracting && (
          <AIProgress
            steps={[
              'Understanding what you need…',
              'Looking nearby…',
              'Choosing the best 3…',
            ]}
            status={aiStatus}
            onRetry={() => handleAnalyze(query)}
          />
        )}

        {extracted && !extracting && (
          <AIBox
            title={t('match.understanding')}
            speakText={`${extracted.item}, ${extracted.qty}, ${extracted.date}, ${extracted.budget}, ${extracted.city}`}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {Object.entries(extracted).map(([k, v]) => (
                <label
                  key={k}
                  className="ss-chip ss-chip-saffron"
                  style={{ display: 'inline-flex', gap: 6, cursor: 'text' }}
                >
                  <span style={{ opacity: 0.7, fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{k}:</span>
                  <input
                    value={v}
                    onChange={(e) => setExtracted({ ...extracted, [k]: e.target.value })}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      fontWeight: 700,
                      color: 'var(--indigo-900)',
                      width: Math.max(58, String(v).length * 9),
                      fontSize: 'var(--fs-caption)',
                      padding: 0,
                    }}
                  />
                </label>
              ))}
            </div>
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
  const { state, showToast, t } = useApp();
  const [eventInput, setEventInput] = useState('Wedding for 100 guests in Chennai');
  const [sent, setSent] = useState(false);

  const categories = [
    { role: 'Cake & Sweets', seller: state.sellers[0], est: 3500 },
    { role: 'Catering & Snacks', seller: state.sellers[3] || state.sellers[1], est: 6500 },
    { role: 'Flower Decoration', seller: state.sellers[4] || state.sellers[2], est: 4500 },
    { role: 'Return Gift Pickles', seller: state.sellers[1], est: 3000 },
  ];

  const [swapped, setSwapped] = useState({});
  const totalEst = categories.reduce((acc, c) => acc + c.est, 0);

  return (
    <div>
      <Seo title={`${t('bundle.title')} | Sapne Sach`} canonicalPath="/match/event-bundle" noindex />
      <PageHeader title={t('bundle.title')} subtitle={t('bundle.subtitle')} backTo="/match" />
      <div className="page-pad">
        <div className="ss-card">
          <MicButton value={eventInput} onChange={setEventInput} compact />
        </div>

        {categories.map((cat) => {
          const altIdx = swapped[cat.role] ? 1 : 0;
          const activeSeller = altIdx ? state.sellers[(state.sellers.indexOf(cat.seller) + 1) % state.sellers.length] : cat.seller;
          return (
            <div key={cat.role} className="ss-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <span className="ss-chip ss-chip-indigo" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>{cat.role}</span>
                <h3 style={{ margin: '6px 0 2px', fontSize: 'var(--fs-body)' }}>{activeSeller?.shopName}</h3>
                <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>Est. ₹{cat.est.toLocaleString()}</span>
              </div>
              <button
                type="button"
                className="ss-chip"
                onClick={() => setSwapped((prev) => ({ ...prev, [cat.role]: !prev[cat.role] }))}
              >
                <ArrowLeftRight size={15} /> Swap
              </button>
            </div>
          );
        })}

        <div className="ss-card" style={{ background: 'var(--saffron-100)', borderColor: '#F59E0B', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{t('bundle.estTotal')}: ₹{(totalEst - 1500).toLocaleString()} – ₹{(totalEst + 2000).toLocaleString()}</strong>
            <EstimateChip />
          </div>
          <PrimaryButton
            icon={Check}
            disabled={sent}
            onClick={() => {
              setSent(true);
              showToast(t('bundle.sentAll'));
            }}
          >
            {sent ? t('bundle.sentAll') : t('bundle.sendAll')}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}

export function SupplierMatchPage() {
  const { showToast, t } = useApp();
  const [needText, setNeedText] = useState('50 cake boxes by Friday');
  const [compareMode, setCompareMode] = useState(false);
  const [requestedIds, setRequestedIds] = useState([]);

  return (
    <div>
      <Seo title={`${t('supplier.title')} | Sapne Sach`} canonicalPath="/match/supplier" noindex />
      <PageHeader
        title={t('supplier.title')}
        backTo="/match"
        rightSlot={<DemoDataChip simulated />}
      />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ fontWeight: 700, color: 'var(--indigo-900)' }}>{t('supplier.prompt')}</p>
          <MicButton
            value={needText}
            onChange={setNeedText}
            suggestions={['50 cake boxes by Friday', '100 glass pickle jars 500g', '20m cotton fabric roll']}
            compact
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <span className="ss-chip ss-chip-saffron">Item: Cake boxes</span>
            <span className="ss-chip ss-chip-saffron">Qty: 50</span>
            <span className="ss-chip ss-chip-saffron">Deadline: Friday</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>3 Local Suppliers</h2>
          <button
            type="button"
            className={`ss-chip ${compareMode ? 'ss-chip-indigo' : ''}`}
            onClick={() => setCompareMode((v) => !v)}
          >
            {t('supplier.compare')}
          </button>
        </div>

        {compareMode ? (
          <div className="ss-card" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-caption)' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--line)', textAlign: 'left' }}>
                  <th style={{ padding: 8 }}>Supplier</th>
                  <th style={{ padding: 8 }}>Per box</th>
                  <th style={{ padding: 8 }}>Delivery</th>
                  <th style={{ padding: 8 }}>Min qty</th>
                </tr>
              </thead>
              <tbody>
                {DEMO_SUPPLIERS.map((s) => (
                  <tr
                    key={s.id}
                    style={{
                      borderBottom: '1px solid var(--line)',
                      background: s.bestValue ? 'var(--saffron-100)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: 8, fontWeight: 700 }}>
                      {s.name} {s.bestValue ? '⭐' : ''}
                    </td>
                    <td style={{ padding: 8 }}>₹{s.unitPrice}</td>
                    <td style={{ padding: 8 }}>{s.deliveryTime}</td>
                    <td style={{ padding: 8 }}>{s.minOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          DEMO_SUPPLIERS.map((s) => {
            const requested = requestedIds.includes(s.id);
            return (
              <div
                key={s.id}
                className="ss-card"
                style={{
                  borderColor: s.bestValue ? 'var(--saffron-500)' : 'var(--line)',
                  borderWidth: s.bestValue ? 2 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {s.bestValue && <span className="ss-chip ss-chip-saffron">{t('supplier.bestOption')}</span>}
                    <DemoDataChip simulated />
                  </div>
                  <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{s.distanceKm} km</span>
                </div>
                <h3 style={{ margin: 0, color: 'var(--indigo-900)' }}>{s.name}</h3>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{s.whyMatch}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-caption)', fontWeight: 700 }}>
                  <span style={{ color: 'var(--indigo-700)' }}>{s.quoteRange}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Truck size={16} /> {s.deliveryTime}
                  </span>
                </div>
                <PrimaryButton
                  compact
                  disabled={requested}
                  onClick={() => {
                    setRequestedIds((prev) => [...prev, s.id]);
                    showToast(`Simulated quote requested from ${s.name}. Reply: ₹${s.unitPrice}/box ready!`);
                  }}
                >
                  {requested ? 'Quote received (Simulated): Ready!' : t('supplier.requestQuote')}
                </PrimaryButton>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
