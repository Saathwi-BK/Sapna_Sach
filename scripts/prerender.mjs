import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import en from '../src/locales/en.json' with { type: 'json' };
import {
  DEFAULT_OG_IMAGE,
  FOUNDING_YEAR,
  SITE_NAME,
  SITE_URL,
  SOCIAL_URLS,
  SUPPORT_EMAIL,
} from '../src/config/site.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const orgSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  ...(SUPPORT_EMAIL ? { email: SUPPORT_EMAIL } : {}),
  ...(FOUNDING_YEAR ? { foundingDate: FOUNDING_YEAR } : {}),
  ...(SOCIAL_URLS.length > 0 ? { sameAs: SOCIAL_URLS } : {}),
};

const webSiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: ['en', 'hi', 'ta', 'bn'],
};

const webAppSchema = (description) => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE_NAME,
  url: SITE_URL,
  description,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
});

const breadcrumbSchema = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: item.name,
    item: `${SITE_URL}${item.path}`,
  })),
});

const PUBLIC_ROUTES = [
  {
    path: '/',
    outFile: 'index.html',
    title: en['seo.welcomeTitle'],
    description: en['seo.welcomeDesc'],
    h1: en['app.name'],
    bodyHtml: `<p>${escapeHtml(en['app.tagline'])}</p><p>${escapeHtml(en['seo.welcomeDesc'])}</p><nav><a href="/how-it-works">${escapeHtml(en['footer.howItWorks'])}</a> | <a href="/shops">${escapeHtml(en['footer.shops'])}</a> | <a href="/start/sites">${escapeHtml(en['footer.sites'])}</a> | <a href="/about">${escapeHtml(en['footer.about'])}</a></nav>`,
    schemas: [orgSchema, webSiteSchema, webAppSchema(en['seo.welcomeDesc'])],
  },
  {
    path: '/home',
    outFile: 'home/index.html',
    title: en['seo.homeTitle'],
    description: en['seo.homeDesc'],
    h1: en['app.name'],
    bodyHtml: `<p>${escapeHtml(en['seo.homeDesc'])}</p><nav><a href="/start">${escapeHtml(en['start.title'])}</a> | <a href="/match">${escapeHtml(en['match.title'])}</a> | <a href="/shops">${escapeHtml(en['footer.shops'])}</a></nav>`,
    schemas: [orgSchema, webSiteSchema, webAppSchema(en['seo.homeDesc'])],
  },
  {
    path: '/about',
    outFile: 'about/index.html',
    title: en['seo.aboutTitle'],
    description: en['seo.aboutDesc'],
    h1: en['footer.about'],
    bodyHtml: `<p>${escapeHtml(en['public.aboutIntro'])}</p><nav><a href="/how-it-works">${escapeHtml(en['footer.howItWorks'])}</a> | <a href="/shops">${escapeHtml(en['footer.shops'])}</a> | <a href="/start/sites">${escapeHtml(en['footer.sites'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.about'], path: '/about' },
      ]),
    ],
  },
  {
    path: '/how-it-works',
    outFile: 'how-it-works/index.html',
    title: en['seo.howTitle'],
    description: en['seo.howDesc'],
    h1: en['footer.howItWorks'],
    bodyHtml: `<p>${escapeHtml(en['public.howStep1'])}</p><p>${escapeHtml(en['public.howStep2'])}</p><p>${escapeHtml(en['public.howStep3'])}</p><nav><a href="/start">${escapeHtml(en['start.title'])}</a> | <a href="/shops">${escapeHtml(en['footer.shops'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      webAppSchema(en['seo.howDesc']),
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.howItWorks'], path: '/how-it-works' },
      ]),
    ],
  },
  {
    path: '/shops',
    outFile: 'shops/index.html',
    title: en['seo.shopsTitle'],
    description: en['seo.shopsDesc'],
    h1: en['footer.shops'],
    bodyHtml: `<p>${escapeHtml(en['seo.shopsDesc'])}</p><nav><a href="/match">${escapeHtml(en['match.title'])}</a> | <a href="/market">${escapeHtml(en['market.title'])}</a> | <a href="/how-it-works">${escapeHtml(en['footer.howItWorks'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.shops'], path: '/shops' },
      ]),
    ],
  },
  {
    path: '/start',
    outFile: 'start/index.html',
    title: en['seo.startTitle'],
    description: en['seo.startDesc'],
    h1: en['start.title'],
    bodyHtml: `<p>${escapeHtml(en['seo.startDesc'])}</p><nav><a href="/start/sites">${escapeHtml(en['footer.sites'])}</a> | <a href="/how-it-works">${escapeHtml(en['footer.howItWorks'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.start'], path: '/start' },
      ]),
    ],
  },
  {
    path: '/start/sites',
    outFile: 'start/sites/index.html',
    title: en['seo.sitesTitle'],
    description: en['seo.sitesDesc'],
    h1: en['sites.title'],
    bodyHtml: `<p>${escapeHtml(en['seo.sitesDesc'])}</p><nav><a href="/start">${escapeHtml(en['start.title'])}</a> | <a href="/about">${escapeHtml(en['footer.about'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.start'], path: '/start' },
        { name: en['breadcrumbs.sites'], path: '/start/sites' },
      ]),
    ],
  },
  {
    path: '/match',
    outFile: 'match/index.html',
    title: en['seo.matchTitle'],
    description: en['seo.matchDesc'],
    h1: en['match.title'],
    bodyHtml: `<p>${escapeHtml(en['seo.matchDesc'])}</p><nav><a href="/shops">${escapeHtml(en['footer.shops'])}</a> | <a href="/market">${escapeHtml(en['market.title'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.match'], path: '/match' },
      ]),
    ],
  },
  {
    path: '/market',
    outFile: 'market/index.html',
    title: en['seo.marketTitle'],
    description: en['seo.marketDesc'],
    h1: en['market.title'],
    bodyHtml: `<p>${escapeHtml(en['seo.marketDesc'])}</p><nav><a href="/shops">${escapeHtml(en['footer.shops'])}</a> | <a href="/match">${escapeHtml(en['match.title'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.market'], path: '/market' },
      ]),
    ],
  },
  {
    path: '/privacy',
    outFile: 'privacy/index.html',
    title: en['seo.privacyTitle'],
    description: en['seo.privacyDesc'],
    h1: en['footer.privacy'],
    bodyHtml: `<p>${escapeHtml(en['public.privacyBody'])}</p><nav><a href="/terms">${escapeHtml(en['footer.terms'])}</a> | <a href="/about">${escapeHtml(en['footer.about'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.privacy'], path: '/privacy' },
      ]),
    ],
  },
  {
    path: '/terms',
    outFile: 'terms/index.html',
    title: en['seo.termsTitle'],
    description: en['seo.termsDesc'],
    h1: en['footer.terms'],
    bodyHtml: `<p>${escapeHtml(en['public.termsBody'])}</p><nav><a href="/privacy">${escapeHtml(en['footer.privacy'])}</a> | <a href="/start/sites">${escapeHtml(en['footer.sites'])}</a></nav>`,
    schemas: [
      orgSchema,
      webSiteSchema,
      breadcrumbSchema([
        { name: en['breadcrumbs.home'], path: '/home' },
        { name: en['breadcrumbs.terms'], path: '/terms' },
      ]),
    ],
  },
  {
    path: '/404',
    outFile: '404.html',
    title: en['seo.notFoundTitle'],
    description: en['seo.notFoundDesc'],
    noindex: true,
    h1: en['notFound.heading'],
    bodyHtml: `<p>${escapeHtml(en['notFound.body'])}</p><nav><a href="/home">${escapeHtml(en['notFound.goHome'])}</a> | <a href="/shops">${escapeHtml(en['footer.shops'])}</a></nav>`,
    schemas: [],
  },
];

