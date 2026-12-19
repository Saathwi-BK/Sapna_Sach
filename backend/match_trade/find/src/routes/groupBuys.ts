import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../auth.js';
import { maskPersonalData } from '../ai/index.js';
import { query, queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { approx, lat, limitParam, lng, pointSql, radiusKm } from '../services/geo.js';
import { findCandidates } from '../services/matching.js';
import { notify } from '../services/notify.js';

export const groupBuysRouter = Router();

const createBody = z.object({
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(40),
  targetQty: z.number().int().min(2).max(100_000),
  qty: z.number().int().min(1).max(100_000).default(1), // organiser's own share
  deadline: z.string().datetime(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusM: z.number().int().min(300).max(20_000).default(3000),
});

// No payments are handled anywhere here (feature 71): the group only collects people and quantities.
groupBuysRouter.post(
  '/group-buys',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = createBody.parse(req.body);
    if (new Date(b.deadline).getTime() <= Date.now()) throw new HttpError(400, 'deadline_must_be_in_future');
    const g = await queryOne<{ id: string }>(
      `INSERT INTO find_group_buys (organiser_id, title, category, target_qty, deadline, geog, radius_m)
       VALUES ($1,$2,$3,$4,$5, ${pointSql('$6', '$7')}, $8) RETURNING id`,
      [user.id, maskPersonalData(b.title).text, b.category, b.targetQty, b.deadline, approx(b.lat), approx(b.lng), b.radiusM],
    );
    if (!g) throw new HttpError(500, 'could_not_create_group');
    await query(`INSERT INTO find_group_buy_members (group_id, user_id, qty) VALUES ($1,$2,$3)`, [g.id, user.id, b.qty]);
    // Suggest nearby sellers that could take a pooled order.
    const sellers = (await findCandidates(b.lat, b.lng, b.radiusM, { excludeOwner: user.id, limit: 100 }))
      .filter((c) => c.category === b.category)
      .slice(0, 3)
      .map((c) => ({ shopId: c.shopId, name: c.name, approxDistanceM: Math.round(c.distanceM / 100) * 100 }));
    res.status(201).json({ group: { id: g.id, targetQty: b.targetQty, joinedQty: b.qty, status: 'open' }, suggestedSellers: sellers, aiGenerated: true });
  }),
);

groupBuysRouter.post(
  '/group-buys/:id/join',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const b = z.object({ qty: z.number().int().min(1).max(100_000).default(1) }).parse(req.body ?? {});
    const g = await queryOne<{ status: string; deadline: Date; target_qty: number; organiser_id: string; title: string }>(
      `SELECT status, deadline, target_qty, organiser_id, title FROM find_group_buys WHERE id = $1`,
      [id],
    );
    if (!g) throw new HttpError(404, 'not_found');
    if (g.status !== 'open' || g.deadline.getTime() <= Date.now()) throw new HttpError(409, 'group_not_open');
    await query(
      `INSERT INTO find_group_buy_members (group_id, user_id, qty) VALUES ($1,$2,$3)
       ON CONFLICT (group_id, user_id) DO UPDATE SET qty = EXCLUDED.qty`,
      [id, user.id, b.qty],
    );
    const total = (await queryOne<{ total: string }>(`SELECT coalesce(sum(qty),0) AS total FROM find_group_buy_members WHERE group_id = $1`, [id]))?.total;
    const joinedQty = Number(total ?? 0);
    const ready = joinedQty >= g.target_qty;
    if (ready) {
      const upd = await queryOne(`UPDATE find_group_buys SET status = 'ready' WHERE id = $1 AND status = 'open' RETURNING id`, [id]);
      if (upd) await notify({ userId: g.organiser_id, type: 'group_ready', title: `Your group "${g.title}" reached its target`, data: { groupId: id } });
    }
    res.json({ group: { id, joinedQty, targetQty: g.target_qty, status: ready ? 'ready' : 'open' } });
  }),
);

groupBuysRouter.get(
  '/group-buys',
  asyncHandler(async (req, res) => {
    currentUser(req);
    const q = z.object({ lat, lng, radiusKm, category: z.string().optional(), limit: limitParam(30, 20) }).parse(req.query);
    const rows = await query(
      `SELECT g.id, g.title, g.category, g.target_qty AS "targetQty", g.deadline,
              (SELECT coalesce(sum(qty),0) FROM find_group_buy_members m WHERE m.group_id = g.id)::int AS "joinedQty"
         FROM find_group_buys g
        WHERE g.status = 'open' AND g.deadline > now() AND ST_DWithin(g.geog, ${pointSql('$1', '$2')}, $3) AND ($4::text IS NULL OR g.category = $4)
        ORDER BY g.deadline LIMIT $5`,
      [q.lat, q.lng, q.radiusKm * 1000, q.category ?? null, q.limit],
    );
    res.json({ groups: rows });
  }),
);
