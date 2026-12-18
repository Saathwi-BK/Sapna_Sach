import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL } from '../src/config/site.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');

const PUBLIC_PATHS = [
  '/',
  '/home',
  '/about',
  '/how-it-works',
  '/shops',
  '/start',
  '/start/sites',
  '/match',
  '/market',
  '/privacy',
  '/terms',
];

async function fetchPublishedShopSlugs() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) return [];
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/sellers?pageSize=200`
    );
    if (!res.ok) return [];
    const json = await res.json();
    const docs = Array.isArray(json.documents) ? json.documents : [];
    const entries = [];
    for (const doc of docs) {
      const f = doc.fields || {};
      const isDemo = Boolean(f.isDemo?.booleanValue);
      const slug = f.slug?.stringValue;
      if (!isDemo && slug) {
        entries.push({
          loc: `/shop/${slug}`,
          lastmod: doc.updateTime ? String(doc.updateTime).slice(0, 10) : null,
        });
      }
    }
    return entries;
  } catch {
    return [];
  }
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function main() {
  const shopEntries = await fetchPublishedShopSlugs();
  const urls = [
    ...PUBLIC_PATHS.map((p) => ({ loc: p, lastmod: null })),
    ...shopEntries,
  ];

  const xmlItems = urls
    .map((u) => {
      const full = `${SITE_URL}${u.loc}`;
      const lastmodTag = u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(full)}</loc>${lastmodTag}\n  </url>`;
    })
    .join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlItems}\n</urlset>\n`;

  // Basic XML well-formedness check
  if (!sitemapXml.startsWith('<?xml') || !sitemapXml.includes('<urlset') || !sitemapXml.includes('</urlset>')) {
    throw new Error('Generated sitemap.xml is malformed');
  }

  const robotsTxt = `User-agent: *\nAllow: /\nDisallow: /me\nDisallow: /chat\nDisallow: /orders\nDisallow: /review\nDisallow: /onboarding\nDisallow: /settings\nDisallow: /helper\nDisallow: /api\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;

  const llmsTxt = `# Sapne Sach\n\nSapne Sach is a voice-first micro-business progressive web app that helps people turn everyday skills—such as baking, tailoring, weaving, pickle making, carpentry, and local services—into a small business and connect with nearby buyers and suppliers in English, Hindi, Tamil, and Bengali.\n\n## Public Pages\n\n- [Home](${SITE_URL}/): Language selection, accessibility toggle, and quick entry into Sapne Sach.\n- [How It Works](${SITE_URL}/how-it-works): Overview of the skill-to-first-customer workflow.\n- [About Sapne Sach](${SITE_URL}/about): Mission, voice-first support, and honest AI principles.\n- [Local Shops Directory](${SITE_URL}/shops): Browse home and small local sellers.\n- [Start My Business](${SITE_URL}/start): Guided quiz, area scan map, and 8-step start plan.\n- [Trusted Sites and Schemes](${SITE_URL}/start/sites): Checked official Indian government registration and selling portals.\n- [Talk to Find](${SITE_URL}/match): Voice-first matching with nearby sellers and suppliers.\n- [Market](${SITE_URL}/market): Local For Sale listings, Wanted buyer needs, and own-price offers.\n- [Privacy Policy](${SITE_URL}/privacy): How user data and phone numbers are protected.\n- [Terms of Use](${SITE_URL}/terms): Honest AI disclosure and marketplace terms.\n- [Sitemap](${SITE_URL}/sitemap.xml): XML sitemap of indexable public routes.\n`;

  for (const dir of [publicDir, distDir]) {
    if (fs.existsSync(dir)) {
      fs.writeFileSync(path.join(dir, 'sitemap.xml'), sitemapXml, 'utf8');
      fs.writeFileSync(path.join(dir, 'robots.txt'), robotsTxt, 'utf8');
      fs.writeFileSync(path.join(dir, 'llms.txt'), llmsTxt, 'utf8');
    }
  }
  console.log(`Generated sitemap.xml (${urls.length} URLs), robots.txt, and llms.txt.`);
}

main();
