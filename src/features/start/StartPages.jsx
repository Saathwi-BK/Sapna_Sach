import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Compass,
  ListChecks,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../../context/AppContext';
import { DEMO_START_PLAN, TRUSTED_SITES } from '../../data/demoData';
import { Breadcrumbs, buildBreadcrumbJsonLd } from '../../components/seo/Breadcrumbs';
import { Seo } from '../../components/seo/Seo';
import {
  AIBox,
  AIChip,
  BottomSheet,
  ConfettiBurst,
  DemoDataChip,
  EstimateChip,
  InlineSpeak,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { TrustedLinkCard } from '../../components/cards/Cards';
import { WalkthroughSheet } from '../../components/voice/WalkthroughSheet';

export function StartHubPage() {
  const { state, totalPlanSteps, t } = useApp();
  const navigate = useNavigate();
  const doneCount = state.completedPlanSteps.length;

  const cards = [
    {
      title: t('start.cardQuizTitle'),
      desc: t('start.cardQuizDesc'),
      icon: Sparkles,
      to: '/start/quiz',
      accent: 'var(--saffron-100)',
    },
    {
      title: t('start.cardAreaTitle'),
      desc: t('start.cardAreaDesc'),
      icon: MapPin,
      to: '/start/area-scan',
      accent: 'var(--success-bg)',
    },
    {
      title: t('start.cardPlanTitle'),
      desc: t('start.cardPlanDesc', { done: doneCount, total: totalPlanSteps }),
      icon: ListChecks,
      to: '/start/plan',
      accent: 'var(--indigo-50)',
      progress: `${doneCount}/${totalPlanSteps}`,
    },
    {
      title: t('start.cardSitesTitle'),
      desc: t('start.cardSitesDesc'),
      icon: ShieldCheck,
      to: '/start/sites',
      accent: '#FEF3C7',
    },
  ];

  const startCrumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.start'), to: '/start' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.startTitle')}
        description={t('seo.startDesc')}
        canonicalPath="/start"
        jsonLd={[buildBreadcrumbJsonLd(startCrumbs)]}
      />
      <WalkthroughSheet screenKey="start" />
      <PageHeader title={t('start.title')} subtitle={t('start.subtitle')} />
      <Breadcrumbs items={startCrumbs} />
      <div className="page-pad">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.to}
              type="button"
              onClick={() => navigate(c.to)}
              className="ss-card ss-card-interactive"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                textAlign: 'left',
              }}
            >
              <span
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  background: c.accent,
                  color: 'var(--indigo-900)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={24} />
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h2 style={{ fontSize: 'var(--fs-h2)' }}>{c.title}</h2>
                  {c.progress && <span className="ss-chip ss-chip-indigo" style={{ minHeight: 26 }}>{c.progress}</span>}
                </div>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 2 }}>{c.desc}</p>
              </div>
              <ChevronRight size={20} color="var(--ink-500)" />
            </button>
          );
        })}

        <div className="ss-card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/how-it-works" style={{ fontWeight: 700 }}>{t('footer.howItWorks')}</Link>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
        </div>
      </div>
    </div>
  );
}

