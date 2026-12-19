/**
 * Screens that had no page yet (partition PDF, Part 1 "Screens for all 72 features"):
 *   Mentors (12), Growth coach (34), Live work proof (51), Women and rural spotlight (41)  -> Part 2
 *   Group buying (29)                                                                     -> Half A
 *   Dispute helper (42), Impact dashboard (40), Community reporting (54)                  -> Half B
 * Each screen uses the real backend when the app is connected and the user is signed in.
 * Otherwise it says so and shows what the screen is for, with no made-up results.
 */
import React, { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useLive } from '../../hooks/useLive';
import { build, currentPosition, deal, find } from '../../lib/api';
import { AIChip, EmptyState, EstimateChip, PageHeader, PrimaryButton, SecondaryButton, SkeletonCard } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';

function Screen({ title, path, backTo = '/me', children }) {
  return (
    <div>
      <Seo title={`${title} | Sapne Sach`} canonicalPath={path} noindex />
      <PageHeader title={title} backTo={backTo} />
      <div className="page-pad" style={{ gap: 12 }}>{children}</div>
    </div>
  );
}

/** Shown when the screen needs the real backend (not connected, or not signed in). */
function NeedsSignIn({ what }) {
  const navigate = useNavigate();
  const { isLive } = useApp();
  return (
    <EmptyState
      message={isLive ? `Sign in to ${what}.` : `${what[0].toUpperCase()}${what.slice(1)} needs the app to be connected to the server.`}
      actionLabel={isLive ? 'Sign in' : undefined}
      onAction={isLive ? () => navigate(`/signin?next=${encodeURIComponent(location.pathname)}`) : undefined}
    />
  );
}

function Status({ q }) {
  if (q.loading) return <SkeletonCard />;
  if (q.error) return <p role="alert" className="ss-card">{q.error.message}</p>;
  return null;
}

