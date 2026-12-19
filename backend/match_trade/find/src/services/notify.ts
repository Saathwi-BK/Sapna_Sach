import { query } from '../db.js';

export interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Stores a notification in find_notifications (Half A's own list, GET /notifications), and hands
 * it to Part 2's single push system: a row in build_notifications is sent as a Web Push by Part 2
 * to every browser the user turned push on for (agreed 18 Dec: one push system for the app).
 * If Part 2's table is not there (local development) the app still works; only push is skipped.
 */
export async function notify(n: NotifyInput): Promise<void> {
  await query(`INSERT INTO find_notifications (user_id, type, title, body, data) VALUES ($1,$2,$3,$4,$5)`, [
    n.userId,
    n.type,
    n.title,
    n.body ?? '',
    JSON.stringify(n.data ?? {}),
  ]);
  if (!UUID.test(n.userId)) return;
  try {
    const message = n.body ? `${n.title}: ${n.body}` : n.title;
    await query(`INSERT INTO build_notifications (user_id, message) VALUES ($1, $2)`, [n.userId, message.slice(0, 500)]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    // 42P01 no such table (Part 2 not set up), 23503 user is not a Part 2 user.
    if (code !== '42P01' && code !== '23503') console.error('Push hand-off to Part 2 failed:', code ?? e);
  }
}
