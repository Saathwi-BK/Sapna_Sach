// Features 7, 9, 10, 11, 12, 49, 67
import { z } from 'zod';
import { maskPersonalData } from '../../ai/mask.ts';
import { route, bad, notFound, HttpError, getDoc, putDoc, addItem, listItems, userLanguage, trustedList } from '../lib.ts';

const ai = { aiGuess: true, label: 'AI guess, please check', sample: true };
const quiz = z.object({ skills: z.array(z.string().max(80)).min(1).max(20), budgetInr: z.number().nonnegative(), hoursPerWeek: z.number().min(1).max(100), city: z.string().min(2).max(60) });
const source = z.object({ kind: z.enum(['site', 'scheme', 'licence']), title: z.string().min(2).max(150), url: z.string().url().startsWith('https://').max(500), description: z.string().max(500).default(''), tags: z.array(z.string().max(30)).max(10).default([]), active: z.boolean().default(false) });
const steps = (db: any, id: string) => db.query('select step_key as key, title, status, remind_at as "remindAt" from build_progress where user_id=$1 order by position', [id]);

export const startRoutes = [
  route({ method: 'post', path: '/quiz', features: [7], summary: 'Quiz answers to 3 ranked ideas', body: quiz, sample: { ideas: [{ title: 'Home pickles', why: 'Matches cooking skill', startCostEstimate: 3000, guesses: ['Demand not checked'] }], ...ai },
    handler: async ({ deps, user, body }) => {
      const result = await deps.ai.rankIdeas(user.id, { ...body, language: await userLanguage(deps.db, user.id) });
      await addItem(deps.db, user.id, 'quiz', { answers: body, result });
      return result;
    } }),
  route({ method: 'get', path: '/quiz/history', features: [7], summary: 'Past quiz results', sample: [], handler: async ({ deps, user }) => listItems(deps.db, user.id, 'quiz', 10) }),
  route({ method: 'get', path: '/trusted-sources', features: [49], summary: 'Admin-checked sites and schemes with last-checked date', auth: 'none', sample: [{ id: '00000000-0000-4000-8000-000000000005', kind: 'site', title: 'myScheme', url: 'https://www.myscheme.gov.in', description: '', tags: ['scheme'], last_checked_at: '2026-12-01T00:00:00.000Z' }],
    handler: async ({ deps }) => trustedList(deps.db) }),
  route({ method: 'get', path: '/admin/trusted-sources', features: [49], auth: 'admin', summary: 'All entries including inactive ones', sample: [], handler: async ({ deps }) => deps.db.query('select * from build_trusted_sources order by title') }),
  route({ method: 'put', path: '/admin/trusted-sources', features: [49], auth: 'admin', summary: 'Add or edit an entry (by URL). Resets the check date', body: source, sample: { ok: true },
    handler: async ({ deps, body }) => {
      await deps.db.query(`insert into build_trusted_sources (kind,title,url,description,tags,active) values ($1,$2,$3,$4,$5,$6)
        on conflict (url) do update set kind=excluded.kind,title=excluded.title,description=excluded.description,tags=excluded.tags,active=excluded.active,last_checked_at=null,last_check_ok=null`,
        [body.kind, body.title, body.url, body.description, body.tags, body.active]);
      return { ok: true };
    } }),
  route({ method: 'post', path: '/admin/trusted-sources/:id/check', features: [49], auth: 'admin', summary: 'Admin confirms they checked it; also tests that the link opens', body: z.object({ confirmedByAdmin: z.literal(true), active: z.boolean() }), sample: { linkOpens: true },
    handler: async ({ deps, params, body }) => {
      const [s] = await deps.db.query<{ url: string }>('select url from build_trusted_sources where id=$1', [params.id]);
      if (!s) throw notFound('Entry');
      // Only URLs an admin saved are fetched. Redirects are not followed.
      let ok = false;
      try { ok = (await deps.fetch(s.url, { redirect: 'manual', signal: AbortSignal.timeout(8000) })).status < 400; } catch { ok = false; }
      await deps.db.query('update build_trusted_sources set last_checked_at=now(), last_check_ok=$2, active=$3 where id=$1', [params.id, ok, body.active]);
      return { linkOpens: ok };
    } }),
  route({ method: 'post', path: '/start-plan', features: [9, 10], summary: 'Personal plan using only trusted sources; creates the checklist', body: z.object({ idea: z.string().min(2).max(200), budgetInr: z.number().nonnegative(), city: z.string().max(60) }),
    sample: { costs: [{ item: 'Jars', estimate: 500 }], licences: [], checklist: [{ day: 1, title: 'List your products' }], sources: [], costsAreEstimates: true, ...ai },
    handler: async ({ deps, user, body }) => {
      const trusted = await trustedList(deps.db);
      const plan = await deps.ai.buildStartPlan(user.id, { ...body, language: await userLanguage(deps.db, user.id) }, trusted);
      await addItem(deps.db, user.id, 'plan', plan);
      await deps.db.query('delete from build_progress where user_id=$1', [user.id]);
      const sorted = [...plan.checklist].sort((a, b) => a.day - b.day);
      for (const [i, s] of sorted.entries())
        await deps.db.query('insert into build_progress (user_id,step_key,title,position) values ($1,$2,$3,$4)', [user.id, `step-${i + 1}`, s.title, i]);
      return plan;
    } }),
  route({ method: 'get', path: '/start-plan', features: [9], summary: 'My latest plan', sample: null, handler: async ({ deps, user }) => (await listItems(deps.db, user.id, 'plan', 1))[0] ?? null }),
  route({ method: 'get', path: '/progress', features: [10], summary: 'Checklist and percent done', sample: { percent: 33, steps: [{ key: 'step-1', title: 'List your products', status: 'done', remindAt: null }] },
    handler: async ({ deps, user }) => {
      const s = await steps(deps.db, user.id);
      return { percent: s.length ? Math.round(100 * s.filter((x: any) => x.status === 'done').length / s.length) : 0, steps: s };
    } }),
  route({ method: 'patch', path: '/progress/:key', features: [10], summary: 'Update a step or set a reminder', body: z.object({ status: z.enum(['todo', 'doing', 'done']), remindAt: z.string().datetime({ offset: true }).nullable().optional() }), sample: { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const [s] = await deps.db.query<{ title: string }>('update build_progress set status=$3, remind_at=$4 where user_id=$1 and step_key=$2 returning title', [user.id, params.key, body.status, body.remindAt ?? null]);
      if (!s) throw notFound('Step');
      await deps.db.query('delete from build_reminders where user_id=$1 and message=$2 and not sent', [user.id, `Reminder: ${s.title}`]);
      if (body.remindAt && body.status !== 'done') await deps.db.query('insert into build_reminders (user_id,message,due_at) values ($1,$2,$3)', [user.id, `Reminder: ${s.title}`, body.remindAt]);
      return { ok: true };
    } }),
  route({ method: 'get', path: '/next-step', features: [10, 67], summary: 'The ONE next thing to do', sample: { stepKey: 'step-2', title: 'Work out your price', reason: 'It is next', ...ai },
    handler: async ({ deps, user }) => {
      const open = (await steps(deps.db, user.id)).filter((s: any) => s.status !== 'done');
      if (!open.length) return null;
      const r = await deps.ai.suggestNextStep(user.id, { language: await userLanguage(deps.db, user.id), steps: open.map(({ key, title, status }: any) => ({ key, title, status })) });
      return { ...r, title: open.find((s: any) => s.key === r.stepKey)!.title };
    } }),
  route({ method: 'post', path: '/lessons', features: [11], summary: 'Get a short lesson (cached per topic and language)', body: z.object({ topic: z.enum(['pricing', 'photos', 'customers', 'safety', 'records', 'packaging']) }), sample: { id: '00000000-0000-4000-8000-000000000006', title: 'Pricing', body: 'Write down every cost.', ...ai },
    handler: async ({ deps, user, body }) => {
      const language = await userLanguage(deps.db, user.id);
      const [hit] = await deps.db.query('select id, data from build_lessons where topic=$1 and language=$2', [body.topic, language]);
      if (hit) return { id: hit.id, ...hit.data };
      const data = await deps.ai.generateLesson(user.id, { topic: body.topic, language });
      if (data.sample) return { id: null, ...data }; // never cache sample text
      const [r] = await deps.db.query(`insert into build_lessons (topic,language,data) values ($1,$2,$3) on conflict (topic,language) do update set data=build_lessons.data returning id, data`, [body.topic, language, JSON.stringify(data)]);
      return { id: r.id, ...r.data };
    } }),
  route({ method: 'post', path: '/lessons/:id/complete', features: [11], summary: 'Mark lesson done (audio: POST /speech/speak)', sample: { ok: true },
    handler: async ({ deps, user, params }) => {
      const [l] = await deps.db.query('select id from build_lessons where id=$1', [params.id]);
      if (!l) throw notFound('Lesson');
      await deps.db.query('insert into build_lesson_done values ($1,$2) on conflict do nothing', [user.id, params.id]);
      return { ok: true };
    } }),
  route({ method: 'get', path: '/lessons/completed', features: [11], summary: 'Completed lesson ids', sample: [], handler: async ({ deps, user }) => deps.db.query('select lesson_id as "lessonId" from build_lesson_done where user_id=$1', [user.id]) }),
  route({ method: 'put', path: '/mentors/me', features: [12], summary: 'Offer to be a mentor (needs admin verification)', body: z.object({ name: z.string().min(2).max(80), skills: z.array(z.string().max(60)).min(1).max(20), languages: z.array(z.string().max(5)).min(1).max(10), bio: z.string().max(600).default('') }), sample: { verified: false },
    handler: async ({ deps, user, body }) => (await deps.db.query(`insert into build_mentors (user_id,name,skills,languages,bio) values ($1,$2,$3,$4,$5)
      on conflict (user_id) do update set name=excluded.name,skills=excluded.skills,languages=excluded.languages,bio=excluded.bio,verified=false returning verified`, [user.id, maskPersonalData(body.name), body.skills.map(maskPersonalData), body.languages, maskPersonalData(body.bio)]))[0] }),
  route({ method: 'get', path: '/admin/mentors', features: [12], auth: 'admin', summary: 'Mentors waiting for review', sample: [], handler: async ({ deps }) => deps.db.query('select * from build_mentors where not verified') }),
  route({ method: 'post', path: '/admin/mentors/:id', features: [12], auth: 'admin', summary: 'Verify or unverify a mentor', body: z.object({ verified: z.boolean() }), sample: { ok: true },
    handler: async ({ deps, params, body }) => { const r = await deps.db.query('update build_mentors set verified=$2 where id=$1 returning id', [params.id, body.verified]); if (!r.length) throw notFound('Mentor'); return { ok: true }; } }),
  route({ method: 'get', path: '/mentors/matches', features: [12], summary: 'Up to 3 verified mentors by skill and language', sample: [{ id: '00000000-0000-4000-8000-000000000007', name: 'Lakshmi', skills: ['food'], languages: ['kn'], bio: '', score: 3 }],
    handler: async ({ deps, user }) => {
      const p = await getDoc(deps.db, user.id, 'profile');
      const mentors = await deps.db.query('select id,name,skills,languages,bio from build_mentors where verified and user_id<>$1', [user.id]);
      return deps.ai.matchMentors(user.id, { skills: p?.skills ?? [], languages: [await userLanguage(deps.db, user.id)] }, mentors);
    } }),
  route({ method: 'post', path: '/mentors/:id/requests', features: [12], summary: 'Request or book a mentor', body: z.object({ message: z.string().min(2).max(500), preferredTime: z.string().datetime({ offset: true }).optional() }), sample: { id: '00000000-0000-4000-8000-000000000008', status: 'pending' },
    handler: async ({ deps, user, params, body }) => {
      const [m] = await deps.db.query<{ user_id: string }>('select user_id from build_mentors where id=$1 and verified and user_id<>$2', [params.id, user.id]);
      if (!m) throw notFound('Mentor');
      const [open] = await deps.db.query(`select 1 from build_mentor_requests where mentor_id=$1 and user_id=$2 and status='pending'`, [params.id, user.id]);
      if (open) throw new HttpError(409, 'conflict', 'You already have a request waiting');
      const [r] = await deps.db.query('insert into build_mentor_requests (mentor_id,user_id,message,preferred_time) values ($1,$2,$3,$4) returning id, status', [params.id, user.id, body.message, body.preferredTime ?? null]);
      await deps.db.query('insert into build_notifications (user_id,message) values ($1,$2)', [m.user_id, 'You have a new mentoring request']);
      return r;
    } }),
  route({ method: 'get', path: '/mentor-requests', features: [12], summary: 'Requests I sent or received', sample: [],
    handler: async ({ deps, user }) => deps.db.query(`select r.id,r.message,r.status,r.preferred_time,m.name as "mentorName", (m.user_id=$1) as "iAmMentor" from build_mentor_requests r join build_mentors m on m.id=r.mentor_id where r.user_id=$1 or m.user_id=$1`, [user.id]) }),
  route({ method: 'patch', path: '/mentor-requests/:id', features: [12], summary: 'Mentor accepts or declines', body: z.object({ status: z.enum(['accepted', 'declined']) }), sample: { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const r = await deps.db.query(`update build_mentor_requests r set status=$3 from build_mentors m where r.id=$1 and m.id=r.mentor_id and m.user_id=$2 and m.verified and r.status='pending' returning r.user_id`, [params.id, user.id, body.status]);
      if (!r.length) throw notFound('Request');
      await deps.db.query('insert into build_notifications (user_id,message) values ($1,$2)', [r[0].user_id, `Your mentoring request was ${body.status}`]);
      return { ok: true };
    } }),
  ...(['get', 'post'] as const).map(method => route({ method, path: '/mentor-requests/:id/messages', features: [12], summary: method === 'get' ? 'Read mentor chat (poll)' : 'Send a mentor chat message',
    body: method === 'post' ? z.object({ body: z.string().min(1).max(1000) }) : undefined, sample: method === 'get' ? [] : { ok: true },
    handler: async ({ deps, user, params, body }) => {
      const [r] = await deps.db.query(`select 1 from build_mentor_requests r join build_mentors m on m.id=r.mentor_id where r.id=$1 and r.status='accepted' and m.verified and (r.user_id=$2 or m.user_id=$2)`, [params.id, user.id]);
      if (!r) throw notFound('Chat');
      if (method === 'get') return deps.db.query('select id, body, created_at, (sender_id=$2) as mine from build_mentor_messages where request_id=$1 order by created_at limit 500', [params.id, user.id]);
      await deps.db.query('insert into build_mentor_messages (request_id,sender_id,body) values ($1,$2,$3)', [params.id, user.id, maskPersonalData(body.body)]);
      return { ok: true };
    } })),
];
