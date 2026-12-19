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
        try { return await deps.ai.webSearch(user.id, body.question, body.area, await userLanguage(deps.db, user.id)); }
        catch (e) {
          if (e instanceof AiLimitError) throw e; // daily AI limit: say so (429)
          googleError = (e as Error).message;      // Google failed: show the reason and use Wikipedia instead
        }
      }
      // No Gemini key, or Google failed: free backup from Wikipedia (real articles with links; no invented dates).
      try {
        const results = await wikiSearch(deps.fetch, body.question, body.area);
        // With a free AI key (no Google Search), the AI writes a short answer from these articles only.
        let answer = '';
        try {
          const articles = await wikiExtracts(deps.fetch, results.map((r) => r.title));
          answer = (await deps.ai.answerFromArticles(user.id, body.question, body.area, await userLanguage(deps.db, user.id), articles)) ?? '';
        } catch (e) { if (e instanceof AiLimitError) throw e; }
        return { answer, results, sources: results.map((r) => ({ title: r.title, url: r.url })), fromInternet: true, provider: 'wikipedia',
          googleError, label: answer ? 'From Wikipedia, summarised by AI. Please check before you rely on it.' : 'From Wikipedia. Please check before you rely on it.' };
      } catch {
        throw new HttpError(503, 'search_unavailable', 'Internet search is busy right now. Please try again in a minute.');
      }
    } }),
];
