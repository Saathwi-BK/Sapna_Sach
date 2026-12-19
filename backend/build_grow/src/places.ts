// Real places around a point from OpenStreetMap: Nominatim first (fast), Overpass as backup. Free, no key.
// OpenStreetMap data is © OpenStreetMap contributors (ODbL); the app shows that line with results.
// Fair use: answers are cached for an hour per ~1 km area, and each user is rate limited.

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
// Public Overpass servers, tried in order when one is busy (they often answer 429/502/504).
export const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const USER_AGENT = 'SapneSach/1.0 (small business helper app)';

type Tag = [key: string, value: string];
// "same": shops doing the same work (to compare). "buyers": places that may buy from you.
export const PLACE_TAGS: Record<string, { same: Tag[]; buyers: Tag[] }> = {
  bakery: { same: [['shop', 'bakery'], ['shop', 'pastry'], ['shop', 'confectionery']], buyers: [['amenity', 'cafe'], ['tourism', 'hotel'], ['amenity', 'events_venue']] },
  sweets: { same: [['shop', 'confectionery'], ['shop', 'pastry']], buyers: [['amenity', 'events_venue'], ['shop', 'supermarket'], ['amenity', 'cafe']] },
  pickles: { same: [['shop', 'deli'], ['shop', 'spices'], ['shop', 'greengrocer']], buyers: [['shop', 'supermarket'], ['shop', 'convenience'], ['amenity', 'restaurant']] },
  tailoring: { same: [['shop', 'tailor'], ['craft', 'tailor'], ['shop', 'fabric'], ['shop', 'sewing']], buyers: [['shop', 'clothes'], ['shop', 'boutique'], ['amenity', 'school']] },
  handicrafts: { same: [['shop', 'craft'], ['shop', 'gift'], ['shop', 'art']], buyers: [['shop', 'gift'], ['tourism', 'hotel'], ['tourism', 'museum']] },
  beauty: { same: [['shop', 'beauty'], ['shop', 'hairdresser'], ['shop', 'cosmetics']], buyers: [['amenity', 'events_venue'], ['shop', 'clothes'], ['amenity', 'community_centre']] },
  catering: { same: [['craft', 'caterer'], ['amenity', 'food_court']], buyers: [['amenity', 'events_venue'], ['amenity', 'community_centre'], ['office', 'company']] },
};

export interface Place {
  name: string;
  kind: string; // the OSM value, e.g. "bakery", "cafe"
  distanceM: number;
  lat: number; // rounded to ~100 m
  lng: number;
  address: string;
  phone: string | null; // only when the place itself published it on OpenStreetMap
  website: string | null;
  mapUrl: string;
}

function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371000, toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * r * Math.asin(Math.sqrt(h)));
}

export function overpassQuery(tags: Tag[], lat: number, lng: number, radiusM: number): string {
  const parts = tags.map(([k, v]) => `nwr["${k}"="${v}"]["name"](around:${radiusM},${lat},${lng});`).join('');
  return `[out:json][timeout:20];(${parts});out center 60;`;
}

const cache = new Map<string, { at: number; places: Place[] }>();
const HOUR = 3_600_000;

/** Places of the given group ("same" or "buyers") for a category, nearest first. */
export async function nearbyPlaces(
  doFetch: typeof fetch, category: string, group: 'same' | 'buyers', lat: number, lng: number, radiusKm: number,
): Promise<Place[]> {
  const tags = PLACE_TAGS[category]?.[group];
  if (!tags) return [];
  // Round the point to ~1 km so nearby people share a cache entry and exact homes are never sent.
  const qLat = Math.round(lat * 100) / 100, qLng = Math.round(lng * 100) / 100;
  const radiusM = Math.min(Math.max(radiusKm, 1), 10) * 1000;
  const key = `${category}:${group}:${qLat}:${qLng}:${radiusM}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.places;

  // 1) Nominatim: fast (about 1 s per word). 2) Overpass: complete but often busy or slow.
  let raw: RawPlace[] = [];
  let nominatimError = '';
  try {
    raw = await fromNominatim(doFetch, tags, qLat, qLng, radiusM);
  } catch (e) {
    nominatimError = (e as Error).message;
  }
  if (raw.length === 0) {
    try {
      raw = await fromOverpass(doFetch, tags, qLat, qLng, radiusM);
    } catch (e) {
      throw new Error(`${nominatimError ? `Nominatim: ${nominatimError}; ` : ''}${(e as Error).message}`);
    }
  }
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const p of raw) {
    const d = distanceM(lat, lng, p.lat, p.lng);
    if (d > radiusM) continue;
    const dedupe = `${p.name.toLowerCase()}:${p.lat.toFixed(3)}:${p.lng.toFixed(3)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    places.push({
      name: p.name.slice(0, 120),
      kind: p.kind,
      distanceM: d,
      lat: Math.round(p.lat * 1000) / 1000,
      lng: Math.round(p.lng * 1000) / 1000,
      address: p.address.slice(0, 200),
      phone: p.phone ? p.phone.slice(0, 40) : null,
      website: p.website && /^https?:\/\//.test(p.website) ? p.website.slice(0, 300) : null,
      mapUrl: p.mapUrl,
    });
  }
  places.sort((a, b) => a.distanceM - b.distanceM);
  const out = places.slice(0, 40);
  cache.set(key, { at: Date.now(), places: out });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return out;
}

