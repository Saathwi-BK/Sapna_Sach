import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../auth.js';
import { clarifyingQuestion, extractNeed } from '../ai/index.js';
import { asyncHandler } from '../http.js';
import { createNeed } from './needs.js';

export const talkRouter = Router();

const body = z.object({
  text: z.string().min(3).max(1000), // Part 1 sends text; voice is converted by Part 2's speech endpoint first
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** Talk to find (feature 18): text -> structured need -> best 2-3 sellers. */
talkRouter.post(
  '/talk-to-find',
  asyncHandler(async (req, res) => {
    const user = currentUser(req);
    const b = body.parse(req.body);
    const extracted = await extractNeed(b.text);
    const question = clarifyingQuestion(extracted);
    if (extracted.category === 'other') {
      // Too vague to match: ask one question instead of guessing.
      res.json({ extraction: extracted, clarifyingQuestion: question, need: null, matches: [] });
      return;
    }
    const result = await createNeed(user.id, { text: b.text, lat: b.lat, lng: b.lng });
    res.status(201).json({ ...result, clarifyingQuestion: question });
  }),
);