const useAction = () => {
  const { showToast } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn, ok) => {
    setBusy(true);
    try {
      await fn();
      if (ok) showToast(ok);
    } catch (e) {
      showToast(e?.message || 'Something went wrong.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
};

// ---- Feature 12: Mentor connect (Part 2) ----
export function MentorsPage() {
  const mentors = useLive(() => build.get('/mentors/matches'), []);
  const requests = useLive(() => build.get('/mentor-requests'), []);
  const [message, setMessage] = useState('');
  const [busy, run] = useAction();
  if (!mentors.live) return <Screen title="Mentors" path="/me/mentors"><NeedsSignIn what="find a mentor" /></Screen>;
  return (
    <Screen title="Mentors" path="/me/mentors">
      <p>Verified mentors who know your work and speak your language.</p>
      <Status q={mentors} />
      {mentors.data?.length === 0 && <EmptyState message="No mentor matches yet. Add your skill in your profile to get matches." />}
      <label className="ss-label" htmlFor="mentor-msg">What do you want help with?</label>
      <textarea id="mentor-msg" className="ss-textarea" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="For example: how to price my cakes" />
      {(mentors.data || []).map((m) => (
        <div key={m.id} className="ss-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <strong>{m.name}</strong>
            <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>{(m.skills || []).join(', ')} · {(m.languages || []).join(', ').toUpperCase()}</p>
          </div>
          <PrimaryButton compact loading={busy} disabled={message.trim().length < 2}
            onClick={() => run(async () => { await build.post(`/mentors/${m.id}/requests`, { message: message.trim() }); requests.reload(); }, 'Request sent')}>
            Ask for help
          </PrimaryButton>
        </div>
      ))}
      <h2 style={{ fontSize: 'var(--fs-h2)' }}>My requests</h2>
      {(requests.data || []).length === 0 && <p style={{ color: 'var(--ink-500)' }}>None yet.</p>}
      {(requests.data || []).map((r) => (
        <div key={r.id} className="ss-card"><strong>{r.mentorName || r.name || 'Mentor'}</strong> · {r.status}</div>
      ))}
    </Screen>
  );
}

// ---- Feature 34: Growth coach (Part 2) ----
export function GrowthCoachPage() {
  const goals = useLive(() => build.get('/coach/goals'), []);
  const [tips, setTips] = useState(null);
  const [busy, run] = useAction();
  if (!goals.live) return <Screen title="Growth coach" path="/me/coach"><NeedsSignIn what="get weekly goals" /></Screen>;
  return (
    <Screen title="Growth coach" path="/me/coach" backTo="/me/health">
      <p>Two small goals each week, based on your health score.</p>
      <PrimaryButton loading={busy} onClick={() => run(async () => { setTips(await build.post('/coach/tips')); goals.reload(); })}>
        Make this week's goals
      </PrimaryButton>
      {tips && (
        <div className="ss-card">
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><strong>Why</strong>{tips.aiGuess && <AIChip label={tips.label} />}</div>
          <p>{tips.explanation}</p>
        </div>
      )}
      <Status q={goals} />
      {(goals.data || []).map((g) => (
        <label key={g.id} className="ss-card" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input type="checkbox" checked={Boolean(g.done)} onChange={(e) => run(async () => { await build.patch(`/coach/goals/${g.id}`, { done: e.target.checked }); goals.reload(); })} />
          <span style={{ textDecoration: g.done ? 'line-through' : 'none' }}>{g.goal || g.text || g.title}</span>
        </label>
      ))}
      <SecondaryButton onClick={() => run(() => build.put('/coach/weekly', { enabled: true }), 'You will get a weekly reminder')}>Remind me every week</SecondaryButton>
    </Screen>
  );
}

// ---- Feature 51: Live work proof with the in-app camera (Part 2) ----
export function WorkProofPage() {
  const status = useLive(() => build.get('/verification'), []);
  const [challenge, setChallenge] = useState(null);
  const [claimedWork, setClaimedWork] = useState('');
  const [file, setFile] = useState(null);
  const [busy, run] = useAction();
  if (!status.live) return <Screen title="Prove your work" path="/me/verify"><NeedsSignIn what="get a verified badge" /></Screen>;
  return (
    <Screen title="Prove your work" path="/me/verify">
      <Status q={status} />
      {status.data && (
        <div className="ss-card">
          <strong>Verification level {status.data.verificationLevel} of 4</strong>
          {(status.data.badges || []).map((b) => <p key={b.type}>✓ {b.label}</p>)}
        </div>
      )}
      <ol style={{ paddingLeft: 20, display: 'grid', gap: 6 }}>
        <li>Get a code.</li>
        <li>Take a photo of you at work, with the code written on paper in the photo.</li>
        <li>A person checks it. Your badge appears after that.</li>
      </ol>
      {!challenge ? (
        <PrimaryButton loading={busy} onClick={() => run(async () => setChallenge(await build.post('/verification/live-work/challenge')))}>Get my code</PrimaryButton>
      ) : (
        <form className="ss-card" style={{ display: 'grid', gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const form = new FormData();
              form.append('file', file);
              form.append('code', challenge.code);
              form.append('claimedWork', claimedWork.trim());
              await build.upload('/verification/live-work', form);
              setChallenge(null);
              setFile(null);
              status.reload();
            }, 'Sent for checking');
          }}>
          <p>Write this code on paper: <strong style={{ fontSize: 28, letterSpacing: 4 }}>{challenge.code}</strong></p>
          <label className="ss-label" htmlFor="work">What work is this?</label>
          <input id="work" className="ss-input" required minLength={2} maxLength={300} value={claimedWork} onChange={(e) => setClaimedWork(e.target.value)} placeholder="Baking cakes" />
          <label className="ss-label" htmlFor="photo">Take the photo</label>
          <input id="photo" type="file" accept="image/*,video/*" capture="environment" required onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <PrimaryButton type="submit" loading={busy} disabled={!file}>Send for checking</PrimaryButton>
        </form>
      )}
    </Screen>
  );
}

// ---- Feature 41: Women and rural spotlight (Part 2) ----
export function SpotlightPage() {
  const { isLiveUser, isLive } = useApp();
  const stories = useLive(() => build.get('/spotlight', { auth: false }), [], { needsSession: false });
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, run] = useAction();
  return (
    <Screen title="Spotlight" path="/spotlight" backTo="/home">
      <p>Real stories from women and rural sellers, shared with their permission.</p>
      {!isLive && <NeedsSignIn what="read the stories" />}
      <Status q={stories} />
      {stories.live && (stories.data || []).length === 0 && <p style={{ color: 'var(--ink-500)' }}>No stories yet.</p>}
      {(stories.data || []).map((s) => (
        <article key={s.id} className="ss-card"><h2 style={{ fontSize: 'var(--fs-h2)' }}>{s.title}</h2><p>{s.body}</p></article>
      ))}
      {isLiveUser && (
        <form className="ss-card" style={{ display: 'grid', gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => { await build.post('/stories', { title: title.trim(), body: body.trim(), consentToPublish: true }); setTitle(''); setBody(''); setConsent(false); }, 'Sent. A person checks it before it is shown.');
          }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>Share your story</h2>
          <input className="ss-input" aria-label="Title" required minLength={2} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
          <textarea className="ss-textarea" aria-label="Your story" required minLength={10} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="How you started" />
          <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I agree that this story can be shown to everyone.</label>
          <PrimaryButton type="submit" loading={busy} disabled={!consent}>Send</PrimaryButton>
        </form>
      )}
    </Screen>
  );
}

