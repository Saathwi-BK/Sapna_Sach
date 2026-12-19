// Features 39 badges, 50 phone, 51 live work proof, 52 business proof, 53 optional ID check
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import type { Db } from '../../../shared/src/db.ts';
import { route, bad, notFound, HttpError, saveFile, sniff, sha256, consent } from '../lib.ts';
import { checkRegistrationNumber } from '../regnumbers.ts';

// PROPOSED level rule (agree with Part 3). Layers count in order:
// 0 none, 1 phone, 2 + live work, 3 + business proof, 4 + government ID.
const LAYERS = [
  { type: 'phone', label: 'Phone number verified' },
  { type: 'live_work', label: 'Work photo or video reviewed' },
  { type: 'business', label: 'Business registration checked' },
  { type: 'gov_id', label: 'Government ID checked' },
];

export async function refreshShopBadges(db: Db, userId: string) {
  const rows = await db.query<{ type: string; at: string }>(
    `select type, max(reviewed_at) as at from build_verifications where user_id=$1 and status='verified' group by type
     union all select 'phone', phone_verified_at from build_users where id=$1 and phone_verified_at is not null`, [userId]);
  const badges = LAYERS.flatMap(l => rows.filter(r => r.type === l.type).map(r => ({ type: l.type, label: l.label, verifiedAt: new Date(r.at).toISOString() })));
  let level = 0;
  while (level < LAYERS.length && badges.some(b => b.type === LAYERS[level].type)) level++;
  await db.query(`update shops set badges=$2, "verificationLevel"=$3 where "ownerId"=$1 and status<>'deleted'`, [userId, JSON.stringify(badges), level]);
  return { verificationLevel: level, badges };
}

const docType = z.enum(['gst', 'udyam', 'fssai', 'licence']);
const sample = { id: '00000000-0000-4000-8000-000000000010', status: 'pending', message: 'A person will review this' };

