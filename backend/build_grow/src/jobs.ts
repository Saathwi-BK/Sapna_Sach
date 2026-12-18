import type { Db } from '../../shared/src/db.ts';
import { noPush, type Push, type PushSubscription } from './providers.ts';

export async function runJobs(db: Db, push: Push = noPush) {
  // Claim and notify in one statement so two servers do not send twice.
  await db.query(`with due as (update build_reminders set sent=true where not sent and due_at<=now() returning user_id, message)
    insert into build_notifications (user_id,message) select user_id,message from due`);
  await db.query(`insert into build_notifications (user_id,message)
    select d.user_id, 'Your weekly business tip is ready' from build_docs d where d.kind='coach_weekly' and d.data->>'enabled'='true'
    and not exists (select 1 from build_notifications n where n.user_id=d.user_id and n.message='Your weekly business tip is ready' and n.created_at > now() - interval '7 days')`);
  await sendPushes(db, push);
  await db.query(`delete from build_sessions where expires_at<now()`);
  await db.query(`delete from build_otps where expires_at<now() and window_start < now() - interval '1 day'`);
}

// Claims new notifications, then sends each one to the user's browsers. The in-app list still has them,
// so a failed push loses nothing. Messages are fixed app texts with no personal data.
export async function sendPushes(db: Db, push: Push) {
  // Without push keys, mark them done so turning push on later does not send a backlog.
  if (!push.enabled) { await db.query('update build_notifications set pushed=true where not pushed'); return 0; }
  const claimed = await db.query<{ user_id: string; message: string }>(`update build_notifications set pushed=true
    where id in (select id from build_notifications where not pushed order by created_at limit 200) returning user_id, message`);
  let sent = 0;
  for (const n of claimed) {
    const subs = await db.query<PushSubscription & { id: string }>('select id, endpoint, p256dh, auth from build_push_subscriptions where user_id=$1', [n.user_id]);
    for (const s of subs) {
      const r = await push.send(s, { title: 'Sapna Sach', body: n.message, url: '/notifications' });
      if (r === 'ok') sent++;
      if (r === 'gone') await db.query('delete from build_push_subscriptions where id=$1', [s.id]);
    }
  }
  return sent;
}