// ---- Feature 29: Group buying (Half A) ----
export function GroupBuyPage() {
  const groups = useLive(async () => {
    const pos = await currentPosition();
    return find.get(`/group-buys?lat=${pos.lat}&lng=${pos.lng}&radiusKm=5`);
  }, []);
  const [form, setForm] = useState({ title: '', category: '', targetQty: 10, deadline: '' });
  const [qty, setQty] = useState({});
  const [busy, run] = useAction();
  if (!groups.live) return <Screen title="Buy together" path="/group-buys" backTo="/market"><NeedsSignIn what="buy together with neighbours" /></Screen>;
  return (
    <Screen title="Buy together" path="/group-buys" backTo="/market">
      <p>Join neighbours to buy in bulk. A seller is asked once enough people join.</p>
      <Status q={groups} />
      {(groups.data?.groups || []).length === 0 && <p style={{ color: 'var(--ink-500)' }}>No open groups near you. Start one below.</p>}
      {(groups.data?.groups || []).map((g) => (
        <div key={g.id} className="ss-card" style={{ display: 'grid', gap: 8 }}>
          <strong>{g.title}</strong>
          <div aria-label={`${g.joinedQty} of ${g.targetQty} joined`} style={{ background: '#E8DFCC', borderRadius: 99, height: 10 }}>
            <div style={{ width: `${Math.min(100, (g.joinedQty / g.targetQty) * 100)}%`, background: 'var(--success)', height: 10, borderRadius: 99 }} />
          </div>
          <p style={{ fontSize: 'var(--fs-caption)' }}>{g.joinedQty} of {g.targetQty} · closes {new Date(g.deadline).toLocaleDateString()}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="number" min={1} className="ss-input" aria-label="How many" style={{ width: 90 }} value={qty[g.id] || 1} onChange={(e) => setQty({ ...qty, [g.id]: Number(e.target.value) })} />
            <PrimaryButton compact loading={busy} onClick={() => run(async () => { await find.post(`/group-buys/${g.id}/join`, { qty: qty[g.id] || 1 }); groups.reload(); }, 'You joined')}>Join</PrimaryButton>
          </div>
        </div>
      ))}
      <form className="ss-card" style={{ display: 'grid', gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const pos = await currentPosition();
            await find.post('/group-buys', { title: form.title.trim(), category: form.category.trim(), targetQty: Number(form.targetQty), deadline: new Date(`${form.deadline}T20:00:00`).toISOString(), lat: pos.lat, lng: pos.lng });
            setForm({ title: '', category: '', targetQty: 10, deadline: '' });
            groups.reload();
          }, 'Group started');
        }}>
        <h2 style={{ fontSize: 'var(--fs-h2)' }}>Start a group</h2>
        <input className="ss-input" aria-label="What to buy" required minLength={3} maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Dry fruits for Diwali" />
        <input className="ss-input" aria-label="Category" required minLength={2} maxLength={40} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="gifts" />
        <label className="ss-label">How many in total <input className="ss-input" type="number" min={2} value={form.targetQty} onChange={(e) => setForm({ ...form, targetQty: e.target.value })} /></label>
        <label className="ss-label">Last day to join <input className="ss-input" type="date" required min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        <PrimaryButton type="submit" loading={busy}>Start group</PrimaryButton>
      </form>
    </Screen>
  );
}

// ---- Feature 42: Dispute helper (Half B) ----
export function DisputesPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const disputes = useLive(() => deal.get('/me/disputes'), []);
  const [dealId, setDealId] = useState(params.get('deal') || '');
  const [reason, setReason] = useState('');
  const [busy, run] = useAction();
  if (!disputes.live) return <Screen title="Problem with an order" path="/disputes" backTo="/orders"><NeedsSignIn what="get help with an order" /></Screen>;
  const deals = (state.orders || []).filter((o) => o.dealId);
  return (
    <Screen title="Problem with an order" path="/disputes" backTo="/orders">
      <p>Tell us what went wrong. Both sides can explain, and the helper suggests a fair next step. No money moves in the app.</p>
      <form className="ss-card" style={{ display: 'grid', gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => { const d = await deal.post('/disputes', { dealId, reason: reason.trim() }); navigate(`/disputes/${d.id}`); });
        }}>
        <label className="ss-label" htmlFor="deal">Which order?</label>
        <select id="deal" className="ss-select" required value={dealId} onChange={(e) => setDealId(e.target.value)}>
          <option value="">Choose</option>
          {deals.map((o) => <option key={o.dealId} value={o.dealId}>{o.item} · ₹{o.price}</option>)}
        </select>
        <label className="ss-label" htmlFor="reason">What happened?</label>
        <textarea id="reason" className="ss-textarea" required maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        <PrimaryButton type="submit" loading={busy} disabled={!dealId}>Ask for help</PrimaryButton>
      </form>
      <h2 style={{ fontSize: 'var(--fs-h2)' }}>My problems</h2>
      <Status q={disputes} />
      {(disputes.data?.disputes || []).length === 0 && <p style={{ color: 'var(--ink-500)' }}>None. Good!</p>}
      {(disputes.data?.disputes || []).map((d) => (
        <button key={d.id} type="button" className="ss-card ss-card-interactive" style={{ textAlign: 'left' }} onClick={() => navigate(`/disputes/${d.id}`)}>
          <strong>{d.status}</strong> · {d.reason}
        </button>
      ))}
    </Screen>
  );
}

