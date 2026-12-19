import { query } from '../db.js';

export interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

/**
 * Stores a notification in find_notifications (Half A's own table).
 * Push delivery (Firebase Cloud Messaging) is not wired yet; Part 1 polls GET /notifications.
 */
export async function notify(n: NotifyInput): Promise<void> {
  await query(`INSERT INTO find_notifications (user_id, type, title, body, data) VALUES ($1,$2,$3,$4,$5)`, [
    n.userId,
    n.type,
    n.title,
    n.body ?? '',
    JSON.stringify(n.data ?? {}),
  ]);
}
