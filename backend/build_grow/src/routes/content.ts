// Features 41, 64 (speech and UI text), 66
import { z } from 'zod';
import { maskPersonalData } from '../../ai/mask.ts';
import { signAccessToken } from '../../../shared/src/auth.ts';
import { LANGUAGE_CODES } from '../../ai/functions.ts';
import { route, bad, notFound, HttpError, sniff, consent, userLanguage, type Deps } from '../lib.ts';
import type { AuthUser } from '../../../shared/src/auth.ts';

// Part 3's contract (branch part3-half-b-deal, 18 Dec): POST {text, fromLang, toLang}
// -> {ok, data: "<translated text>", confidence, error, language}. On failure ok is false and
// data is the ORIGINAL text, so ok must be checked or English would be saved as a translation.
export async function translateViaPart3(deps: Deps, user: AuthUser, text: string, toLang: string): Promise<string> {
  const r = await deps.fetch(deps.config.translateUrl, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${signAccessToken(user, deps.config.jwtSecret)}` },
    body: JSON.stringify({ text, fromLang: 'en', toLang }), signal: AbortSignal.timeout(15_000) });
  const out: any = r.ok ? await r.json().catch(() => null) : null;
  if (out?.ok !== true || typeof out.data !== 'string' || !out.data.trim()) throw new HttpError(502, 'translate_failed', 'Translation failed');
  return out.data;
}

const key = z.string().regex(/^[\w.-]{1,100}$/);

export const contentRoutes = [
  route({ method: 'post', path: '/speech/transcribe', features: [3, 64, 66], summary: 'Speech to text for ALL voice input (audio is not stored)', upload: { kinds: ['audio', 'video'], required: true }, body: z.object({ language: z.enum(LANGUAGE_CODES).optional() }),
    sample: { text: 'I make pickles at home.', language: 'en', aiGuess: true, label: 'AI guess, please check', sample: true },
    handler: async ({ deps, user, body, file }) => {
      const t = sniff(file!.buffer)!;
      // A .webm or .mp4 recording from the browser is audio in a video container.
      return deps.ai.transcribeSpeech(user.id, { mime: t.mime.replace(/^video\//, 'audio/'), data: file!.buffer }, body.language ?? await userLanguage(deps.db, user.id));
    } }),
  route({ method: 'post', path: '/speech/speak', features: [11, 64], summary: 'Text to speech for read aloud (base64 audio)', body: z.object({ text: z.string().min(1).max(3000) }), sample: { mime: 'audio/wav', audioBase64: '', sample: true },
    handler: async ({ deps, user, body }) => {
      const a = await deps.ai.speakText(user.id, maskPersonalData(body.text));
      return { mime: a.mime, audioBase64: a.data.toString('base64'), sample: a.sample };
    } }),
  route({ method: 'get', path: '/ui-texts/:language', features: [64], auth: 'none', summary: 'Stored UI strings', sample: { 'home.title': 'Home' },
    handler: async ({ deps, params }) => Object.fromEntries((await deps.db.query('select key,value from build_ui_texts where language=$1', [params.language])).map((r: any) => [r.key, r.value])) }),
  route({ method: 'put', path: '/admin/ui-texts/:language', features: [64], auth: 'admin', summary: 'Save UI strings', body: z.object({ texts: z.record(key, z.string().max(1000)) }), sample: { saved: 1 },
    handler: async ({ deps, params, body }) => {
      if (!LANGUAGE_CODES.includes(params.language)) throw notFound('Language');
      for (const [k, v] of Object.entries(body.texts)) await deps.db.query('insert into build_ui_texts values ($1,$2,$3) on conflict (language,key) do update set value=excluded.value', [params.language, k, v]);
      return { saved: Object.keys(body.texts).length };
    } }),
  route({ method: 'post', path: '/admin/ui-texts/:language/translate', features: [64], auth: 'admin', summary: 'Fill missing strings using Part 3 POST /api/trade/deal/translate', sample: { saved: 10 },
    handler: async ({ deps, params, user }) => {
      if (!deps.config.translateUrl) throw new HttpError(503, 'not_configured', 'Part 3 translate endpoint is not set');
      if (!LANGUAGE_CODES.includes(params.language) || params.language === 'en') throw notFound('Language');
      const rows = await deps.db.query<{ key: string; value: string }>(`select e.key, e.value from build_ui_texts e where e.language='en' and not exists
        (select 1 from build_ui_texts t where t.language=$1 and t.key=e.key) limit 50`, [params.language]);
      for (const row of rows) {
        const text = await translateViaPart3(deps, user, row.value, params.language);
        await deps.db.query('insert into build_ui_texts values ($1,$2,$3) on conflict do nothing', [params.language, row.key, text]);
      }
      return { saved: rows.length };
    } }),
  route({ method: 'post', path: '/stories/draft', features: [41], summary: 'Draft a spotlight story from my own words (needs consent)', body: z.object({ text: z.string().min(10).max(3000), consentToDraft: z.literal(true) }), sample: { title: 'My journey', story: '', aiGuess: true, label: 'AI guess, please check', sample: true },
    handler: async ({ deps, user, body }) => { await consent(deps.db, user.id, 'story_draft', true); return deps.ai.generateStory(user.id, { text: body.text, language: await userLanguage(deps.db, user.id) }); } }),
  route({ method: 'post', path: '/stories', features: [41], summary: 'Submit story for approval (needs consent to publish)', body: z.object({ title: z.string().min(2).max(100), body: z.string().min(10).max(3000), consentToPublish: z.literal(true) }), sample: { id: '00000000-0000-4000-8000-000000000013', approved: false },
    handler: async ({ deps, user, body }) => {
      await consent(deps.db, user.id, 'story_publish', true);
      return (await deps.db.query('insert into build_stories (user_id,title,body,consented_at) values ($1,$2,$3,now()) returning id, approved', [user.id, maskPersonalData(body.title), maskPersonalData(body.body)]))[0];
    } }),
  route({ method: 'delete', path: '/stories/:id', features: [41, 70], summary: 'Withdraw my story', sample: { ok: true },
    handler: async ({ deps, user, params }) => { const r = await deps.db.query('delete from build_stories where id=$1 and user_id=$2 returning id', [params.id, user.id]); if (!r.length) throw notFound('Story'); await consent(deps.db, user.id, 'story_publish', false); return { ok: true }; } }),
  route({ method: 'get', path: '/spotlight', features: [41], auth: 'none', summary: 'Approved stories', sample: [], handler: async ({ deps }) => deps.db.query('select id,title,body from build_stories where approved order by consented_at desc limit 20') }),
  route({ method: 'get', path: '/admin/stories', features: [41], auth: 'admin', summary: 'Stories waiting for approval', sample: [], handler: async ({ deps }) => deps.db.query('select id,title,body from build_stories where not approved') }),
  route({ method: 'post', path: '/admin/stories/:id', features: [41], auth: 'admin', summary: 'Approve or hide a story', body: z.object({ approved: z.boolean() }), sample: { ok: true },
    handler: async ({ deps, params, body }) => { const r = await deps.db.query('update build_stories set approved=$2 where id=$1 returning id', [params.id, body.approved]); if (!r.length) throw notFound('Story'); return { ok: true }; } }),
];