export function DisputeDetailPage() {
  const { id } = useParams();
  const d = useLive(() => deal.get(`/disputes/${id}`), [id]);
  const [text, setText] = useState('');
  const [busy, run] = useAction();
  if (!d.live) return <Screen title="Problem" path={`/disputes/${id}`} backTo="/disputes"><NeedsSignIn what="see this problem" /></Screen>;
  const dispute = d.data?.dispute || d.data;
  const messages = d.data?.messages || dispute?.messages || [];
  const suggestion = d.data?.suggestion || d.data?.suggestedSolution;
  return (
    <Screen title="Problem" path={`/disputes/${id}`} backTo="/disputes">
      <Status q={d} />
      {dispute && <div className="ss-card"><strong>{dispute.status}</strong><p>{dispute.reason}</p></div>}
      {suggestion && <div className="ss-card"><div style={{ display: 'flex', gap: 6 }}><strong>Suggested next step</strong><AIChip /></div><p>{typeof suggestion === 'string' ? suggestion : JSON.stringify(suggestion)}</p></div>}
      {messages.map((m) => <div key={m.id} className="ss-card"><p>{m.text}</p></div>)}
      <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await deal.post(`/disputes/${id}/messages`, { text: text.trim() }); setText(''); d.reload(); }); }}>
        <input className="ss-input" aria-label="Add a message" required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} style={{ flex: 1 }} />
        <PrimaryButton compact type="submit" loading={busy}>Send</PrimaryButton>
      </form>
    </Screen>
  );
}

// ---- Feature 40: Impact dashboard (Half B) ----
export function ImpactPage() {
  const impact = useLive(() => deal.get('/impact'), []);
  if (!impact.live) return <Screen title="My impact" path="/impact"><NeedsSignIn what="see your impact" /></Screen>;
  const i = impact.data;
  return (
    <Screen title="My impact" path="/impact">
      <Status q={impact} />
      {i && (
        <>
          <div className="ss-card"><strong style={{ fontSize: 'var(--fs-display)' }}>{i.dealsDone}</strong><p>deals done</p></div>
          {(i.totalDealValue || []).map((v) => (
            <div key={v.currency} className="ss-card"><strong>{v.currency === 'INR' ? '₹' : `${v.currency} `}{Math.round(v.amount).toLocaleString('en-IN')}</strong><p>total value of your deals</p></div>
          ))}
          {(i.estimatedCommissionSaved || []).map((v) => (
            <div key={v.currency} className="ss-card">
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><strong>{v.currency === 'INR' ? '₹' : `${v.currency} `}{Math.round(v.amount).toLocaleString('en-IN')}</strong><EstimateChip /></div>
              <p>kept by you, compared with a marketplace taking {v.percent}% commission</p>
            </div>
          ))}
        </>
      )}
    </Screen>
  );
}

// ---- Feature 54: Community trust and reporting (Half B) ----
export function ReportPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isLiveUser } = useApp();
  const [reason, setReason] = useState('');
  const [busy, run] = useAction();
  const targetType = params.get('type') || 'shop';
  const targetId = params.get('id') || '';
  if (!isLiveUser) return <Screen title="Report" path="/report" backTo={-1}><NeedsSignIn what="report a problem" /></Screen>;
  return (
    <Screen title="Report" path="/report" backTo={-1}>
      <p>Something feels wrong or unsafe? Tell us. A person checks every report, and your name is not shown to the other person.</p>
      <form className="ss-card" style={{ display: 'grid', gap: 10 }}
        onSubmit={(e) => { e.preventDefault(); run(async () => { await deal.post('/reports', { targetType, targetId, reason: reason.trim() }); navigate(-1); }, 'Thank you. We will check it.'); }}>
        {!targetId && <p role="alert">Open Report from the shop, chat or listing you want to report.</p>}
        <label className="ss-label" htmlFor="why">What is the problem?</label>
        <textarea id="why" className="ss-textarea" required maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        <PrimaryButton type="submit" loading={busy} disabled={!targetId}>Send report</PrimaryButton>
      </form>
    </Screen>
  );
}
