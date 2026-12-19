import { SITE_NAME } from '../src/config/site.js';

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Dynamic per-shop OG card SVG fallback (Section 5.2).
 */
export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://localhost');
  const slug = url.searchParams.get('slug') || 'shop';
  const name = url.searchParams.get('name') || slug.replace(/-/g, ' ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#FFF8EC"/>
    <rect width="1200" height="160" fill="#F59E0B"/>
    <text x="72" y="102" font-family="sans-serif" font-size="52" font-weight="800" fill="#1E1B4B">${escapeXml(SITE_NAME)}</text>
    <text x="72" y="310" font-family="sans-serif" font-size="60" font-weight="700" fill="#1E1B4B">${escapeXml(name.slice(0, 32))}</text>
    <text x="72" y="390" font-family="sans-serif" font-size="32" fill="#3730A3">Your skill. Your dream. Your business.</text>
  </svg>`;

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(svg);
}