const QUIZ_QUESTIONS = [
  {
    key: 'skill',
    title: 'Which skill feels easiest to start with?',
    options: [
      { id: 'food', label: 'Baking, cooking & pickles', emoji: '🎂' },
      { id: 'tailor', label: 'Stitching, sarees & embroidery', emoji: '🧵' },
      { id: 'craft', label: 'Handmade crafts & wood/decor', emoji: '🪵' },
      { id: 'service', label: 'Mehendi, beauty or tuition', emoji: '✨' },
    ],
  },
  {
    key: 'budget',
    title: 'How much can you spend to start?',
    options: [
      { id: 'low', label: 'Under ₹1,500', emoji: '🪙' },
      { id: 'mid', label: '₹1,500 – ₹5,000', emoji: '💵' },
      { id: 'high', label: '₹5,000 – ₹15,000', emoji: '💰' },
    ],
  },
  {
    key: 'hours',
    title: 'Time you can give each day?',
    options: [
      { id: '2h', label: '1–2 hours (part-time)', emoji: '⏰' },
      { id: '4h', label: '3–4 hours', emoji: '🌤️' },
      { id: 'full', label: 'Full day', emoji: '☀️' },
    ],
  },
  {
    key: 'city',
    title: 'Where will you sell first?',
    options: [
      { id: 'local', label: 'My street & apartments', emoji: '🏘️' },
      { id: 'city', label: 'Across my city', emoji: '🏙️' },
      { id: 'india', label: 'Ship across India', emoji: '📦' },
    ],
  },
  {
    key: 'buyer',
    title: 'Who will buy most often?',
    options: [
      { id: 'families', label: 'Families & birthdays', emoji: '👨‍👩‍👧' },
      { id: 'events', label: 'Weddings & festivals', emoji: '🪔' },
      { id: 'shops', label: 'Local shops & offices', emoji: '🏪' },
    ],
  },
];

const IDEA_BY_SKILL = {
  food: [
    { rank: 1, name: 'Home Eggless Party Cakes & Millet Bakes', fit: 'High margin per order, starts from your home oven.', effort: 'Medium · Pre-order only' },
    { rank: 2, name: 'Small-Batch Homemade Pickles & Spice Powders', fit: 'Long shelf life, easy to gift during festivals.', effort: 'Low · Weekly batch' },
    { rank: 3, name: 'Weekend Family Snack & Tiffin Box', fit: 'Steady repeat neighbours with ₹0 ad spend.', effort: 'Medium · Weekend focus' },
  ],
  tailor: [
    { rank: 1, name: 'Custom Blouse & Kurti Alteration Studio', fit: 'Immediate local demand in every apartment block.', effort: 'Low · Steady cashflow' },
    { rank: 2, name: 'Festive Saree Fall-Pico & Embroidery', fit: 'High seasonal demand during Pongal & weddings.', effort: 'Low · Home machine' },
    { rank: 3, name: 'Kids Ethnic Wear & Return Gift Cloth Bags', fit: 'Great for bulk orders.', effort: 'Medium · 3-day turnaround' },
  ],
  craft: [
    { rank: 1, name: 'Festive Toran & Haldi Marigold Decor Kits', fit: 'Lightweight, easy to photograph and share on WhatsApp.', effort: 'Low · Seasonal spike' },
    { rank: 2, name: 'Handcrafted Wooden Spice Boxes & Trays', fit: 'Sells well on Meesho & local fairs.', effort: 'Medium' },
    { rank: 3, name: 'Eco-Friendly Return Gift Hampers', fit: 'Popular for housewarmings & weddings.', effort: 'Low' },
  ],
  service: [
    { rank: 1, name: 'Bridal & Festive Mehendi Appointments', fit: 'Very low material cost, high word-of-mouth.', effort: 'Low · Weekend bookings' },
    { rank: 2, name: 'Home Saree Draping & Styling', fit: 'Pairs naturally with wedding season.', effort: 'Low' },
    { rank: 3, name: 'Kids Hobby & Art Weekend Classes', fit: 'Predictable monthly fee from nearby families.', effort: 'Medium' },
  ],
};