export const trustRoutes = [
  route({ method: 'get', path: '/verification', features: [39, 50], summary: 'My badges and verification requests', sample: { verificationLevel: 1, badges: [{ type: 'phone', label: 'Phone number verified', verifiedAt: '2026-12-01T00:00:00.000Z' }], requests: [] },
    handler: async ({ deps, user }) => ({
      ...(await refreshShopBadges(deps.db, user.id)),
      requests: await deps.db.query('select id, type, status, created_at from build_verifications where user_id=$1 order by created_at desc', [user.id]),
    }) }),
  route({ method: 'post', path: '/verification/live-work/challenge', features: [51], summary: 'Get a code to show or write in the live photo (10 min)', sample: { code: '4821', expiresInSeconds: 600 },
    handler: async ({ deps, user }) => {
      const code = String(randomInt(1000, 10000));
      await deps.db.query(`insert into build_challenges (user_id,code,expires_at) values ($1,$2, now()+interval '10 minutes')
        on conflict (user_id) do update set code=excluded.code, expires_at=excluded.expires_at`, [user.id, code]);
      return { code, expiresInSeconds: 600 };
    } }),
  route({ method: 'post', path: '/verification/live-work', features: [51], summary: 'Upload in-app camera proof; goes to human review', upload: { kinds: ['image', 'video'], required: true },
    body: z.object({ code: z.string().max(10), claimedWork: z.string().min(2).max(300) }), sample,
    handler: async ({ deps, user, body, file }) => {
      const [c] = await deps.db.query('delete from build_challenges where user_id=$1 and code=$2 and expires_at>now() returning code', [user.id, body.code]);
      if (!c) throw bad('The code is wrong or expired. Get a new one.');
      const t = sniff(file!.buffer)!;
      const [copy] = await deps.db.query('select 1 from build_files where sha256=$1 and user_id<>$2 limit 1', [sha256(file!.buffer), user.id]);
      const flags: string[] = copy ? ['same_file_used_by_another_account'] : [];
      let aiCheck: object | null = null;
      if (t.kind === 'image') {
        try {
          const r = await deps.ai.checkImageAuthenticity(user.id, { mime: t.mime, data: file!.buffer }, body.claimedWork);
          aiCheck = r;
          if (r.looksStockOrCopied) flags.push('ai_suspects_copied_image');
          if (!r.relevant) flags.push('ai_unsure_of_relevance');
        } catch { flags.push('ai_check_failed'); }
      } else flags.push('video_not_ai_checked');
      const f = await saveFile(deps, user.id, 'live_work', file!.buffer, t.mime, t.ext, false);
      const [v] = await deps.db.query(`insert into build_verifications (user_id,type,status,details,file_id) values ($1,'live_work','pending',$2,$3) returning id, status`,
        [user.id, JSON.stringify({ claimedWork: body.claimedWork, code: body.code, flags, aiCheck }), f.id]);
      return { ...v, message: 'A person will review this' };
    } }),
  route({ method: 'post', path: '/verification/business/read', features: [52], summary: 'OCR a GST/Udyam/FSSAI/licence photo into a draft (not saved)', upload: { kinds: ['image', 'pdf'], required: true },
    body: z.object({ docType }), sample: { registrationNumber: 'SAMPLE-123', businessName: 'Home Pickles', validUntil: null, aiGuess: true, label: 'AI guess, please check', sample: true, numberCheck: { checked: false, valid: true, normalised: 'SAMPLE-123', reason: 'Sample' } },
    handler: async ({ deps, user, body, file }) => {
      const t = sniff(file!.buffer)!;
      const r = await deps.ai.readDocument(user.id, { mime: t.mime, data: file!.buffer }, body.docType);
      return { ...r, numberCheck: r.registrationNumber ? checkRegistrationNumber(body.docType, r.registrationNumber) : null };
    } }),
  route({ method: 'post', path: '/verification/business/check-number', features: [52], summary: 'Free offline format check (GST also checks its last digit). Does not prove registration',
    body: z.object({ docType, registrationNumber: z.string().min(1).max(40) }), sample: { checked: true, valid: true, normalised: '27AAPFU0939F1ZV', reason: 'Format and check digit are correct' },
    handler: async ({ body }) => checkRegistrationNumber(body.docType, body.registrationNumber) }),
  route({ method: 'post', path: '/verification/business', features: [52], summary: 'Submit confirmed details and document for review', upload: { kinds: ['image', 'pdf'], required: true },
    body: z.object({ docType, registrationNumber: z.string().min(4).max(40), businessName: z.string().min(2).max(120) }), sample,
    handler: async ({ deps, user, body, file }) => {
      const numberCheck = checkRegistrationNumber(body.docType, body.registrationNumber);
      if (!numberCheck.valid) throw bad(numberCheck.reason);
      const t = sniff(file!.buffer)!;
      const f = await saveFile(deps, user.id, 'business_proof', file!.buffer, t.mime, t.ext, false);
      const [v] = await deps.db.query(`insert into build_verifications (user_id,type,status,details,file_id) values ($1,'business','pending',$2,$3) returning id, status`,
        [user.id, JSON.stringify({ ...body, registrationNumber: numberCheck.normalised, numberCheck }), f.id]);
      return { ...v, message: 'A person will check this on the government portal' };
    } }),
  route({ method: 'post', path: '/verification/id', features: [53], summary: 'Optional ID check. Returns 503 until a licensed provider is added', body: z.object({ consent: z.literal(true) }), sample: { available: false, message: 'ID check is not available yet' },
    handler: async ({ deps, user }) => {
      await consent(deps.db, user.id, 'government_id_check', true);
      throw new HttpError(503, 'not_configured', 'ID check is not available yet');
    } }),
  route({ method: 'get', path: '/admin/verifications', features: [39, 51, 52], auth: 'admin', summary: 'Review queue with short-lived file links', sample: [],
    handler: async ({ deps }) => {
      const rows = await deps.db.query(`select v.id, v.user_id, v.type, v.status, v.details, v.created_at, f.path from build_verifications v
        left join build_files f on f.id=v.file_id where v.status='pending' order by v.created_at limit 100`);
      return Promise.all(rows.map(async ({ path, ...r }) => ({ ...r, fileUrl: path ? await deps.storage.url(path, false) : null })));
    } }),
  route({ method: 'post', path: '/admin/verifications/:id', features: [39, 51, 52], auth: 'admin', summary: 'Approve or reject', body: z.object({ approve: z.boolean() }), sample: { verificationLevel: 2, badges: [] },
    handler: async ({ deps, params, body }) => {
      const [v] = await deps.db.query<{ user_id: string }>(`update build_verifications set status=$2, reviewed_at=now() where id=$1 and status='pending' returning user_id`,
        [params.id, body.approve ? 'verified' : 'rejected']);
      if (!v) throw notFound('Pending request');
      return refreshShopBadges(deps.db, v.user_id);
    } }),
];
