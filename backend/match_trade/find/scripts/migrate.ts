import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { closeDb, query } from '../src/db.js';

// Runs the .sql files once each, in order. Add --dev to first run dev/ (local stand-ins for
// Part 2's shops table and Half B's deal_deals table). Never use --dev outside local development.
const dev = process.argv.includes('--dev');
const dirs = dev ? ['dev', 'migrations'] : ['migrations'];

await query(`CREATE TABLE IF NOT EXISTS find_schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
for (const dir of dirs) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const name = `${dir}/${file}`;
    if ((await query(`SELECT 1 FROM find_schema_migrations WHERE name = $1`, [name])).length) continue;
    await query(readFileSync(join(dir, file), 'utf8'));
    await query(`INSERT INTO find_schema_migrations (name) VALUES ($1)`, [name]);
    console.log('applied', name);
  }
}
await closeDb();
