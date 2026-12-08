// Applies shared then Part 2 migrations once each, inside a transaction.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = fileURLToPath(new URL('../../', import.meta.url));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL');
await client.connect();
await client.query('create table if not exists build_migrations (name text primary key); alter table build_migrations enable row level security');
for (const dir of ['shared/migrations', 'build_grow/migrations']) {
  for (const f of readdirSync(root + dir).filter(f => f.endsWith('.sql')).sort()) {
    const name = `${dir}/${f}`;
    if ((await client.query('select 1 from build_migrations where name=$1', [name])).rowCount) continue;
    await client.query('begin');
    try {
      await client.query(readFileSync(root + name, 'utf8'));
      await client.query('insert into build_migrations values ($1)', [name]);
      await client.query('commit');
      console.log('Applied', name);
    } catch (e) { await client.query('rollback'); throw e; }
  }
}
await client.end();
