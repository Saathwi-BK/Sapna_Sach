import express, { Router, type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../../shared/src/auth.ts';
import { AiError, AiLimitError } from '../ai/functions.ts';
import { routes } from './routes/index.ts';
import { HttpError, sniff, type Deps, type Route } from './lib.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limit = (max: number, byUser = false) => rateLimit({
  windowMs: 60_000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false,
  ...(byUser ? { keyGenerator: (_q: Request, res: Response) => res.locals.user.id } : {}),
  message: { error: { code: 'too_many_requests', message: 'Please slow down' } },
});
// Routes that cost money (AI or SMS) get a tighter limit.
const costly = /draft|extract|generate|\/speech|assistant|coach\/tips|\/ads$|quiz$|start-plan|lessons$|next-step|social\/(text|posts$)|offers|read$|live-work$|translate|stories\/draft|cost-calculator$|nearby\/(places|search|summary)$/;

export function createApp(deps: Deps, list: Route[] = routes) {
  const app = express();
  app.disable('x-powered-by');
  if (deps.config.production) app.set('trust proxy', 1);
  app.use(helmet(), cors({ origin: deps.config.corsOrigins }), express.json({ limit: '200kb' }));
  app.get('/health', (_q, res) => void res.json({ ok: true, stub: deps.config.stub }));
  const api = Router();
  api.use(limit(240));
  const otpLimit = limit(10), aiLimit = limit(20, true);
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 20, fieldSize: 20_000 } }).single('file');

  for (const r of list) {
    const chain: express.RequestHandler[] = [];
    if (r.path.startsWith('/auth/')) chain.push(otpLimit);
    if (!deps.config.stub && r.auth !== 'none') chain.push(requireAuth(deps.config.jwtSecret, r.auth === 'admin' ? 'admin' : undefined));
    if (!deps.config.stub && r.auth !== 'none' && r.method !== 'get' && costly.test(r.path)) chain.push(aiLimit);
    if (r.upload && !deps.config.stub) chain.push(upload);
    api[r.method](r.path, ...chain, async (req: Request, res: Response) => {
      if (deps.config.stub) return void res.json({ data: r.sample, stub: true });
      const params = req.params as Record<string, string>;
      if (params.id && !UUID.test(params.id)) throw new HttpError(404, 'not_found', 'Item not found');
      if (r.upload) {
        if (!req.file && r.upload.required) throw new HttpError(400, 'bad_request', 'A file is needed (field name: file)');
        const type = req.file && sniff(req.file.buffer);
        if (req.file && (!type || !r.upload.kinds.includes(type.kind))) throw new HttpError(415, 'unsupported_file', 'This file type is not accepted');
      }
      let body: any = req.body ?? {};
      // Multipart forms send everything as text.
      if (req.file) body = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : v]));
      if (r.body) {
        const p = r.body.safeParse(body);
        if (!p.success) throw new HttpError(400, 'bad_request', p.error.issues.map(i => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '));
        body = p.data;
      }
      res.json({ data: await r.handler({ deps, user: res.locals.user, body, params, query: req.query, file: req.file }) ?? null });
    });
  }
  app.use('/api/build', api);
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const [status, code, message] =
      err instanceof HttpError ? [err.status, err.code, err.message]
      : err instanceof AiLimitError ? [429, 'ai_daily_limit', err.message]
      : err instanceof AiError ? [503, 'ai_unavailable', err.message]
      : err instanceof multer.MulterError ? [400, 'bad_upload', 'The file is too large or the upload is invalid']
      : err?.type === 'entity.parse.failed' ? [400, 'bad_request', 'Invalid JSON']
      : [500, 'server_error', 'Something went wrong'];
    if (status === 500) console.error(err?.message);
    res.status(status as number).json({ error: { code, message } });
  });
  return app;
}