interface RawPlace { name: string; kind: string; lat: number; lng: number; address: string; phone: string | null; website: string | null; mapUrl: string }

// Nominatim asks for at most one request per second from an app. All users share this queue.
let nominatimQueue: Promise<unknown> = Promise.resolve();
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
function paced<T>(job: () => Promise<T>): Promise<T> {
  const run = nominatimQueue.then(job, job);
  nominatimQueue = run.then(() => new Promise(r => setTimeout(r, 1100)), () => new Promise(r => setTimeout(r, 1100)));
  return run;
}

async function fromNominatim(doFetch: typeof fetch, tags: Tag[], lat: number, lng: number, radiusM: number): Promise<RawPlace[]> {
  const dLat = radiusM / 111_000, dLng = radiusM / (111_000 * Math.cos((lat * Math.PI) / 180));
  const words = [...new Set(tags.map(([, v]) => v))];
  const out: RawPlace[] = [];
  for (const word of words) {
    const u = new URL(NOMINATIM_URL);
    const q: Record<string, string> = {
      q: word.replace(/_/g, ' '), format: 'jsonv2', limit: '40', bounded: '1', addressdetails: '1', extratags: '1',
      viewbox: `${lng - dLng},${lat + dLat},${lng + dLng},${lat - dLat}`,
    };
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const rows = await paced(async () => {
      const r = await doFetch(u.toString(), { headers: { 'user-agent': USER_AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error(`returned ${r.status}`);
      return (await r.json()) as any[];
    });
    for (const x of Array.isArray(rows) ? rows : []) {
      // Keep only real matches of the wanted tags (the word can also match street names).
      if (!x.name || !tags.some(([k, v]) => x.category === k && x.type === v)) continue;
      const a = x.address ?? {};
      out.push({
        name: String(x.name),
        kind: String(x.type),
        lat: Number(x.lat),
        lng: Number(x.lon),
        address: [a.house_number, a.road, a.suburb ?? a.neighbourhood, a.city ?? a.town].filter(Boolean).join(', '),
        phone: x.extratags?.phone ?? x.extratags?.['contact:phone'] ?? null,
        website: x.extratags?.website ?? x.extratags?.['contact:website'] ?? null,
        mapUrl: `https://www.openstreetmap.org/${x.osm_type}/${x.osm_id}`,
      });
    }
  }
  return out;
}

async function fromOverpass(doFetch: typeof fetch, tags: Tag[], lat: number, lng: number, radiusM: number): Promise<RawPlace[]> {
  const body = new URLSearchParams({ data: overpassQuery(tags, lat, lng, radiusM) }).toString();
  let last = 'no server';
  for (const url of OVERPASS_URLS) {
    try {
      const r = await doFetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': USER_AGENT },
        body,
        signal: AbortSignal.timeout(25_000),
      });
      if (!r.ok) { last = `${new URL(url).host} returned ${r.status}`; continue; }
      const text = await r.text();
      if (!text.trimStart().startsWith('{')) { last = `${new URL(url).host} sent an error page`; continue; }
      const json = JSON.parse(text) as { elements?: any[] };
      return (json.elements ?? []).flatMap((e) => {
        const pLat = e.lat ?? e.center?.lat, pLng = e.lon ?? e.center?.lon, t = e.tags ?? {};
        if (typeof pLat !== 'number' || typeof pLng !== 'number' || !t.name) return [];
        return [{
          name: String(t.name),
          kind: tags.find(([k, v]) => t[k] === v)?.[1] ?? 'place',
          lat: pLat, lng: pLng,
          address: [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] ?? t['addr:neighbourhood'], t['addr:city']].filter(Boolean).join(', '),
          phone: t.phone ?? t['contact:phone'] ?? null,
          website: t.website ?? t['contact:website'] ?? null,
          mapUrl: `https://www.openstreetmap.org/${e.type}/${e.id}`,
        }];
      });
    } catch (e) {
      last = `${new URL(url).host}: ${(e as Error).name}`;
    }
  }
  throw new Error(`OpenStreetMap search failed (${last})`);
}
