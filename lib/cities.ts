/**
 * Curated South India cities with coordinates, aliases and state.
 *
 * This is the *primary* source for resolving a city name → lat/lng inside the CRM.
 * It's used because:
 *   - Nominatim's public demo is rate-limited and stricter than users (typos, lowercase)
 *   - Operators don't always have a Google Maps key configured
 *   - Most enquiries cluster around the same 50-80 cities — caching them is fast and free
 *
 * Lookup order:
 *   1. Exact normalised match (case-insensitive, punctuation-stripped)
 *   2. Alias match (common variants and historical names)
 *   3. Fuzzy match — Levenshtein within distance 2 for >=4 char queries
 *
 * Sources: standard Indian gazetteer + Bharat One Way Taxi popular routes.
 */
export interface CityEntry {
  name: string;
  state: 'TN' | 'KA' | 'KL' | 'AP' | 'TG' | 'PY' | 'GA';
  lat: number;
  lng: number;
  aliases?: string[];
}

export const CITIES: CityEntry[] = [
  // Tamil Nadu
  { name: 'Chennai', state: 'TN', lat: 13.0827, lng: 80.2707, aliases: ['madras'] },
  { name: 'Coimbatore', state: 'TN', lat: 11.0168, lng: 76.9558, aliases: ['kovai', 'cbe'] },
  { name: 'Madurai', state: 'TN', lat: 9.9252, lng: 78.1198 },
  { name: 'Tiruchirappalli', state: 'TN', lat: 10.7905, lng: 78.7047, aliases: ['trichy', 'tiruchi'] },
  { name: 'Salem', state: 'TN', lat: 11.6643, lng: 78.1460 },
  { name: 'Tirunelveli', state: 'TN', lat: 8.7139, lng: 77.7567, aliases: ['nellai'] },
  { name: 'Erode', state: 'TN', lat: 11.3410, lng: 77.7172 },
  { name: 'Vellore', state: 'TN', lat: 12.9165, lng: 79.1325 },
  { name: 'Tirupur', state: 'TN', lat: 11.1085, lng: 77.3411 },
  { name: 'Thanjavur', state: 'TN', lat: 10.7870, lng: 79.1378, aliases: ['tanjore'] },
  { name: 'Dindigul', state: 'TN', lat: 10.3624, lng: 77.9695 },
  { name: 'Kanchipuram', state: 'TN', lat: 12.8342, lng: 79.7036, aliases: ['kanchi'] },
  { name: 'Ooty', state: 'TN', lat: 11.4102, lng: 76.6950, aliases: ['udhagamandalam', 'udagamandalam'] },
  { name: 'Kodaikanal', state: 'TN', lat: 10.2381, lng: 77.4892 },
  { name: 'Yercaud', state: 'TN', lat: 11.7748, lng: 78.2090 },
  { name: 'Rameswaram', state: 'TN', lat: 9.2876, lng: 79.3129 },
  { name: 'Kanyakumari', state: 'TN', lat: 8.0883, lng: 77.5385 },
  { name: 'Hosur', state: 'TN', lat: 12.7409, lng: 77.8253 },
  { name: 'Karur', state: 'TN', lat: 10.9601, lng: 78.0766 },
  { name: 'Namakkal', state: 'TN', lat: 11.2189, lng: 78.1674 },
  { name: 'Sivakasi', state: 'TN', lat: 9.4533, lng: 77.7986 },
  { name: 'Cuddalore', state: 'TN', lat: 11.7480, lng: 79.7714 },
  { name: 'Nagercoil', state: 'TN', lat: 8.1833, lng: 77.4119 },

  // Karnataka
  { name: 'Bengaluru', state: 'KA', lat: 12.9716, lng: 77.5946, aliases: ['bangalore', 'bglr', 'blr'] },
  { name: 'Mysuru', state: 'KA', lat: 12.2958, lng: 76.6394, aliases: ['mysore'] },
  { name: 'Mangaluru', state: 'KA', lat: 12.9141, lng: 74.8560, aliases: ['mangalore'] },
  { name: 'Hubli', state: 'KA', lat: 15.3647, lng: 75.1240, aliases: ['hubballi'] },
  { name: 'Belagavi', state: 'KA', lat: 15.8497, lng: 74.4977, aliases: ['belgaum'] },
  { name: 'Davanagere', state: 'KA', lat: 14.4644, lng: 75.9218 },
  { name: 'Tumakuru', state: 'KA', lat: 13.3409, lng: 77.1010, aliases: ['tumkur'] },
  { name: 'Shivamogga', state: 'KA', lat: 13.9299, lng: 75.5681, aliases: ['shimoga'] },
  { name: 'Hassan', state: 'KA', lat: 13.0033, lng: 76.1004 },
  { name: 'Coorg', state: 'KA', lat: 12.4244, lng: 75.7382, aliases: ['kodagu', 'madikeri'] },
  { name: 'Chikkamagaluru', state: 'KA', lat: 13.3161, lng: 75.7720, aliases: ['chikmagalur'] },
  { name: 'Udupi', state: 'KA', lat: 13.3409, lng: 74.7421 },
  { name: 'Karwar', state: 'KA', lat: 14.8118, lng: 74.1297 },
  { name: 'Gokarna', state: 'KA', lat: 14.5479, lng: 74.3188 },
  { name: 'Kalaburagi', state: 'KA', lat: 17.3297, lng: 76.8343, aliases: ['gulbarga'] },
  { name: 'Bidar', state: 'KA', lat: 17.9133, lng: 77.5301 },
  { name: 'Ballari', state: 'KA', lat: 15.1394, lng: 76.9214, aliases: ['bellary'] },

  // Kerala
  { name: 'Thiruvananthapuram', state: 'KL', lat: 8.5241, lng: 76.9366, aliases: ['trivandrum', 'tvm'] },
  { name: 'Kochi', state: 'KL', lat: 9.9312, lng: 76.2673, aliases: ['cochin', 'ernakulam'] },
  { name: 'Kozhikode', state: 'KL', lat: 11.2588, lng: 75.7804, aliases: ['calicut'] },
  { name: 'Thrissur', state: 'KL', lat: 10.5276, lng: 76.2144, aliases: ['trichur'] },
  { name: 'Kottayam', state: 'KL', lat: 9.5916, lng: 76.5222 },
  { name: 'Kollam', state: 'KL', lat: 8.8932, lng: 76.6141, aliases: ['quilon'] },
  { name: 'Alappuzha', state: 'KL', lat: 9.4981, lng: 76.3388, aliases: ['alleppey'] },
  { name: 'Palakkad', state: 'KL', lat: 10.7867, lng: 76.6548, aliases: ['palghat'] },
  { name: 'Kannur', state: 'KL', lat: 11.8745, lng: 75.3704, aliases: ['cannanore'] },
  { name: 'Kasaragod', state: 'KL', lat: 12.5009, lng: 74.9899 },
  { name: 'Munnar', state: 'KL', lat: 10.0889, lng: 77.0595 },
  { name: 'Wayanad', state: 'KL', lat: 11.6854, lng: 76.1320, aliases: ['kalpetta'] },
  { name: 'Idukki', state: 'KL', lat: 9.9189, lng: 77.1024 },
  { name: 'Pathanamthitta', state: 'KL', lat: 9.2647, lng: 76.7870 },
  { name: 'Sabarimala', state: 'KL', lat: 9.4365, lng: 77.0814 },
  { name: 'Guruvayur', state: 'KL', lat: 10.5946, lng: 76.0394 },

  // Andhra Pradesh
  { name: 'Visakhapatnam', state: 'AP', lat: 17.6868, lng: 83.2185, aliases: ['vizag', 'vskp'] },
  { name: 'Vijayawada', state: 'AP', lat: 16.5062, lng: 80.6480, aliases: ['bezawada'] },
  { name: 'Guntur', state: 'AP', lat: 16.3067, lng: 80.4365 },
  { name: 'Tirupati', state: 'AP', lat: 13.6288, lng: 79.4192 },
  { name: 'Nellore', state: 'AP', lat: 14.4426, lng: 79.9865 },
  { name: 'Kurnool', state: 'AP', lat: 15.8281, lng: 78.0373 },
  { name: 'Kadapa', state: 'AP', lat: 14.4753, lng: 78.8298, aliases: ['cuddapah'] },
  { name: 'Anantapur', state: 'AP', lat: 14.6819, lng: 77.6006 },
  { name: 'Rajahmundry', state: 'AP', lat: 17.0005, lng: 81.8040, aliases: ['rajamahendravaram'] },
  { name: 'Kakinada', state: 'AP', lat: 16.9891, lng: 82.2475 },
  { name: 'Chittoor', state: 'AP', lat: 13.2172, lng: 79.1003 },

  // Telangana
  { name: 'Hyderabad', state: 'TG', lat: 17.3850, lng: 78.4867, aliases: ['hyd', 'bhagyanagar'] },
  { name: 'Secunderabad', state: 'TG', lat: 17.4399, lng: 78.4983 },
  { name: 'Warangal', state: 'TG', lat: 17.9689, lng: 79.5941 },
  { name: 'Karimnagar', state: 'TG', lat: 18.4386, lng: 79.1288 },
  { name: 'Khammam', state: 'TG', lat: 17.2473, lng: 80.1514 },
  { name: 'Nizamabad', state: 'TG', lat: 18.6725, lng: 78.0941 },
  { name: 'Ramagundam', state: 'TG', lat: 18.7574, lng: 79.4742 },
  { name: 'Mahbubnagar', state: 'TG', lat: 16.7430, lng: 77.9858 },

  // Puducherry
  { name: 'Puducherry', state: 'PY', lat: 11.9416, lng: 79.8083, aliases: ['pondicherry', 'pondy'] },
  { name: 'Karaikal', state: 'PY', lat: 10.9254, lng: 79.8380 },
  { name: 'Yanam', state: 'PY', lat: 16.7333, lng: 82.2167 },
  { name: 'Mahe', state: 'PY', lat: 11.7011, lng: 75.5364 },

  // Goa (border-adjacent, popular drop)
  { name: 'Panaji', state: 'GA', lat: 15.4909, lng: 73.8278, aliases: ['panjim'] },
  { name: 'Margao', state: 'GA', lat: 15.2832, lng: 73.9862, aliases: ['madgaon'] },
  { name: 'Vasco da Gama', state: 'GA', lat: 15.3955, lng: 73.8157, aliases: ['vasco'] },
];

