// Web Push sign-up (features 10, 14, 34 reminders) and the daily AI limit view for admins.
import { z } from 'zod';
import { route, bad, consent } from '../lib.ts';
import { isPushEndpoint } from '../providers.ts';

const subscription = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export const notifyRoutes = [
  route({ method: 'get', path: '/push/public-key', features: [10, 14, 34], auth: 'none', summary: 'VAPID public key for PushManager.subscribe (null = push is off)', sample: { enabled: false, publicKey: null },
    handler: async ({ deps }) => ({ enabled: deps.push.enabled, publicKey: deps.push.publicKey }) }),
  route({ method: 'post', path: '/push/subscribe', features: [10, 14, 34, 70], summary: 'Save this browser\'s push subscription (send PushSubscription.toJSON())', body: subscription, sample: { ok: true },
    handler: async ({ deps, user, body }) => {
      if (!deps.push.enabled) throw bad('Push notifications are not turned on for this server');
      if (!isPushEndpoint(body.endpoint)) throw bad('This push service is not supported');
      await deps.db.query(`insert into build_push_subscriptions (user_id,endpoint,p256dh,auth) values ($1,$2,$3,$4)
        on conflict (endpoint) do update set user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth`, [user.id, body.endpoint, body.keys.p256dh, body.keys.auth]);
      await consent(deps.db, user.id, 'push_notifications', true);
      return { ok: true };
    } }),
  route({ method: 'delete', path: '/push/subscribe', features: [10, 14, 34, 70], summary: 'Stop push on this browser', body: z.object({ endpoint: z.string().max(1000) }), sample: { ok: true },
    handler: async ({ deps, user, body }) => {
      await deps.db.query('delete from build_push_subscriptions where user_id=$1 and endpoint=$2', [user.id, body.endpoint]);
      await consent(deps.db, user.id, 'push_notifications', false);
      return { ok: true };
    } }),
  route({ method: 'get', path: '/admin/ai-usage', features: [69], auth: 'admin', summary: 'Paid AI calls in the last 24 hours against the daily limits', sample: { last24h: 12, failed: 1, limitTotal: 1500, limitPerUser: 40, byAction: [{ action: 'generateAd', n: 5 }] },
    handler: async ({ deps }) => {
      const [t] = await deps.db.query<{ n: number; failed: number }>(`select count(*)::int as n, count(*) filter (where not ok)::int as failed from build_ai_logs where not sample and created_at > now() - interval '24 hours'`);
      const byAction = await deps.db.query(`select action, count(*)::int as n from build_ai_logs where not sample and created_at > now() - interval '24 hours' group by action order by n desc`);
      return { last24h: t.n, failed: t.failed, limitTotal: deps.config.aiDailyTotal, limitPerUser: deps.config.aiDailyPerUser, byAction };
    } }),
];
