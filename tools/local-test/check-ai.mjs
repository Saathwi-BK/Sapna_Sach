// npm run check-ai
// Asks Google which Gemini models your key can use, with and without Google Search,
// and tells you which model to put in backend/.env. It never prints the key.
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const envFile = join(ROOT, 'backend', '.env');
const env = {};
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
}
const key = env.GEMINI_API_KEY;
if (!key) {
  console.log('No GEMINI_API_KEY found in backend/.env. Add the line GEMINI_API_KEY=your-key and save.');
  process.exit(1);
}
console.log(`Key found (${key.length} characters). Asking Google…\n`);

const API = 'https://generativelanguage.googleapis.com/v1beta';
const headers = { 'content-type': 'application/json', 'x-goog-api-key': key };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function why(r) {
  try {
    const j = await r.json();
    const e = j.error ?? {};
    const v = (e.details ?? []).flatMap((d) => d.violations ?? [])[0] ?? {};
    const reason = (e.details ?? []).find((d) => d.reason)?.reason;
    const zero = /limit:\s*0\b/.test(e.message ?? '') || String(v.quotaValue ?? '') === '0';
    return [reason || e.status, v.quotaId, zero ? 'free limit is 0' : ''].filter(Boolean).join(' · ');
  } catch { return ''; }
}

// 1. Is the key valid, and which models does it list?
const list = await fetch(`${API}/models?pageSize=200`, { headers });
if (!list.ok) {
  console.log(`Google refused the key: ${list.status} ${await why(list)}`);
  console.log('Copy the key again from aistudio.google.com (API keys) into backend/.env.');
  process.exit(1);
}
const names = ((await list.json()).models ?? [])
  .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
  .map((m) => m.name.replace('models/', ''));
console.log(`Your key is valid. It lists ${names.length} models.\n`);

// 2. Try the models the app uses, plus a few common "flash" ones the key lists.
const wanted = [env.GEMINI_MODEL || 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
const extra = names.filter((n) => /flash/.test(n) && !/tts|image|audio|live|embedding|thinking/.test(n)).slice(-4);
const models = [...new Set([...wanted, ...extra])].slice(0, 9);

async function tryModel(model, withSearch) {
  const body = { contents: [{ role: 'user', parts: [{ text: withSearch ? 'Name one festival in Bengaluru.' : 'Say OK.' }] }] };
  if (withSearch) body.tools = [{ google_search: {} }];
  const r = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers, body: JSON.stringify(body) });
  return r.ok ? 'OK' : `${r.status} ${await why(r)}`;
}

const rows = [];
for (const m of models) {
  const plain = await tryModel(m, false);
  await wait(1500);
  const search = plain === 'OK' ? await tryModel(m, true) : '(skipped)';
  await wait(1500);
  rows.push({ model: m, 'AI only': plain, 'AI + Google Search': search });
}
console.table(rows);

const good = rows.find((r) => r['AI + Google Search'] === 'OK');
const aiOnly = rows.find((r) => r['AI only'] === 'OK');
if (good) {
  console.log(`\nGoogle Search works with: ${good.model}`);
  console.log(`Put this line in backend/.env, save, and restart npm run local:\n  GEMINI_MODEL=${good.model}`);
} else if (aiOnly) {
  console.log(`\nAI works (for example ${aiOnly.model}), but Google Search did not work with any model.`);
  console.log('If the reason says "free limit is 0", this key has no free Google Search. Turn on billing for the key in');
  console.log('aistudio.google.com, or the app keeps using Wikipedia for internet search.');
  console.log(`To make the other AI features work now, put this line in backend/.env:\n  GEMINI_MODEL=${aiOnly.model}`);
} else {
  console.log('\nNo model answered. If the reason says 429 per minute, wait one minute and run this again.');
}
