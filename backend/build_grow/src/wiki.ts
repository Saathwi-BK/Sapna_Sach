// Free backup for "Search the internet" when no Gemini key is set: Wikipedia's public search API
// (no key needed). It returns real articles with links; it does not write an answer or invent dates.
// Content is CC BY-SA; we show the title, a short snippet and a link back to the article.

const UA = 'SapneSach/1.0 (small business helper app)';
const cache = new Map<string, { at: number; value: WikiResult[] }>();
const HOUR = 3600_000;

export type WikiResult = { title: string; url: string; snippet: string };

// Only articles whose TITLE names an event, fair, market or festival are useful for selling.
// Searching "Bengaluru …" also finds people, trains and sports news; those are dropped.
export const WIKI_EVENT_RE = /\b(fair|mela|exhibition|expo|festival|fest|habba|utsav|utsava|jatre|jatra|santhe|sante|carnival|bazaar|market|parishe|karaga|dasara|dussehra|navaratri|navratri|durga puja|ganesh|ganesha chaturthi|ugadi|sankranti|pongal|onam|diwali|deepavali|holi|eid|christmas|chhath|bihu|lohri|baisakhi|(flower|trade|food|craft|book|art) show|haat|hat)\b/i;

const STOP = new Set(['the', 'in', 'of', 'and', 'or', 'for', 'to', 'a', 'an', 'with', 'where', 'who', 'what', 'this', 'that', 'my', 'me', 'near', 'next', 'month', 'months', 'can', 'sell', 'well', 'buys', 'bulk', 'dates', 'upcoming', 'coming', 'up']);

/** The searches to try, best first. Hindi/Tamil/... questions fall back to area + festival words. */
export function wikiQueries(question: string, area: string): string[] {
  const words = (question.match(/[A-Za-z]{3,}/g) ?? []).map((w) => w.toLowerCase()).filter((w) => !STOP.has(w));
  const place = area.trim() || (question.match(/\b(Bengaluru|Bangalore|Mysuru|Mysore|Chennai|Mumbai|Delhi|Kolkata|Jaipur|Lucknow|Hyderabad|Pune)\b/i)?.[0] ?? '');
  const out: string[] = [];
  const topic = words.filter((w) => w !== place.toLowerCase());
  if (topic.length >= 1) out.push([place, ...topic.slice(0, 5)].filter(Boolean).join(' '));
  if (place) out.push(`${place} festival`, `${place} fair OR exhibition OR market OR utsav OR habba OR jatre OR santhe`, `festivals of ${place}`);
  else if (!out.length) out.push('festivals of India');
  return [...new Set(out)];
}

function clean(html: string) {
  return html.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0*39;/g, "'").replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

export async function wikiSearch(doFetch: typeof fetch, question: string, area: string): Promise<WikiResult[]> {
  const key = `${question}|${area}`.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.value;
  const seen = new Set<string>();
  const results: WikiResult[] = [];
  for (const q of wikiQueries(question, area)) {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&utf8=1&srlimit=6&srsearch=${encodeURIComponent(q)}`;
    const r = await doFetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) {
      if (results.length) break; // keep what we already found
      throw new Error(`Wikipedia search failed (${r.status})`);
    }
    const d = (await r.json()) as { query?: { search?: { title: string; snippet: string }[] } };
    for (const s of d.query?.search ?? []) {
      if (!WIKI_EVENT_RE.test(s.title)) continue;
      // "… Festival 2014" is about a past year; the yearly article is the useful one.
      const year = Number(s.title.match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);
      if (year && year < new Date().getFullYear()) continue;
      if (/\b\d+(st|nd|rd|th)\b/i.test(s.title)) continue;
      if (seen.has(s.title) || /^(Bengaluru|Bangalore|Mysuru|Mysore|Chennai|Mumbai|Delhi|Kolkata|Jaipur|Lucknow|Hyderabad|Pune|India|Karnataka)$/i.test(s.title)) continue;
      seen.add(s.title);
      results.push({ title: s.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`, snippet: clean(s.snippet).slice(0, 220) });
    }
    if (results.length >= 8) break;
  }
  const value = results.slice(0, 8);
  if (cache.size > 300) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Opening text of up to 5 articles (plain text), so the free AI can answer from them. */
export async function wikiExtracts(doFetch: typeof fetch, titles: string[]): Promise<{ title: string; text: string }[]> {
  const pick = titles.slice(0, 5);
  if (!pick.length) return [];
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exlimit=5&format=json&redirects=1&titles=${encodeURIComponent(pick.join('|'))}`;
  const r = await doFetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) return [];
  const d = (await r.json()) as { query?: { pages?: Record<string, { title: string; extract?: string }> } };
  return Object.values(d.query?.pages ?? {}).filter((p) => p.extract).map((p) => ({ title: p.title, text: p.extract!.slice(0, 1500) }));
}
