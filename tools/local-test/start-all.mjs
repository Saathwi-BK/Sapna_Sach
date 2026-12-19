// One command to test the whole app on this computer:
//   npm run local          (from the project folder)
//
// Starts, in this order:
//   1. a local test database (PostgreSQL + PostGIS, kept in tools/local-test/.data)
//   2. the tables of Part 2, Half B and Half A (only the first time), plus Half A's sample shops
//   3. Part 2 (port 4000), Half A (port 4100), Half B (port 3000)
//   4. the app (http://localhost:5173)
// Press Ctrl + C once to stop everything. Accounts you create stay until you delete .data.
//
// It never uses your real Supabase database. If backend/.env has a GEMINI_API_KEY, the AI
// features use it; otherwise they fall back to simple rules. Phone codes are not sent by SMS:
// they are printed in this window.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, statSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startOneAtATime } from './one-at-a-time.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const BACKEND = join(ROOT, 'backend');
const FIND = join(BACKEND, 'match_trade', 'find');
const DEAL = join(BACKEND, 'match_trade', 'deal');
const DATA = join(HERE, '.data');
// LOCAL_PORT_SHIFT=10 moves every port up by 10 (to run a second copy next to the first).
const SHIFT = Number(process.env.LOCAL_PORT_SHIFT || 0);
const P = { build: 4000 + SHIFT, find: 4100 + SHIFT, deal: 3000 + SHIFT, app: 5173 + SHIFT };
const DB_PORT = 55432 + SHIFT * 2;
const DB_URL = `postgres://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`;
const isWin = process.platform === 'win32';

const say = (msg) => console.log(`\x1b[36m[start]\x1b[0m ${msg}`);
const fail = (msg) => {
  console.error(`\x1b[31m[start] ${msg}\x1b[0m`);
  process.exit(1);
};

function run(cmd, args, cwd, env = {}) {
  const r = spawnSync([cmd, ...args].join(' '), { cwd, env: { ...process.env, ...env }, stdio: 'inherit', shell: true });
  if (r.status !== 0) fail(`"${cmd} ${args.join(' ')}" failed in ${cwd}`);
}

// Same, but without blocking: the test database runs inside this process and must keep answering.
function runAsync(cmd, args, cwd, env = {}) {
  return new Promise((resolve) => {
    const c = spawn([cmd, ...args].join(' '), { cwd, env: { ...process.env, ...env }, stdio: 'inherit', shell: true });
    c.on('exit', (code) => (code === 0 ? resolve() : fail(`"${cmd} ${args.join(' ')}" failed in ${cwd}`)));
  });
}

// ---- 1. Install what is missing (first run only) ----
for (const [name, dir] of [['app', ROOT], ['Part 2', BACKEND], ['Half A', FIND], ['Half B', DEAL], ['test database', HERE]]) {
  if (!existsSync(join(dir, 'node_modules'))) {
    say(`Installing ${name} (first time only, takes a minute)…`);
    run('npm', ['install', '--no-audit', '--no-fund'], dir);
  }
}
// Half B's database client must be generated from its schema. npm install leaves only a placeholder
// ("@prisma/client did not initialize yet"), so check for the real generated copy of the schema and
// generate again whenever the schema is newer (for example after git pull).
{
  const generated = join(DEAL, 'node_modules', '.prisma', 'client', 'schema.prisma');
  const source = join(DEAL, 'prisma', 'schema.prisma');
  if (!existsSync(generated) || statSync(source).mtimeMs > statSync(generated).mtimeMs) {
    console.log('[start] Preparing Half B database client (prisma generate)…');
    run('npx', ['prisma', 'generate'], DEAL);
  }
}

// ---- Secrets for this computer only (made once, kept in .data) ----
mkdirSync(DATA, { recursive: true });
const secretFile = join(DATA, 'secrets.json');
if (!existsSync(secretFile)) {
  writeFileSync(secretFile, JSON.stringify({ jwt: randomBytes(32).toString('hex'), otp: randomBytes(32).toString('hex') }));
}
const secrets = JSON.parse(readFileSync(secretFile, 'utf8'));