export function QuizPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [done, setDone] = useState(false);

  const q = QUIZ_QUESTIONS[idx];
  const ideas = IDEA_BY_SKILL[answers.skill || 'food'] || IDEA_BY_SKILL.food;

  const pickOption = (optId) => {
    const next = { ...answers, [q.key]: optId };
    setAnswers(next);
    if (idx < QUIZ_QUESTIONS.length - 1) {
      setIdx(idx + 1);
    } else {
      setDone(true);
    }
  };

  return (
    <div>
      <Seo title={`${t('quiz.title')} | Sapne Sach`} canonicalPath="/start/quiz" noindex />
      <PageHeader
        title={t('quiz.title')}
        subtitle={!done ? `${idx + 1} / ${QUIZ_QUESTIONS.length}` : undefined}
        backTo="/start"
      />
      <div className="page-pad">
        {!done ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 'var(--fs-h2)' }}>{q.title}</h2>
              <InlineSpeak text={q.title} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {q.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => pickOption(opt.id)}
                  className="ss-card ss-card-interactive"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    minHeight: 70,
                    textAlign: 'left',
                    borderColor: answers[q.key] === opt.id ? 'var(--saffron-500)' : 'var(--line)',
                  }}
                >
                  <span style={{ fontSize: 'var(--fs-display)' }}>{opt.emoji}</span>
                  <strong style={{ color: 'var(--indigo-900)', fontSize: 'var(--fs-body)' }}>{opt.label}</strong>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2>{t('quiz.resultTitle')}</h2>
              <AIChip label={t('quiz.disclaimer')} />
            </div>

            {ideas.map((idea) => (
              <div key={idea.rank} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="ss-chip ss-chip-saffron" style={{ minHeight: 28 }}>
                    #{idea.rank} Fit
                  </span>
                  <InlineSpeak text={`${idea.name}. ${idea.fit}`} />
                </div>
                <h3 style={{ margin: 0, color: 'var(--indigo-900)', fontSize: 'var(--fs-h2)' }}>{idea.name}</h3>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>{idea.fit}</p>
                <span style={{ fontSize: 'var(--fs-caption)', color: 'var(--indigo-700)', fontWeight: 700 }}>
                  Effort: {idea.effort}
                </span>
              </div>
            ))}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SecondaryButton compact icon={MapPin} onClick={() => navigate('/start/area-scan')}>
                {t('quiz.checkArea')}
              </SecondaryButton>
              <PrimaryButton compact icon={Rocket} onClick={() => navigate('/start/plan')}>
                {t('quiz.makePlan')}
              </PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const NEIGHBOURHOODS = [
  { name: 'T. Nagar Apartments & Market', lat: 13.0418, lng: 80.2341, customers: 1400, competitors: 3 },
  { name: 'Adyar Residential Blocks', lat: 13.0067, lng: 80.257, customers: 1100, competitors: 2 },
  { name: 'Velachery Family Enclave', lat: 12.9791, lng: 80.2185, customers: 1850, competitors: 4 },
];

