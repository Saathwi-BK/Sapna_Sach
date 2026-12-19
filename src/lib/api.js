/**
 * One client for the three backends:
 *   Part 2  Build and Grow  /api/build        (responses: { data } or { error: { code, message } })
 *   Half A  Find            /api/trade/find   (responses: plain JSON or { error: 'code' })
 *   Half B  Deal            /api/trade/deal   (responses: plain JSON or { error, message })
 *
 * Live mode is ON by default: people create a real account or sign in (Part 2). There is no
 * pretend sign-in. Only VITE_DEMO_MODE=true turns live mode off (sample data, for design work).
 * When run with `npm run dev`, vite.config.js forwards the three paths to the local backends.
 *
 * Sign-in is Part 2's: its access token (HS256, issuer sapna-sach, 1 hour) is accepted by all
 * three backends. The refresh token is single use; a 401 triggers one refresh and one retry.
 */

const env = import.meta.env || {};
const BASES = {
  build: env.VITE_BUILD_API_URL || '/api/build',
  find: env.VITE_FIND_API_URL || '/api/trade/find',
  deal: env.VITE_DEAL_API_URL || '/api/trade/deal',
};

export const LIVE = env.VITE_DEMO_MODE !== 'true';

const TOKENS_KEY = 'ss_tokens_v1';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || `Request failed (${status})`);
    this.status = status;
    this.code = code;
  }
}

function readTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveTokens(t) {
  if (!t) localStorage.removeItem(TOKENS_KEY);
  else
    localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken, userId: t.user?.id ?? t.userId })
    );
}

export function hasSession() {
  return Boolean(readTokens()?.accessToken);
}

export function sessionUserId() {
  return readTokens()?.userId ?? null;
}

let refreshing = null;
async function refreshTokens() {
  const t = readTokens();
  if (!t?.refreshToken) return false;
  refreshing ||= (async () => {
    try {
      const res = await fetch(`${BASES.build}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: t.refreshToken }),
      });
      if (!res.ok) {
        saveTokens(null);
        return false;
      }
      saveTokens((await res.json()).data);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

function newKey() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function toError(status, body) {
  if (body && typeof body === 'object') {
    const e = body.error;
    if (e && typeof e === 'object') return new ApiError(status, e.code, e.message); // Part 2
    if (typeof e === 'string') return new ApiError(status, e, body.message || friendly(e)); // Half A / B
  }
  return new ApiError(status, 'http_error', status >= 500 ? 'The server had a problem. Please try again.' : undefined);
}

function friendly(code) {
  return String(code).replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

/**
 * @param {'build'|'find'|'deal'} service
 * @param {string} path  e.g. '/needs'
 * @param {{ method?: string, body?: unknown, form?: FormData, auth?: boolean, timeoutMs?: number }} [opts]
 */
export async function request(service, path, opts = {}, retried = false) {
  const { method = 'GET', body, form, auth = true, timeoutMs = 30000 } = opts;
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const tokens = readTokens();
  if (auth && tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;
  // Half B makes every create safe to retry with an Idempotency-Key.
  if (service === 'deal' && method !== 'GET') headers['Idempotency-Key'] = opts.idempotencyKey || newKey();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${BASES[service]}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new ApiError(0, 'network', e?.name === 'AbortError' ? 'This is taking too long. Please try again.' : 'No connection. Please check your internet.');
  } finally {
    clearTimeout(timer);
  }

  // A proxy or host answering for a backend that is not running.
  if ([500, 502, 503, 504].includes(res.status) && !(res.headers.get('content-type') || '').includes('json')) {
    throw new ApiError(res.status, 'server_down', 'The server is not reachable right now. Please try again in a moment.');
  }

  if (res.status === 401 && auth && !retried && (await refreshTokens())) {
    return request(service, path, { ...opts, idempotencyKey: headers['Idempotency-Key'] }, true);
  }
  if (res.status === 204) return null;
  const json = await res.json().catch(() => null);
  if (!res.ok) throw toError(res.status, json);
  return service === 'build' && json && 'data' in json ? json.data : json;
}

const verbs = (service) => ({
  get: (path, o) => request(service, path, { ...o, method: 'GET' }),
  post: (path, body, o) => request(service, path, { ...o, method: 'POST', body }),
  put: (path, body, o) => request(service, path, { ...o, method: 'PUT', body }),
  patch: (path, body, o) => request(service, path, { ...o, method: 'PATCH', body }),
  del: (path, body, o) => request(service, path, { ...o, method: 'DELETE', body }),
  upload: (path, form, o) => request(service, path, { ...o, method: 'POST', form }),
});

export const build = verbs('build');
export const find = verbs('find');
export const deal = verbs('deal');

// ---- Sign-in (Part 2) ----
export async function requestOtp(phone) {
  return build.post('/auth/otp/request', { phone }, { auth: false });
}
export async function verifyOtp(phone, code) {
  const t = await build.post('/auth/otp/verify', { phone, code }, { auth: false });
  saveTokens(t);
  return t;
}
export async function emailSignIn(email, password) {
  const t = await build.post('/auth/email/signin', { email, password }, { auth: false });
  saveTokens(t);
  return t;
}
export async function emailSignUp(email, password, name) {
  const t = await build.post('/auth/email/signup', { email, password, name }, { auth: false });
  saveTokens(t);
  return t;
}
export async function signOutLive() {
  const t = readTokens();
  try {
    if (t?.refreshToken) await build.post('/auth/logout', { refreshToken: t.refreshToken });
  } catch {
    // signing out locally is enough
  }
  saveTokens(null);
}

/** Every place that needs a position uses this; falls back to the city centre the app shows. */
export function currentPosition(fallback = { lat: 12.9716, lng: 77.5946 }) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(fallback);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(fallback),
      { maximumAge: 600000, timeout: 5000 }
    );
  });
}