const STATE_NAMES: Record<CityEntry['state'], string> = {
  TN: 'Tamil Nadu',
  KA: 'Karnataka',
  KL: 'Kerala',
  AP: 'Andhra Pradesh',
  TG: 'Telangana',
  PY: 'Puducherry',
  GA: 'Goa',
};

export function stateName(c: CityEntry): string {
  return STATE_NAMES[c.state];
}

function normalise(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
}

/** Damerau-Levenshtein-ish — counts inserts, deletes, substitutions. Good enough for typos. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 99; // bail early on very different lengths
  const dp: number[] = Array(n + 1).fill(0).map((_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1]
        ? prev
        : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

/** Find a city by name. Tolerates case, punctuation and small typos. Returns null if no good match. */
export function findCity(query: string | null | undefined): CityEntry | null {
  if (!query) return null;
  const q = normalise(query);
  if (q.length < 3) return null;

  // Pass 1: exact normalised match on name
  for (const c of CITIES) if (normalise(c.name) === q) return c;
  // Pass 2: alias match
  for (const c of CITIES) if (c.aliases?.some((a) => normalise(a) === q)) return c;
  // Pass 3: prefix match (only if query is unique enough)
  const prefixHits = CITIES.filter((c) =>
    normalise(c.name).startsWith(q) || c.aliases?.some((a) => normalise(a).startsWith(q)),
  );
  if (prefixHits.length === 1) return prefixHits[0];
  // Pass 4: fuzzy match — but only when the candidate has the same first letter
  // and is roughly the same length. Prevents "xyz" → Hyderabad-style false positives.
  const tolerance = q.length >= 8 ? 2 : 1;
  let best: CityEntry | null = null;
  let bestDist = Infinity;
  for (const c of CITIES) {
    const candidates = [c.name, ...(c.aliases || [])];
    for (const cand of candidates) {
      const candNorm = normalise(cand);
      // First-letter and length-difference guards: avoids matching wildly different strings.
      if (candNorm[0] !== q[0]) continue;
      if (Math.abs(candNorm.length - q.length) > tolerance) continue;
      const d = editDistance(q, candNorm);
      if (d < bestDist) { bestDist = d; best = c; }
    }
  }
  return bestDist <= tolerance ? best : null;
}

/** Convenience: city → { lat, lng } */
export function cityCoords(query: string | null | undefined): { lat: number; lng: number } | null {
  const c = findCity(query);
  return c ? { lat: c.lat, lng: c.lng } : null;
}