export function AreaScanPage() {
  const { state, t } = useApp();
  const [step, setStep] = useState('ask'); // ask | map
  const [areaText, setAreaText] = useState(state.user?.city || 'Chennai');
  const [radiusM, setRadiusM] = useState(1000);
  const [coords, setCoords] = useState([13.0418, 80.2341]);
  const [mapError, setMapError] = useState(false);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const multiplier = radiusM === 500 ? 0.6 : radiusM === 2000 ? 1.8 : 1;
  const estCustomers = Math.round(1250 * multiplier);
  const estCompetitors = Math.max(1, Math.round(3 * multiplier));

  const requestLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords([pos.coords.latitude, pos.coords.longitude]);
          setStep('map');
        },
        () => setStep('map'),
        { timeout: 3500 }
      );
    } else {
      setStep('map');
    }
  };

  useEffect(() => {
    if (step !== 'map' || !mapContainerRef.current) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    try {
      const map = L.map(mapContainerRef.current, { zoomControl: true }).setView(coords, radiusM === 500 ? 15 : radiusM === 2000 ? 13 : 14);
      const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
      });
      tiles.on('tileerror', () => setMapError(true));
      tiles.addTo(map);

      // Radius ring
      L.circle(coords, {
        radius: radiusM,
        color: '#3730A3',
        fillColor: '#F59E0B',
        fillOpacity: 0.12,
      }).addTo(map);

      // Saffron customer cluster pins
      const customerOffsets = [
        [0.003, 0.002, 'Residential apartments (~450 families)'],
        [-0.0025, 0.0035, 'School & tuition hub (~320 families)'],
        [0.002, -0.003, 'IT & office complex (~480 workers)'],
      ];
      customerOffsets.forEach(([dLat, dLng, label]) => {
        L.circleMarker([coords[0] + dLat, coords[1] + dLng], {
          radius: 10,
          fillColor: '#F59E0B',
          color: '#1E1B4B',
          weight: 2,
          fillOpacity: 0.95,
        })
          .bindPopup(label)
          .addTo(map);
      });

      // Indigo competitor pins
      const compOffsets = [
        [-0.0035, -0.002, 'Similar home bakery (1.1 km)'],
        [0.004, 0.004, 'Sweet & snack shop (1.4 km)'],
      ];
      compOffsets.forEach(([dLat, dLng, label]) => {
        L.circleMarker([coords[0] + dLat, coords[1] + dLng], {
          radius: 9,
          fillColor: '#3730A3',
          color: '#FFFFFF',
          weight: 2,
          fillOpacity: 0.95,
        })
          .bindPopup(label)
          .addTo(map);
      });

      mapInstanceRef.current = map;
      setTimeout(() => map.invalidateSize(), 200);
    } catch {
      setMapError(true);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [step, coords, radiusM]);

  return (
    <div>
      <Seo title={`${t('area.title')} | Sapne Sach`} canonicalPath="/start/area-scan" noindex />
      <PageHeader title={t('area.title')} backTo="/start" />
      <div className="page-pad">
        {step === 'ask' ? (
          <div className="ss-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14, padding: 24 }}>
            <div style={{ fontSize: 'var(--fs-display)' }}>🗺️</div>
            <h2>{t('area.permTitle')}</h2>
            <p style={{ color: 'var(--ink-700)' }}>{t('area.permBody')}</p>
            <PrimaryButton icon={Compass} onClick={requestLocation}>
              {t('area.useLocation')}
            </PrimaryButton>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="ss-input"
                value={areaText}
                onChange={(e) => setAreaText(e.target.value)}
                placeholder="City / pincode"
                aria-label={t('area.typeArea')}
              />
              <SecondaryButton compact onClick={() => setStep('map')}>
                {t('area.typeArea')}
              </SecondaryButton>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Radius chips */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: 'var(--fs-caption)' }}>{t('area.radius')}:</span>
              <div style={{ display: 'flex', gap: 8 }}>
                {[500, 1000, 2000].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRadiusM(r)}
                    className={`ss-chip ${radiusM === r ? 'ss-chip-saffron' : ''}`}
                  >
                    {r < 1000 ? `${r} m` : `${r / 1000} km`}
                  </button>
                ))}
              </div>
            </div>

            {/* Map + legend */}
            <div className="ss-card" style={{ padding: 10 }}>
              <div ref={mapContainerRef} style={{ height: 230, width: '100%', borderRadius: 14 }} />
              <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: 'var(--fs-caption)', fontWeight: 500, justifyContent: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 99, background: '#F59E0B', border: '1.5px solid #1E1B4B' }} />
                  Customer hubs
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 99, background: '#3730A3' }} />
                  Similar shops
                </span>
              </div>
            </div>

            {/* Summary strip */}
            <div className="ss-card" style={{ background: 'var(--saffron-100)', borderColor: '#F59E0B', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ color: 'var(--indigo-900)' }}>
                {t('area.summary', { customers: estCustomers, competitors: estCompetitors })}
              </strong>
              <DemoDataChip />
            </div>

            <AIBox
              isEstimate
              speakText={`${t('area.summary', { customers: estCustomers, competitors: estCompetitors })}. ${t('area.disclaimer')}`}
            >
              <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
                Good opportunity in <strong>{areaText}</strong>: apartment clusters nearby have strong weekend family demand and only {estCompetitors} direct home sellers within {radiusM < 1000 ? `${radiusM} m` : `${radiusM / 1000} km`}.
              </p>
              <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--warning)', marginTop: 6, fontWeight: 600 }}>
                {t('area.disclaimer')}
              </p>
            </AIBox>

            {/* Fallback list (always helpful on slow connections or tile errors) */}
            <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--indigo-900)' }}>{t('area.fallbackList')}</strong>
                {mapError && <EstimateChip label="Offline list" />}
              </div>
              {NEIGHBOURHOODS.map((n) => (
                <div
                  key={n.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 0',
                    borderTop: '1px solid var(--line)',
                    fontSize: 'var(--fs-caption)',
                  }}
                >
                  <span>{n.name}</span>
                  <strong>~{n.customers} · {n.competitors} shops</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StartPlanPage() {
  const { stepId } = useParams();
  const { state, togglePlanStep, totalPlanSteps, t } = useApp();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState('steps'); // steps | 30day
  const [activeStep, setActiveStep] = useState(() =>
    stepId ? DEMO_START_PLAN.find((s) => s.id === stepId) || null : null
  );
  const [celebrate, setCelebrate] = useState(false);

  const doneCount = state.completedPlanSteps.length;
  const pct = Math.round((doneCount / totalPlanSteps) * 100);

  const handleToggleDone = (id) => {
    const wasDone = state.completedPlanSteps.includes(id);
    togglePlanStep(id);
    if (!wasDone) {
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 1400);
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <Seo title={`${t('plan.title')} | Sapne Sach`} canonicalPath="/start/plan" noindex />
      <ConfettiBurst show={celebrate} />
      <PageHeader title={t('plan.title')} backTo="/start" />

      <div className="page-pad">
        {/* Top Progress Ring & Cost */}
        <div className="ss-card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: 'var(--info-bg)', borderColor: 'var(--info-border)' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 99,
              background: `conic-gradient(#F59E0B ${pct * 3.6}deg, #E8DFCC 0deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 99,
                background: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                color: 'var(--indigo-900)',
              }}
            >
              {pct}%
            </div>
          </div>
          <div style={{ flex: '1 1 150px', minWidth: 0 }}>
            <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t('plan.progress', { done: doneCount, total: totalPlanSteps })}</h2>
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)', marginTop: 2 }}>{t('plan.estCost')}</p>
          </div>
          <InlineSpeak text={`${t('plan.progress', { done: doneCount, total: totalPlanSteps })}. ${t('plan.estCost')}`} />
        </div>

        {/* Toggle: Step by step | 30-day checklist */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className={`ss-btn ss-btn-compact ${viewMode === 'steps' ? 'ss-btn-primary' : 'ss-btn-secondary'}`}
            onClick={() => setViewMode('steps')}
          >
            {t('plan.viewSteps')}
          </button>
          <button
            type="button"
            className={`ss-btn ss-btn-compact ${viewMode === '30day' ? 'ss-btn-primary' : 'ss-btn-secondary'}`}
            onClick={() => setViewMode('30day')}
          >
            {t('plan.view30Day')}
          </button>
        </div>

        {viewMode === 'steps' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {DEMO_START_PLAN.map((step, index) => {
              const isDone = state.completedPlanSteps.includes(step.id);
              const isNext =
                !isDone &&
                DEMO_START_PLAN.slice(0, index).every((s) => state.completedPlanSteps.includes(s.id));

              return (
                <div
                  key={step.id}
                  onClick={() => setActiveStep(step)}
                  className="ss-card ss-card-interactive"
                  style={{
                    borderColor: isNext ? 'var(--saffron-500)' : isDone ? 'var(--success)' : 'var(--line)',
                    borderWidth: isNext ? 2 : 1,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                  }}
                >
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 99,
                      background: isDone ? 'var(--success)' : isNext ? 'var(--saffron-500)' : 'var(--cream-50)',
                      color: isDone ? '#FFFFFF' : 'var(--indigo-900)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {isDone ? <CheckCircle2 size={20} /> : index + 1}
                  </span>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: 0, fontSize: 'var(--fs-body)', color: 'var(--indigo-900)' }}>{step.title}</h3>
                    <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 3 }}>{step.why}</p>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                      <span className="ss-chip" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>{step.cost}</span>
                      <span className="ss-chip" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>{step.time}</span>
                      {step.trustedSiteIds.length > 0 && (
                        <span className="ss-chip ss-chip-indigo" style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}>
                          Official link
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={20} color="var(--ink-500)" />
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3, 4].map((wk) => (
              <div key={wk} className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 style={{ margin: 0, color: 'var(--indigo-700)' }}>Week {wk}</h3>
                {DEMO_START_PLAN.filter((s) => s.week === wk).map((s) => {
                  const isDone = state.completedPlanSteps.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleToggleDone(s.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 8px',
                        borderRadius: 12,
                        border: '1px solid var(--line)',
                        background: isDone ? 'var(--success-bg)' : 'var(--cream-50)',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <CheckCircle2 size={20} color={isDone ? 'var(--success)' : 'var(--ink-300)'} />
                      <span style={{ fontWeight: 600, color: 'var(--indigo-900)' }}>{s.title}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step Detail Sheet */}
      <BottomSheet
        open={Boolean(activeStep)}
        onClose={() => setActiveStep(null)}
        title={activeStep?.title || ''}
      >
        {activeStep && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ss-chip ss-chip-saffron">{activeStep.cost} · {activeStep.time}</span>
              <InlineSpeak text={`${activeStep.title}. ${activeStep.why}. ${activeStep.subtasks.join('. ')}`} />
            </div>
            <p>{activeStep.why}</p>

            <div className="ss-card" style={{ background: 'var(--cream-50)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong>Checklist:</strong>
              {activeStep.subtasks.map((sub, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
                  <CheckCircle2 size={17} color="#3730A3" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>{sub}</span>
                </div>
              ))}
            </div>

            {activeStep.trustedSiteIds.map((siteId) => {
              const site = TRUSTED_SITES.find((s) => s.id === siteId);
              return <TrustedLinkCard key={siteId} site={site} />;
            })}

            <PrimaryButton
              icon={CheckCircle2}
              onClick={() => {
                handleToggleDone(activeStep.id);
                setActiveStep(null);
              }}
            >
              {state.completedPlanSteps.includes(activeStep.id)
                ? t('plan.markedDone')
                : t('plan.markDone')}
            </PrimaryButton>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

export function TrustedSitesPage() {
  const { t } = useApp();
  const groups = Array.from(new Set(TRUSTED_SITES.map((s) => s.group)));
  const crumbs = [
    { label: t('breadcrumbs.home'), to: '/home' },
    { label: t('breadcrumbs.start'), to: '/start' },
    { label: t('breadcrumbs.sites'), to: '/start/sites' },
  ];

  return (
    <div>
      <Seo
        title={t('seo.sitesTitle')}
        description={t('seo.sitesDesc')}
        canonicalPath="/start/sites"
        jsonLd={[buildBreadcrumbJsonLd(crumbs)]}
      />
      <PageHeader title={t('sites.title')} subtitle={t('sites.subtitle')} backTo="/start" />
      <Breadcrumbs items={crumbs} />
      <div className="page-pad">
        {groups.map((grp) => (
          <section key={grp} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 'var(--fs-h2)', color: 'var(--indigo-700)' }}>{grp}</h2>
            {TRUSTED_SITES.filter((s) => s.group === grp).map((site) => (
              <TrustedLinkCard key={site.id} site={site} />
            ))}
          </section>
        ))}

        <div className="ss-card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 'var(--fs-caption)', fontWeight: 500 }}>
          <Link to="/start" style={{ fontWeight: 700 }}>{t('start.title')}</Link>
          <Link to="/about" style={{ fontWeight: 700 }}>{t('footer.about')}</Link>
          <Link to="/shops" style={{ fontWeight: 700 }}>{t('footer.shops')}</Link>
        </div>
      </div>
    </div>
  );
}