// Only the AI keys are taken from backend/.env, never its database or storage settings.
const ai = {};
const dotenv = process.env.LOCAL_ENV_FILE || join(BACKEND, '.env'); // LOCAL_ENV_FILE: use another copy's .env
if (existsSync(dotenv)) {
  for (const line of readFileSync(dotenv, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(GEMINI_API_KEY|GEMINI_MODEL|ANTHROPIC_API_KEY)\s*=\s*(.*)\s*$/);
    if (m && m[2]) ai[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
// Say plainly whether the real AI (and Google search) is on. Never print the key itself.
say(ai.GEMINI_API_KEY
  ? 'Gemini key found in backend/.env: AI help and Google internet search are ON.'
  : 'No GEMINI_API_KEY in backend/.env: AI shows samples, internet search uses Wikipedia.');

const common = {
  NODE_ENV: 'development',
  AUTH_JWT_SECRET: secrets.jwt,
  CORS_ORIGINS: `http://localhost:${P.app}`,
  ...ai,
};

// ---- 2. Local test database ----
say('Starting the local test database…');
const { PGlite } = await import('@electric-sql/pglite');
const { postgis } = await import('@electric-sql/pglite-postgis');
const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
const db = await PGlite.create({ dataDir: join(DATA, 'db'), extensions: { postgis, pgcrypto } });
await db.exec('CREATE EXTENSION IF NOT EXISTS postgis; CREATE TABLE IF NOT EXISTS local_test_steps (name text primary key);');
// The database listens inside; the servers connect through a proxy that lets one talk at a time.
const dbServer = new PGLiteSocketServer({ db, port: DB_PORT + 1, host: '127.0.0.1', maxConnections: 60 });
let proxy;
try {
  await dbServer.start();
  proxy = await startOneAtATime({ listenPort: DB_PORT, targetPort: DB_PORT + 1 });
} catch {
  fail(`Port ${DB_PORT} or ${DB_PORT + 1} is busy. Is another copy of this already running? Close it and try again.`);
}

const done = async (name) => (await db.query('select 1 from local_test_steps where name = $1', [name])).rows.length > 0;
const mark = (name) => db.query('insert into local_test_steps values ($1) on conflict do nothing', [name]);

// ---- 3. Tables: Part 2, then Half B, then Half A (order matters) ----
say('Setting up tables…');
await runAsync('npx', ['tsx', 'build_grow/src/migrate.ts'], BACKEND, { ...common, DATABASE_URL: DB_URL });
for (const m of ['20261218212000_init', '20261219080000_enable_rls', '20261219120000_offer_need_link']) {
  if (await done(`deal:${m}`)) continue;
  await db.exec(readFileSync(join(DEAL, 'prisma', 'migrations', m, 'migration.sql'), 'utf8'));
  await mark(`deal:${m}`);
}
await runAsync('npm', ['run', 'migrate'], FIND, { ...common, DATABASE_URL: DB_URL });
if (!(await done('find:seed'))) {
  say('Adding sample shops near Bengaluru (first time only)…');
  await runAsync('npm', ['run', 'seed'], FIND, { ...common, DATABASE_URL: DB_URL });
  await mark('find:seed');
}

// ---- 4. The three servers and the app ----
const children = [];
function start(label, color, cmd, args, cwd, env) {
  const child = spawn([cmd, ...args].join(' '), { cwd, env: { ...process.env, ...env }, shell: true });
  const tag = `\x1b[${color}m[${label}]\x1b[0m `;
  const print = (buf) => {
    for (const line of buf.toString().split(/\r?\n/)) {
      if (!line.trim()) continue;
      // Make phone codes easy to spot.
      if (line.includes('DEV SMS')) console.log(`\n\x1b[43m\x1b[30m PHONE CODE \x1b[0m ${tag}${line}\n`);
      else console.log(tag + line);
    }
  };
  child.stdout.on('data', print);
  child.stderr.on('data', print);
  child.on('exit', (code) => code && console.log(`${tag}stopped (code ${code})`));
  children.push(child);
}

start('Part 2', '35', 'npx', ['tsx', 'build_grow/src/server.ts'], BACKEND, {
  ...common, PORT: String(P.build), DATABASE_URL: DB_URL, OTP_SECRET: secrets.otp,
  SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', SMS_PROVIDER: 'console',
      SHOW_DEV_CODES: 'true', // phone codes also appear on the sign-in screen (local test only)
});
start('Half A', '32', 'npx', ['tsx', 'src/server.ts'], FIND, { ...common, PORT: String(P.find), DATABASE_URL: DB_URL });
start('Half B', '33', 'npx', ['tsx', 'src/server.ts'], DEAL, {
  ...common, PORT: String(P.deal), USE_SHARED_TABLES: 'true',
  DATABASE_URL: `${DB_URL}?pgbouncer=true&connection_limit=5`,
});
start('App', '34', 'npx', ['vite', '--port', String(P.app), '--strictPort'], ROOT, { BUILD_API_PORT: String(P.build), FIND_API_PORT: String(P.find), DEAL_API_PORT: String(P.deal) });

setTimeout(() => {
  console.log(`\n\x1b[42m\x1b[30m READY \x1b[0m Open http://localhost:${P.app} in your browser.`);
  console.log('        Phone codes appear here as PHONE CODE. Press Ctrl + C to stop everything.\n');
}, 8000);

// ---- Stop everything with one Ctrl + C ----
let stopping = false;
async function stopAll() {
  if (stopping) return;
  stopping = true;
  say('Stopping…');
  for (const c of children) {
    if (isWin) spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGTERM');
  }
  proxy?.close();
  await dbServer.stop().catch(() => {});
  await db.close().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
