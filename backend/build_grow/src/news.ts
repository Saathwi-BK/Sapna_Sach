// Free, current events for "Search the internet": Google News' public RSS feed (no key, no account).
// It returns recent news headlines with links and dates, e.g. "Bengaluru Jatre to begin on December 4".
// We show the headline, the newspaper, the date and a link to the article; nothing is invented.
import { wikiQueries } from './wiki.ts';

const UA = 'SapneSach/1.0 (small business helper app)';
const cache = new Map<string, { at: number; value: NewsResult[] }>();
const HOUR = 3600_000;
const EVENT_WORDS = '(fair OR mela OR exhibition OR expo OR festival OR habba OR utsav OR jatre OR santhe OR carnival OR "flea market" OR "food fest")';
// Keep only headlines that name an event (drops property, traffic and job news).
const EVENT_RE = /\b(fair|mela|exhibition|expo|festival|fest|habba|utsav|utsava|jatre|jatra|santhe|carnival|flea market|bazaar|parishe|(flower|trade|food|craft|book|art) show)\b/i;

export type NewsResult = { title: string; url: string; snippet: string; kind: 'news'; source: string; date: string };

function decode(s: string) {
  return s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#0*39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

/** Searches to try: the place with the user's topic words first, then the place with event words. */
export function newsQueries(question: string, area: string): string[] {
  const [first] = wikiQueries(question, area);
  const place = area.trim() || first?.split(' ')[0] || 'India';
  const out: string[] = [];
  if (first && first !== place && !/festival|fair|exhibition/.test(first)) out.push(`${first} ${EVENT_WORDS} when:45d`);
  out.push(`${place} ${EVENT_WORDS} when:45d`);
  return out;
}

export function parseRss(xml: string): NewsResult[] {
  const items = xml.split('<item>').slice(1);
  return items.map((it) => {
    const get = (tag: string) => decode(it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '');
    const source = get('source');
    const title = get('title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '');
    const d = new Date(get('pubDate'));
    const date = isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const url = get('link');
    return { title, url, kind: 'news' as const, source, date, snippet: [source, date].filter(Boolean).join(' · '), at: d.getTime() || 0 };
  }).filter((x) => x.title && /^https:\/\//.test(x.url))
    .sort((a, b) => b.at - a.at)
    .map(({ at: _at, ...x }) => x);
}

export async function newsSearch(doFetch: typeof fetch, question: string, area: string): Promise<NewsResult[]> {
  const key = `${question}|${area}`.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.value;
  const seen = new Set<string>();
  const results: NewsResult[] = [];
  for (const q of newsQueries(question, area)) {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const r = await doFetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml' } });
    if (!r.ok) throw new Error(`News search failed (${r.status})`);
    for (const n of parseRss(await r.text())) {
      const k = n.title.toLowerCase();
      if (seen.has(k) || !EVENT_RE.test(n.title)) continue;
      seen.add(k); results.push(n);
    }
    if (results.length >= 5) break;
  }
  const value = results.slice(0, 8);
  if (cache.size > 300) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
}
