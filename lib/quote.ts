// Type-only import keeps lib/quote.ts client-safe (no @prisma/client runtime in browser bundle).
import type { VehicleClass } from '@prisma/client';

/** Default per-km rates as per the live site. Stored in PricingRule table at runtime. */
export const DEFAULT_RATES: Record<VehicleClass, number> = {
  HATCHBACK: 12,
  SEDAN: 13,
  ETIOS: 14,
  SUV: 18,
  INNOVA: 19,
  CRYSTA: 25,
};

export const VEHICLE_LABELS: Record<VehicleClass, string> = {
  HATCHBACK: 'Mini (Indica/Bolt)',
  SEDAN: 'Sedan (Dzire/Aura)',
  ETIOS: 'Etios',
  SUV: 'SUV (Ertiga/Xylo)',
  INNOVA: 'Innova',
  CRYSTA: 'Innova Crysta',
};

/** Toll cost rough estimates in INR for popular South-India one-way routes. Add more over time. */
const TOLL_HINTS: Record<string, number> = {
  'chennai-bangalore': 350,
  'bangalore-chennai': 350,
  'chennai-coimbatore': 450,
  'coimbatore-chennai': 450,
  'chennai-madurai': 400,
  'madurai-chennai': 400,
  'chennai-pondicherry': 100,
  'pondicherry-chennai': 100,
  'bangalore-mysore': 200,
  'mysore-bangalore': 200,
  'bangalore-ooty': 100,
  'ooty-bangalore': 100,
  'kochi-munnar': 0,
  'munnar-kochi': 0,
  'hyderabad-vijayawada': 250,
  'vijayawada-hyderabad': 250,
};

export function tollEstimate(pickupCity?: string | null, dropCity?: string | null, distanceKm = 0): number {
  if (pickupCity && dropCity) {
    const k = `${pickupCity.toLowerCase().trim()}-${dropCity.toLowerCase().trim()}`;
    if (TOLL_HINTS[k] != null) return TOLL_HINTS[k];
  }
  // Heuristic fallback: ~₹1 per km on highways for one-way
  return Math.round(distanceKm * 1);
}

export interface QuoteInput {
  vehicleClass: VehicleClass;
  distanceKm: number;
  ratePerKm?: number;
  bata?: number;
  toll?: number;
  extra?: number;
  minKm?: number; // many one-way operators charge a minimum
}

export interface QuoteBreakdown {
  vehicleClass: VehicleClass;
  ratePerKm: number;
  distanceKm: number;
  chargeableKm: number;
  baseFare: number;
  bata: number;
  toll: number;
  extra: number;
  total: number;
}

export function computeQuote(input: QuoteInput): QuoteBreakdown {
  const ratePerKm = input.ratePerKm ?? DEFAULT_RATES[input.vehicleClass];
  const distanceKm = Math.max(0, Math.round(input.distanceKm));
  const minKm = input.minKm ?? 130;
  const chargeableKm = Math.max(distanceKm, minKm);
  const baseFare = ratePerKm * chargeableKm;
  const bata = input.bata ?? 300;
  const toll = input.toll ?? 0;
  const extra = input.extra ?? 0;
  const total = baseFare + bata + toll + extra;
  return {
    vehicleClass: input.vehicleClass,
    ratePerKm,
    distanceKm,
    chargeableKm,
    baseFare,
    bata,
    toll,
    extra,
    total,
  };
}

/** Build a customer-facing message body. Used both for click-to-chat and Cloud API. */
export function quoteMessage(opts: {
  customerName?: string | null;
  pickup: string;
  drop: string;
  travelDate?: string | null;
  vehicleLabel: string;
  q: QuoteBreakdown;
  tripType: string;
}): string {
  const greet = opts.customerName ? `Hello ${opts.customerName},` : 'Hello,';
  const appUrl = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL;
  return [
    greet,
    `Thank you for choosing *Bharat One Way Taxi*. Here is your quote:`,
    ``,
    `📍 ${opts.pickup} → ${opts.drop}`,
    opts.travelDate ? `🗓️ ${opts.travelDate}` : '',
    `🚖 ${opts.vehicleLabel}`,
    `🛣️ Distance: ${opts.q.distanceKm} km (charged ${opts.q.chargeableKm} km)`,
    ``,
    `*Estimated fare:*`,
    `  • Base (${opts.q.chargeableKm} km × ₹${opts.q.ratePerKm}) = ₹${opts.q.baseFare.toLocaleString('en-IN')}`,
    `  • Driver bata: ₹${opts.q.bata}`,
    opts.q.toll ? `  • Toll (approx): ₹${opts.q.toll}` : '',
    opts.q.extra ? `  • Other charges: ₹${opts.q.extra}` : '',
    `  • *Total: ₹${opts.q.total.toLocaleString('en-IN')}*`,
    ``,
    `Tolls/parking/permits if extra are payable as actuals.`,
    `To confirm this booking, just reply YES or call us on +91 93420 46010.`,
    appUrl ? `\n📱 Download our app for faster booking: ${appUrl}` : '',
  ].filter(Boolean).join('\n');
}

const APP_URL_LINES = (): string[] => {
  const u = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL;
  return u ? [`📱 Download our app for faster booking: ${u}`] : [];
};

export function bookingConfirmMessage(opts: {
  customerName?: string | null;
  pickup: string; drop: string;
  travelDate?: string | null;
  total?: number | null;
}): string {
  return [
    `Hi ${opts.customerName || 'Sir/Madam'}, your booking with *Bharat One Way Taxi* is *CONFIRMED* ✅`,
    ``,
    `📍 ${opts.pickup} → ${opts.drop}`,
    opts.travelDate ? `🗓️ ${opts.travelDate}` : '',
    opts.total != null ? `💰 Total: ₹${opts.total.toLocaleString('en-IN')}` : '',
    ``,
    `Driver details will be shared 30 min before pickup.`,
    `For any changes, call +91 93420 46010.`,
    ``,
    ...APP_URL_LINES(),
  ].filter(Boolean).join('\n');
}

export function tripReminderMessage(opts: {
  customerName?: string | null;
  pickup: string; drop: string;
  travelDate?: string | null;
}): string {
  return [
    `Hi ${opts.customerName || 'Sir/Madam'}, gentle reminder for your trip with *Bharat One Way Taxi*:`,
    ``,
    `📍 ${opts.pickup} → ${opts.drop}`,
    opts.travelDate ? `🗓️ ${opts.travelDate}` : '',
    ``,
    `Driver will reach the pickup point on time. Reply if any changes are needed.`,
    ``,
    ...APP_URL_LINES(),
  ].filter(Boolean).join('\n');
}

export function followUpMessage(opts: { customerName?: string | null }): string {
  return [
    `Hi ${opts.customerName || 'Sir/Madam'}, hope your last trip with *Bharat One Way Taxi* was comfortable.`,
    ``,
    `Need a cab again? We cover 100+ cities across South India — Chennai, Bangalore, Coimbatore, Madurai, Hyderabad, Kochi and more.`,
    ``,
    `Reply with your route to get a quick quote, or call +91 93420 46010.`,
    ``,
    ...APP_URL_LINES(),
  ].filter(Boolean).join('\n');
}