for (const route of PUBLIC_ROUTES) {
  const canonicalUrl = `${SITE_URL}${route.path}`;
  const jsonLdTags = route.schemas
    .map((s) => `<script type="application/ld+json" data-sapne-seo="true">${JSON.stringify(s)}</script>`)
    .join('\n    ');

  const ogTags = route.noindex
    ? ''
    : `
    <meta property="og:title" content="${escapeHtml(route.title)}" />
    <meta property="og:description" content="${escapeHtml(route.description)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
    <meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(route.title)}" />
    <meta property="og:locale" content="en_IN" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(route.title)}" />
    <meta name="twitter:description" content="${escapeHtml(route.description)}" />
    <meta name="twitter:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`;

  const headBlock = `
    <meta name="robots" content="${route.noindex ? 'noindex,nofollow' : 'index,follow'}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />${ogTags}
    ${jsonLdTags}
  `;

  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(route.title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?content="[\s\S]*?"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(route.description)}" />`
    )
    .replace('</head>', `${headBlock}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      `<div id="root"><main style="max-width:480px;margin:0 auto;padding:16px"><h1>${escapeHtml(route.h1)}</h1>${route.bodyHtml}</main></div>`
    );

  const outPath = path.join(distDir, route.outFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

console.log(`Prerendered ${PUBLIC_ROUTES.length} public/404 HTML routes into dist/.`);
