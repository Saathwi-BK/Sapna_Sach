import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '../src');

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (/\.(jsx?|tsx?)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const failures = [];
for (const file of walk(srcDir)) {
  const content = fs.readFileSync(file, 'utf8');
  const imgRegex = /<img\b([^>]*)>/gs;
  let match;
  while ((match = imgRegex.exec(content)) !== null) {
    const attrs = match[1];
    if (!/\balt\s*=/.test(attrs)) {
      const line = content.slice(0, match.index).split('\n').length;
      failures.push(`${path.relative(srcDir, file)}:${line} <img> is missing alt attribute`);
    }
  }
}

if (failures.length > 0) {
  console.error('Alt attribute check failed:\n' + failures.join('\n'));
  process.exit(1);
}

console.log('Alt attribute check passed: all <img> tags in src/ have alt attributes.');
