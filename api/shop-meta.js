import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '../src/config/site.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Vercel Serverless Function for dynamic /shop/:slug meta & OG tags for bots (Section 2.6).
 * Reads real seller records from Firestore REST API when FIREBASE_PROJECT_ID is configured;
 * returns 404 when a shop slug does not exist in Firestore.
 */
export default async function handler(req, res) {
  const url = new URL(req.url || '/', SITE_URL);
  const slug = url.searchParams.get('slug') || '';
  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (!projectId || !slug) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(`<!doctype html><html lang="en"><head>
      <meta charset="utf-8" />
      <title>${escapeHtml(SITE_NAME)}</title>
      <meta name="robots" content="noindex,nofollow" />
      <meta property="og:title" content="${escapeHtml(SITE_NAME)}" />
      <meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />
    </head><body></body></html>`);
    return;
  }

  try {
    const queryRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'sellers' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'slug' },
                op: 'EQUAL',
                value: { stringValue: slug },
              },
            },
            limit: 1,
          },
        }),
      }
    );
    const rows = await queryRes.json();
    const doc = Array.isArray(rows) ? rows.find((r) => r.document)?.document : null;

    if (!doc) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(404).send(`<!doctype html><html lang="en"><head>
        <meta charset="utf-8" />
        <title>This shop was not found | ${escapeHtml(SITE_NAME)}</title>
        <meta name="robots" content="noindex,nofollow" />
      </head><body><h1>This shop was not found</h1></body></html>`);
      return;
    }

    const fields = doc.fields || {};
    const shopName = fields.shopName?.stringValue || SITE_NAME;
    const story = fields.story?.stringValue || `${shopName} on ${SITE_NAME}`;
    const city = fields.city?.stringValue || '';
    const isDemo = Boolean(fields.isDemo?.booleanValue);
    const canonical = `${SITE_URL}/shop/${encodeURIComponent(slug)}`;
    const ogImg = `${SITE_URL}/api/shop-og?slug=${encodeURIComponent(slug)}`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(`<!doctype html><html lang="en"><head>
      <meta charset="utf-8" />
      <title>${escapeHtml(shopName)}${city ? ` — ${escapeHtml(city)}` : ''} | ${escapeHtml(SITE_NAME)}</title>
      <meta name="description" content="${escapeHtml(story.slice(0, 155))}" />
      <meta name="robots" content="${isDemo ? 'noindex,nofollow' : 'index,follow'}" />
      <link rel="canonical" href="${canonical}" />
      <meta property="og:title" content="${escapeHtml(shopName)} | ${escapeHtml(SITE_NAME)}" />
      <meta property="og:description" content="${escapeHtml(story.slice(0, 155))}" />
      <meta property="og:url" content="${canonical}" />
      <meta property="og:image" content="${ogImg}" />
      <meta name="twitter:card" content="summary_large_image" />
    </head><body><h1>${escapeHtml(shopName)}</h1><p>${escapeHtml(story)}</p></body></html>`);
  } catch {
    res.status(500).json({ error: 'Failed to load shop metadata' });
  }
}
