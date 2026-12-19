import { query } from '../db.js';
import { notify } from '../services/notify.js';

/**
 * New business launch alerts (feature 45): tells people with a saved alert about
 * shops opened in the last 30 days near them. find_launch_log prevents repeats.
 */
export async function runLaunchAlerts(): Promise<number> {
  const rows = await query<{ shop_id: string; name: string; category: string; alert_id: string; user_id: string }>(
    `SELECT s.id AS shop_id, s.name, s.category, a.id AS alert_id, a.user_id
       FROM find_shops s
       JOIN find_shop_locations l ON l.shop_id = s.id
       JOIN find_alerts a ON a.active AND a.geog IS NOT NULL
                         AND (a.category IS NULL OR a.category = s.category)
                         AND ST_DWithin(a.geog, l.geog, a.radius_m)
      WHERE s.kind = 'retail' AND s.created_at > now() - interval '30 days'
        AND a.user_id <> s.owner_id
        AND NOT EXISTS (SELECT 1 FROM find_launch_log g WHERE g.shop_id = s.id AND g.alert_id = a.id)
        AND (a.category IS NOT NULL OR cardinality(a.keywords) = 0)
      LIMIT 500`,
  );
  for (const r of rows) {
    await query(`INSERT INTO find_launch_log (shop_id, alert_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [r.shop_id, r.alert_id]);
    await notify({ userId: r.user_id, type: 'new_business', title: `New ${r.category} shop nearby: ${r.name}`, data: { shopId: r.shop_id } });
  }
  return rows.length;
}

/** Marks group buys past their deadline as expired. */
export async function expireGroupBuys(): Promise<void> {
  await query(`UPDATE find_group_buys SET status = 'expired' WHERE status = 'open' AND deadline <= now()`);
}
