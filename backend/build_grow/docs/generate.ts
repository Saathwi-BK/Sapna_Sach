// npm run docs : rebuilds API.md from the route list, so it cannot drift from the code.
import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import { routes } from '../src/routes/index.ts';

let md = `# Part 2 API (Build and Grow)

Generated from code. Do not edit by hand.

- Base path: \`/api/build\`. Signed-in routes need \`Authorization: Bearer <accessToken>\`.
- Success: \`{ "data": ... }\`. Failure: \`{ "error": { "code", "message" } }\`.
- Uploads: multipart form, file field \`file\`, max 8 MB.
- AI results have \`aiGuess\`, \`label\` and \`sample\`. Show the label and ask the user to confirm. \`sample: true\` means fake text.
- Run with \`STUB_MODE=true\` to get exactly the samples below, with no keys, database or sign-in. Stub mode does not check input.
`;
for (const r of routes) {
  md += `\n## ${r.method.toUpperCase()} ${r.path}\n\n${r.summary}\n\nAccess: ${r.auth} · Features: ${r.features.join(', ')}\n`;
  if (r.upload) md += `\nFile: ${r.upload.kinds.join('/')} (${r.upload.required ? 'required' : 'optional'})\n`;
  if (r.body) md += `\nBody:\n\`\`\`json\n${JSON.stringify(z.toJSONSchema(r.body, { io: 'input', unrepresentable: 'any' }), (k, v) => k === '$schema' || k === 'pattern' ? undefined : v)}\n\`\`\`\n`;
  md += `\nSample \`data\`:\n\`\`\`json\n${JSON.stringify(r.sample)}\n\`\`\`\n`;
}
writeFileSync(new URL('./API.md', import.meta.url), md);
console.log(routes.length, 'routes;', 'features:', [...new Set(routes.flatMap(r => r.features))].sort((a, b) => a - b).join(','));
