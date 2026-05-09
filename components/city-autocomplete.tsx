'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface CityValue {
  description: string;       // Raw Google label, e.g. "Salem, Tamil Nadu, India"
  formatted: string;         // Cleaned for display, e.g. "Salem, Tamil Nadu" (drops ", India")
  city: string;              // Canonical city only, e.g. "Salem"
  state?: string;            // e.g. "Tamil Nadu"
  country?: string;          // e.g. "India"
  placeId?: string;
  lat?: number;
  lng?: number;
}

interface Props {
  value: string;
  /** Fires only when the user *selects* a prediction from the dropdown (we have lat/lng then). */
  onChange: (v: CityValue) => void;
  /** Fires on every keystroke. Don't use for DB writes — keystrokes are 5+/sec. */
  onTextChange?: (text: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
}

/**
 * Google Places city autocomplete restricted to South India.
 *
 * Uses the **new** Places API (Place + AutocompleteSuggestion) — required for any
 * GCP project created after March 1, 2025. Legacy AutocompleteService returns
 * empty for new customers.
 *
 * Falls back to a plain text input when no valid AIzaSy... key is configured.
 */
const SOUTH_INDIA_BOUNDS = { west: 73.5, south: 7.9, east: 85.0, north: 19.5 };

let scriptPromise: Promise<typeof google> | null = null;

function loadGoogle(apiKey: string): Promise<typeof google> {
  if (typeof window === 'undefined') return Promise.reject('SSR');
  if ((window as any).google?.maps?.importLibrary) return Promise.resolve((window as any).google);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const cb = `__gmapsReady_${Date.now()}`;
    (window as any)[cb] = () => {
      delete (window as any)[cb];
      resolve((window as any).google);
    };
    const s = document.createElement('script');
    // v=weekly + loading=async pulls the modular Places API which exposes the new classes.
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&libraries=places&callback=${cb}`;
    s.async = true;
    s.defer = true;
    s.onerror = () => reject(new Error('Failed to load Google Maps JS'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

function looksLikeGoogleKey(k: string | undefined): k is string {
  return !!k && /^AIza[0-9A-Za-z_-]{35}$/.test(k);
}

interface PredictionRow {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export function CityAutocomplete({ value, onChange, onTextChange, placeholder, className, required }: Props) {
  const rawKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const apiKey = looksLikeGoogleKey(rawKey) ? rawKey : '';
  const [text, setText] = useState(value);
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<number | null>(null);
  const tokenRef = useRef<any>(null);
  const placesLibRef = useRef<any>(null);
  // Tracks the most recent query the user typed. Used to re-fire predictions
  // once the Places library finishes loading, so a fast typist isn't lost.
  const pendingQueryRef = useRef<string>('');

  useEffect(() => { setText(value); }, [value]);

  useEffect(() => {
    if (!apiKey) return;
    let alive = true;
    loadGoogle(apiKey)
      .then(async (g) => {
        if (!alive) return;
        // The new Places API requires importLibrary('places') to load AutocompleteSuggestion + Place.
        const places = await (g.maps as any).importLibrary('places');
        if (!alive) return;
        placesLibRef.current = places;
        tokenRef.current = new places.AutocompleteSessionToken();
        // Retry any text the user typed before the lib was ready.
        if (pendingQueryRef.current.length >= 2) void fetchPredictions(pendingQueryRef.current);
      })
      .catch((e) => console.error('Google Maps load failed', e));
    return () => { alive = false; };
  }, [apiKey]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const fetchPredictions = async (q: string) => {
    // Use the ref so we always see the latest lib state (avoids stale-closure bug
    // where setTimeout-fired calls would miss a `ready` flip).
    if (!placesLibRef.current || !q || q.length < 2) {
      setPredictions([]); return;
    }
    try {
      const { suggestions } = await placesLibRef.current.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: q,
        sessionToken: tokenRef.current,
        includedRegionCodes: ['in'],
        // Cities + smaller administrative subdivisions. The new API does not accept "(cities)".
        includedPrimaryTypes: ['locality', 'administrative_area_level_3', 'administrative_area_level_2'],
        locationRestriction: SOUTH_INDIA_BOUNDS,
      });
      const rows: PredictionRow[] = (suggestions || [])
        .filter((s: any) => s.placePrediction)
        .map((s: any) => {
          const p = s.placePrediction;
          // FormattableText — `.text` on the prediction itself is the full line.
          const mainText = p.mainText?.text ?? p.text?.text ?? '';
          const secondaryText = p.secondaryText?.text ?? '';
          return { placeId: p.placeId, mainText, secondaryText };
        });
      setPredictions(rows);
      setOpen(rows.length > 0);
    } catch (e) {
      console.error('AutocompleteSuggestion.fetchAutocompleteSuggestions failed', e);
      setPredictions([]);
    }
  };

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    pendingQueryRef.current = v;
    setText(v);
    onTextChange?.(v);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => fetchPredictions(v), 200);
  };

  const select = async (row: PredictionRow) => {
    if (!placesLibRef.current) return;
    try {
      const place = new placesLibRef.current.Place({ id: row.placeId });
      await place.fetchFields({
        fields: ['location', 'addressComponents', 'displayName', 'formattedAddress'],
      });

      // New API gives addressComponents as objects with `types`, `longText`, `shortText`.
      const components: Array<{ types: string[]; longText: string; shortText: string }> = place.addressComponents || [];
      const stateComp = components.find((c) => c.types.includes('administrative_area_level_1'));
      const countryComp = components.find((c) => c.types.includes('country'));
      const cityComp = components.find((c) => c.types.includes('locality'))
        || components.find((c) => c.types.includes('administrative_area_level_3'))
        || components.find((c) => c.types.includes('administrative_area_level_2'));

      const city = cityComp?.longText ?? row.mainText;
      const state = stateComp?.longText;
      const country = countryComp?.longText;
      const description = place.formattedAddress || (row.mainText + (row.secondaryText ? ', ' + row.secondaryText : ''));
      const formatted = description.replace(/,\s*India\s*$/i, '');

      const result: CityValue = {
        description,
        formatted,
        city,
        state,
        country,
        placeId: row.placeId,
        lat: place.location?.lat() ?? place.location?.lat,
        lng: place.location?.lng() ?? place.location?.lng,
      };

      setText(formatted);
      setOpen(false);
      setPredictions([]);
      onChange(result);
      onTextChange?.(formatted);
      // Refresh session token after a successful place detail
      tokenRef.current = new placesLibRef.current.AutocompleteSessionToken();
    } catch (e) {
      console.error('Place.fetchFields failed', e);
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, predictions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && activeIdx >= 0) { e.preventDefault(); void select(predictions[activeIdx]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  // Fallback when no valid API key is configured.
  if (!apiKey) {
    return (
      <div>
        <input
          className={cn('input', className, rawKey && rawKey.length > 0 ? 'border-amber-500/60' : '')}
          value={text}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          onChange={(e) => { setText(e.target.value); onTextChange?.(e.target.value); }}
          onBlur={(e) => onChange({ description: e.target.value, formatted: e.target.value, city: e.target.value })}
          data-autocomplete="disabled"
        />
        {rawKey && rawKey.length > 0 ? (
          <div className="mt-1 rounded bg-amber-950/50 border border-amber-700/50 px-2 py-1 text-[11px] text-amber-300">
            ⚠️ Google Maps key invalid (got {rawKey.length} chars starting "{rawKey.slice(0, 6)}…"). Expected <code className="text-amber-100">AIzaSy</code>+35 chars. Edit <code className="text-amber-100">.env.local</code> and restart dev server.
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative" ref={wrapRef}>
      <input
        ref={inputRef}
        className={cn('input', className)}
        value={text}
        placeholder={placeholder}
        required={required}
        onChange={onInput}
        onKeyDown={onKey}
        onFocus={() => predictions.length && setOpen(true)}
        autoComplete="off"
        data-autocomplete="google"
      />
      {open && predictions.length ? (
        <ul className="absolute z-30 mt-1 w-full max-h-72 overflow-auto rounded-lg border border-zinc-700 bg-zinc-900 shadow-lg">
          {predictions.map((p, i) => (
            <li
              key={p.placeId}
              onMouseDown={(e) => { e.preventDefault(); void select(p); }}
              onMouseEnter={() => setActiveIdx(i)}
              className={cn(
                'cursor-pointer px-3 py-2 text-sm',
                i === activeIdx ? 'bg-zinc-800' : 'hover:bg-zinc-800',
              )}
            >
              <div className="text-zinc-100">{p.mainText}</div>
              <div className="text-xs text-zinc-500">{p.secondaryText}</div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
