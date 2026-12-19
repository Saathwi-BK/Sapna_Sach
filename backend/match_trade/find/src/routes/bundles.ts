import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../auth.js';
import { maskPersonalData, scoreMatches, splitEventRequest } from '../ai/index.js';
import { queryOne } from '../db.js';
import { HttpError, asyncHandler } from '../http.js';
import { findCandidates, publicMatch } from '../services/matching.js';

export const bundlesRouter = Router();

const body = z.object({
  text: z.string().min(5).max(1000),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  budget: z.number().positive().max(100_000_000).optional(),
});

/** Event bundle builder (feature 20): split the event into needs, match sellers per part, combine an estimate. */
bundlesRouter.post(
  '/event-bundles',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = body.parse(req.body);
    const text = maskPersonalData(b.text).text;
    const plan = splitEventRequest(text);
    const budget = b.budget ?? plan.budget;
    const candidates = await findCandidates(b.lat, b.lng, 8000, { excludeOwner: user.id });

    let estimateTotal = 0;
    let anyGuess = false;
    const parts = plan.parts.map((p) => {
      const share = budget ? Math.round(budget * p.share) : null;
      const matches = scoreMatches(
        { category: p.category, budget: share, language: 'en', occasion: plan.eventType, details: text },
        candidates,
        { radiusM: 8000, limit: 2 },
      );
      // Estimate for the part: cheapest matched seller's starting price, else the budget share (a guess).
      const known = matches.map((m) => m.candidate.priceMin).filter((v): v is number => v !== null);
      const estimate = known.length ? Math.min(...known) : share;
      const isGuess = !known.length;
      if (estimate !== null) estimateTotal += estimate;
      if (isGuess) anyGuess = true;
      return { category: p.category, label: p.label, budgetShare: share, estimate, estimateIsGuess: isGuess, matches: matches.map(publicMatch) };
    });

    const quote = {
      estimatedTotal: estimateTotal,
      withinBudget: budget ? estimateTotal <= budget : null,
      note: anyGuess
        ? 'Some parts have no priced listings yet, so those use your budget share as a guess. Ask sellers for real quotes.'
        : 'Based on each seller\'s lowest listed price. Final prices are agreed with the sellers.',
      aiGenerated: true,
    };
    const row = await queryOne<{ id: string }>(
      `INSERT INTO find_event_bundles (buyer_id, event_text, event_type, guests, event_date, budget, parts, quote)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [user.id, text, plan.eventType, plan.guests, plan.eventDate, budget ?? null, JSON.stringify(parts), JSON.stringify(quote)],
    );
    res.status(201).json({ bundle: { id: row?.id, eventType: plan.eventType, guests: plan.guests, eventDate: plan.eventDate, budget: budget ?? null, parts, quote } });
  }),
);

bundlesRouter.get(
  '/event-bundles/:id',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const row = await queryOne(`SELECT id, event_text AS "eventText", event_type AS "eventType", guests, event_date AS "eventDate", budget, parts, quote, created_at AS "createdAt" FROM find_event_bundles WHERE id = $1 AND buyer_id = $2`, [id, user.id]);
    if (!row) throw new HttpError(404, 'not_found');
    res.json({ bundle: row });
  }),
);

