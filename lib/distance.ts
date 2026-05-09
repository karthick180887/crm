/**
 * Distance + duration lookup.
 *
 * Provider order:
 *   1. Curated cities DB (lib/cities.ts) — instant, no network, typo-tolerant for South India.
 *   2. Google Distance Matrix API — if GOOGLE_MAPS_SERVER_KEY (or public key) is set.
 *      Forgiving with typos worldwide; covers anywhere outside the curated list.
 *   3. OSRM + Nominatim public demo — free fallback. Stricter on spelling, rate-limited.
 *
 * All endpoints are queried server-side only.
 */
import { cityCoords } from './cities';

const OSRM_BASE = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const NOMINATIM_BASE = process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org';

function googleKey(): string | null {
  const k = process.env.GOOGLE_MAPS_SERVER_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  return k && /^AIza[0-9A-Za-z_-]{35}$/.test(k) ? k : null;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export async function geocode(query: string): Promise<GeoPoint | null> {
  // Curated cities DB first — handles typos like "Chennnai" / "salem" without a network call.
  const local = cityCoords(query);
  if (local) return local;

  // Try Google Geocoding next if key is set — forgiving on spelling.
  const key = googleKey();
  if (key) {
    try {
      const r = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&components=country:IN&key=${key}`,
        { next: { revalidate: 86400 } },
      );
      if (r.ok) {
        const j = await r.json();
        const loc = j.results?.[0]?.geometry?.location;
        if (loc) return { lat: loc.lat, lng: loc.lng };
      }
    } catch { /* fall through */ }
  }
  // Nominatim fallback
  try {
    const r = await fetch(
      `${NOMINATIM_BASE}/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`,
      { headers: { 'User-Agent': 'BharatOneWayTaxiCRM/1.0' }, next: { revalidate: 86400 } },
    );
    if (!r.ok) return null;
    const arr = (await r.json()) as Array<{ lat: string; lon: string }>;
    if (!arr.length) return null;
    return { lat: parseFloat(arr[0].lat), lng: parseFloat(arr[0].lon) };
  } catch {
    return null;
  }
}

export async function routeBetween(a: GeoPoint, b: GeoPoint): Promise<RouteResult | null> {
  // Google Distance Matrix
  const key = googleKey();
  if (key) {
    try {
      const url =
        `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${a.lat},${a.lng}&destinations=${b.lat},${b.lng}&mode=driving&key=${key}`;
      const r = await fetch(url, { next: { revalidate: 3600 } });
      if (r.ok) {
        const j = await r.json();
        const elem = j.rows?.[0]?.elements?.[0];
        if (elem?.status === 'OK') {
          return {
            distanceKm: Math.round(elem.distance.value / 1000),
            durationMin: Math.round(elem.duration.value / 60),
          };
        }
      }
    } catch { /* fall through */ }
  }
  // OSRM fallback
  try {
    const r = await fetch(
      `${OSRM_BASE}/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`,
      { next: { revalidate: 3600 } },
    );
    if (!r.ok) return null;
    const j = (await r.json()) as { routes?: Array<{ distance: number; duration: number }> };
    const route = j.routes?.[0];
    if (!route) return null;
    return {
      distanceKm: Math.round(route.distance / 1000),
      durationMin: Math.round(route.duration / 60),
    };
  } catch {
    return null;
  }
}

/**
 * Drive distance between two place strings.
 *
 * Resolution order:
 *   1. Curated cities DB → use cached coordinates → OSRM route
 *   2. Google Distance Matrix (if key set) — handles geocoding + routing in one call
 *   3. Nominatim geocode each → OSRM route
 */
export async function routeBetweenCities(pickup: string, drop: string): Promise<RouteResult | null> {
  // Local DB fast path — typical case for South India enquiries.
  const a = cityCoords(pickup);
  const b = cityCoords(drop);
  if (a && b) {
    const route = await routeBetween(a, b);
    if (route) return route;
  }

  const key = googleKey();
  if (key) {
    try {
      const url =
        `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(pickup + ', India')}&destinations=${encodeURIComponent(drop + ', India')}&mode=driving&key=${key}`;
      const r = await fetch(url, { next: { revalidate: 3600 } });
      if (r.ok) {
        const j = await r.json();
        const elem = j.rows?.[0]?.elements?.[0];
        if (elem?.status === 'OK') {
          return {
            distanceKm: Math.round(elem.distance.value / 1000),
            durationMin: Math.round(elem.duration.value / 60),
          };
        }
      }
    } catch { /* fall through */ }
  }
  const ga = a || await geocode(pickup);
  if (!ga) return null;
  const gb = b || await geocode(drop);
  if (!gb) return null;
  return routeBetween(ga, gb);
}
