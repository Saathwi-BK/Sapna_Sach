import type { Db } from '../../shared/src/db.ts';

export async function runJobs(db: Db) {
  // Claim and notify in one statement so two servers do not send twice.
  await db.query(`with due as (update build_reminders set sent=true where not sent and due_at<=now() returning user_id, message)
    insert into build_notifications (user_id,message) select user_id,message from due`);
  await db.query(`insert into build_notifications (user_id,message)
    select d.user_id, 'Your weekly business tip is ready' from build_docs d where d.kind='coach_weekly' and d.data->>'enabled'='true'
    and not exists (select 1 from build_notifications n where n.user_id=d.user_id and n.message='Your weekly business tip is ready' and n.created_at > now() - interval '7 days')`);
  await db.query(`delete from build_sessions where expires_at<now()`);
  await db.query(`delete from build_otps where expires_at<now() and window_start < now() - interval '1 day'`);
}
