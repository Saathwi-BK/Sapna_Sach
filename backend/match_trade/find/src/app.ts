import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { requireAuth } from './auth.js';
import { config } from './config.js';
import { errorHandler } from './http.js';
import { bundlesRouter } from './routes/bundles.js';
import { customOrdersRouter } from './routes/customOrders.js';
import { groupBuysRouter } from './routes/groupBuys.js';
import { listingsRouter } from './routes/listings.js';
import { nearbyRouter } from './routes/nearby.js';
import { needsRouter } from './routes/needs.js';
import { personalRouter } from './routes/personal.js';
import { talkRouter } from './routes/talk.js';
import { sellerUserIds } from './sellerIds.js';
import { stubRouter } from './stubs.js';

export const BASE = '/api/trade/find';

export function buildApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

  app.get(`${BASE}/health`, (_req, res) => {
    res.json({ ok: true, half: 'A: find', stubMode: config.stubMode });
  });

  if (config.stubMode) {
    app.use(BASE, stubRouter());
  } else {
    const api = express.Router();
    api.use(requireAuth);
    api.use(sellerUserIds);
    api.use(needsRouter, talkRouter, listingsRouter, nearbyRouter, bundlesRouter, customOrdersRouter, groupBuysRouter, personalRouter);
    app.use(BASE, api);
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });
  app.use(errorHandler);
  return app;
}
