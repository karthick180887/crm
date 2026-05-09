import type { TripType, VehicleClass } from '@prisma/client';
import { normalisePhoneIN } from './utils';

export interface ParsedLead {
  phone: string | null;
  name?: string;
  pickupCity?: string;
  dropCity?: string;
  travelDate?: string;
  travelTime?: string;
  vehicleClass?: VehicleClass;
  tripType?: TripType;
  notes?: string;
}

const VEHICLE_HINTS: Array<[RegExp, VehicleClass]> = [
  [/\b(crysta)\b/i, 'CRYSTA'],
  [/\b(innova)\b/i, 'INNOVA'],
  [/\b(suv|ertiga|xylo|scorpio)\b/i, 'SUV'],
  [/\b(etios)\b/i, 'ETIOS'],
  [/\b(sedan|dzire|aura|amaze|xcent|ciaz)\b/i, 'SEDAN'],
  [/\b(mini|hatchback|indica|bolt|swift|wagon\s?r)\b/i, 'HATCHBACK'],
];

const TRIP_HINTS: Array<[RegExp, TripType]> = [
  [/\bround\s?trip\b/i, 'ROUND_TRIP'],
  [/\bone\s?way\b/i, 'ONE_WAY'],
  [/\b(airport|maa|blr|hyd\s?air)\b/i, 'AIRPORT'],
  [/\blocal\b/i, 'LOCAL'],
];

/** "Chennai to Bangalore" / "Chennai - Bangalore" / "from Chennai to Bangalore" / "Chennai → Bangalore" */
function extractRoute(text: string): { pickup?: string; drop?: string } {
  const t = text.replace(/\s+/g, ' ');
  const patterns: RegExp[] = [
    /from\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+to\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/,
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+to\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/,
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s*[-→>]\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/,
  ];
  for (const p of patterns) {
    const m = t.match(p);
    if (m) return { pickup: m[1].trim(), drop: m[2].trim() };
  }
  return {};
}

/** "12-05-2026" / "12/05/2026" / "12 May 2026" / "tomorrow" / "today" */
function extractDate(text: string): string | undefined {
  const lower = text.toLowerCase();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (/\btoday\b/.test(lower)) return today.toISOString().slice(0, 10);
  if (/\btomorrow\b/.test(lower)) {
    const d = new Date(today); d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  // dd-mm-yyyy or dd/mm/yyyy
  const m = text.match(/\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})\b/);
  if (m) {
    const [_, dd, mm, yyy] = m;
    const yyyy = yyy.length === 2 ? '20' + yyy : yyy;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  // 12 May 2026
  const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const m2 = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{4})?/i);
  if (m2) {
    const dd = m2[1].padStart(2, '0');
    const mm = String(months.indexOf(m2[2].toLowerCase().slice(0, 3)) + 1).padStart(2, '0');
    const yyyy = m2[3] || String(today.getFullYear());
    return `${yyyy}-${mm}-${dd}`;
  }
  return undefined;
}

/** "8am" / "08:00" / "14:30" / "8:30 PM" */
function extractTime(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!m) return undefined;
  let h = parseInt(m[1], 10);
  const mm = m[2] ? parseInt(m[2], 10) : 0;
  const ampm = m[3]?.toLowerCase();
  if (h > 23 || mm > 59) return undefined;
  // Reject pure numbers that aren't time-like (e.g. distance "350")
  if (!ampm && !m[2] && (h < 1 || h > 23)) return undefined;
  if (!ampm && !m[2]) return undefined; // ambiguous — skip
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Heuristic free-text parser. Use for inbound Telegram/WhatsApp DMs. */
export function parseLeadText(text: string): ParsedLead {
  const phoneMatch = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}/);
  const phone = phoneMatch ? normalisePhoneIN(phoneMatch[0]) : null;

  const route = extractRoute(text);
  const travelDate = extractDate(text);
  const travelTime = extractTime(text);

  let vehicleClass: VehicleClass | undefined;
  for (const [re, v] of VEHICLE_HINTS) if (re.test(text)) { vehicleClass = v; break; }

  let tripType: TripType | undefined;
  for (const [re, t] of TRIP_HINTS) if (re.test(text)) { tripType = t; break; }

  return {
    phone,
    pickupCity: route.pickup,
    dropCity: route.drop,
    travelDate,
    travelTime,
    vehicleClass,
    tripType,
    notes: text.slice(0, 500),
  };
}
