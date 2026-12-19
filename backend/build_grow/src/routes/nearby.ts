// Near me, from outside Sapne Sach: real places (OpenStreetMap) and internet search (Gemini + Google Search).
import { wikiExtracts, wikiSearch } from '../wiki.ts';
import { AiLimitError } from '../../ai/functions.ts';
import { z } from 'zod';
import { route, HttpError, userLanguage } from '../lib.ts';
import { nearbyPlaces, OSM_ATTRIBUTION, PLACE_TAGS } from '../places.ts';

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const category = z.enum(Object.keys(PLACE_TAGS) as [string, ...string[]]);

export const nearbyRoutes = [
  route({ method: 'post', path: '/nearby/places', features: [43], summary: 'Real shops and possible buyers around a point, from OpenStreetMap (free; cached 1 hour)',
    body: z.object({ lat, lng, radiusKm: z.number().min(1).max(10).default(5), category, group: z.enum(['same', 'buyers']).default('same') }),
    sample: { places: [{ name: 'Sample Bakery', kind: 'bakery', distanceM: 800, lat: 12.97, lng: 77.59, address: '', phone: null, website: null, mapUrl: 'https://www.openstreetmap.org/node/1' }], attribution: OSM_ATTRIBUTION },
    handler: async ({ deps, body }) => {
      try {
        return { places: await nearbyPlaces(deps.fetch, body.category, body.group, body.lat, body.lng, body.radiusKm), attribution: OSM_ATTRIBUTION };
      } catch (e) {
        console.error('OpenStreetMap search failed:', (e as Error).message);
        throw new HttpError(503, 'places_unavailable', 'The map search is busy right now. Please try again in a minute.');
      }
    } }),
  route({ method: 'post', path: '/nearby/search', features: [43, 14], summary: 'Search the internet for shops, buyers, fairs and festivals near an area (Gemini + Google Search, with sources)',
    body: z.object({ question: z.string().trim().min(3).max(300), area: z.string().trim().max(80).default('') }),
    sample: { answer: '1. Sample craft fair, Mysuru, 20 Jan', sources: [{ title: 'Example', url: 'https://example.com' }], fromInternet: true, label: 'From the internet. Please check before you rely on it.' },
    handler: async ({ deps, user, body }) => {
      let googleError: string | undefined;
      if (deps.ai.canWebSearch) {
        try {
          // Google gets at most 12 seconds, so the free results below always arrive in time.
          return await withTimeout(deps.ai.webSearch(user.id, body.question, body.area, await userLanguage(deps.db, user.id)), 12_000);
        } catch (e) {
          if (e instanceof AiLimitError) throw e; // daily AI limit: say so (429)
          googleError = (e as Error).message;      // Google failed or was slow: say why and use Wikipedia instead
        }
      }
      // No Gemini key, or Google failed: free results from Wikipedia straight away (real articles with links).
      // The short AI summary of these articles is a separate call (/nearby/summary), so a slow AI never hides the list.
      let results;
      try { results = await withTimeout(wikiSearch(deps.fetch, body.question, body.area), 12_000); }
      catch { throw new HttpError(503, 'search_unavailable', 'Internet search is busy right now. Please try again in a minute.'); }
      return { answer: '', results, sources: results.map((r) => ({ title: r.title, url: r.url })), fromInternet: true, provider: 'wikipedia',
        canSummarise: deps.ai.canSummarise && results.length > 0, googleError, label: 'From Wikipedia. Please check before you rely on it.' };
    } }),

  route({ method: 'post', path: '/nearby/summary', features: [43, 14], summary: 'Short AI answer written only from the given Wikipedia articles (free AI, no web search)',
    body: z.object({ question: z.string().trim().min(3).max(300), area: z.string().trim().max(80).default(''), titles: z.array(z.string().max(200)).min(1).max(5) }),
    sample: { answer: '' },
    handler: async ({ deps, user, body }) => {
      const articles = await withTimeout(wikiExtracts(deps.fetch, body.titles), 10_000).catch(() => []);
      const answer = await withTimeout(deps.ai.answerFromArticles(user.id, body.question, body.area, await userLanguage(deps.db, user.id), articles), 40_000)
        .catch((e) => { if (e instanceof AiLimitError) throw e; return null; });
      return { answer: answer ?? '', label: 'From Wikipedia, summarised by AI. Please check before you rely on it.' };
    } }),
];

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Google did not answer in time.')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
