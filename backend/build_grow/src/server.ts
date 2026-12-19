import { postgresDb, type Db } from '../../shared/src/db.ts';
import { loadConfig } from './config.ts';
import { smsFrom, pushFrom, supabaseStorage, memoryStorage } from './providers.ts';
import { makeDeps } from './deps.ts';
import { createApp } from './app.ts';
import { runJobs } from './jobs.ts';

const config = loadConfig();
if (!config.stub && !config.databaseUrl) throw new Error('Set DATABASE_URL, or use STUB_MODE=true');
const db: Db = config.stub ? { query: async () => [] } : postgresDb(config.databaseUrl);
const storage = config.supabaseUrl && config.supabaseKey ? supabaseStorage(config.supabaseUrl, config.supabaseKey) : memoryStorage();
const push = pushFrom(config);
const deps = makeDeps(config, db, smsFrom(config), storage, undefined, fetch, push);
createApp(deps).listen(config.port, () => console.log(`Part 2 API on :${config.port}/api/build${config.stub ? ' (STUB MODE)' : ''}`));
if (!config.stub) setInterval(() => runJobs(db, push).catch(e => console.error('Jobs failed:', e.message)), 5 * 60_000).unref();
