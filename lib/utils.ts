import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** ITU-T country dial codes the CRM most commonly sees. Add more as needed — the validator
 *  doesn't depend on this list, it's only used for friendlier display formatting. */
const COUNTRY_CODES = ['1', '7', '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98', '212', '213', '216', '218', '220', '221', '233', '234', '249', '251', '254', '255', '256', '260', '263', '353', '358', '359', '370', '371', '372', '380', '420', '421', '852', '853', '855', '856', '880', '886', '960', '961', '962', '963', '964', '965', '966', '967', '968', '970', '971', '972', '973', '974', '975', '976', '977', '992', '993', '994', '995', '996', '998'];

/**
 * Normalise any phone input to E.164 ("+919876543210" / "+14155552671" / etc).
 *
 * Accepts:
 *   - Bare 10-digit Indian mobiles: "9876543210" → "+919876543210"
 *   - Indian with country code: "+91 98765 43210" / "0091 98765 43210" / "91 9876543210" (12 digits)
 *   - Indian with leading 0: "09876543210" → "+919876543210"
 *   - Any international format with `+` prefix: "+1 415 555 2671" → "+14155552671"
 *
 * For non-Indian numbers you must supply the `+` prefix. Without `+` the input is treated
 * as Indian. Returns null on inputs that are obviously not phone numbers (length,
 * non-digit content, invalid Indian mobile prefix).
 */
export function normalisePhone(raw: string | null | undefined, defaultCountry: 'IN' = 'IN'): string | null {
  if (!raw) return null;
  let p = String(raw).trim();
  if (!p) return null;
  // Convert "00..." (international dial-out prefix used in many countries) to "+...".
  if (p.startsWith('00')) p = '+' + p.slice(2);
  // Strip everything except digits and a leading +.
  const hasPlus = p.startsWith('+');
  p = (hasPlus ? '+' : '') + p.replace(/[^\d]/g, '');

  if (hasPlus) {
    // International format — sanity-check length and that we recognise the country dial code.
    if (!/^\+\d{7,15}$/.test(p)) return null;
    const digits = p.slice(1);
    const cc = COUNTRY_CODES.find((c) => digits.startsWith(c));
    if (!cc) return null;
    const subscriber = digits.slice(cc.length);
    if (subscriber.length < 4 || subscriber.length > 14) return null;
    return p;
  }

  // No '+': treat as Indian. Strip "91" / "0" prefix, validate 10-digit mobile.
  if (p.startsWith('91') && p.length === 12) p = p.slice(2);
  else if (p.startsWith('0')) p = p.slice(1);
  if (p.length !== 10) return null;
  if (!/^[6-9]/.test(p)) return null;
  return `+91${p}`;
}

/** Backward-compat shim. Equivalent to `normalisePhone(raw, 'IN')`. */
export function normalisePhoneIN(raw: string | null | undefined): string | null {
  return normalisePhone(raw, 'IN');
}

/** Pretty-print E.164 with the country code split off: "+91 93420 46010", "+1 415 555 2671". */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '—';
  if (!e164.startsWith('+')) return e164;
  const digits = e164.slice(1);
  const cc = COUNTRY_CODES.find((c) => digits.startsWith(c));
  if (!cc) return e164;
  const sub = digits.slice(cc.length);
  // India: 10-digit subscriber → "5 5" split (e.g. "93420 46010")
  if (cc === '91' && sub.length === 10) return `+${cc} ${sub.slice(0, 5)} ${sub.slice(5)}`;
  // US/Canada: 10-digit subscriber → "(NPA) NXX-XXXX"
  if (cc === '1' && sub.length === 10) return `+${cc} (${sub.slice(0, 3)}) ${sub.slice(3, 6)}-${sub.slice(6)}`;
  // UK 10/11-digit: split into 4+
  if (cc === '44' && sub.length >= 9) return `+${cc} ${sub.slice(0, sub.length - 6)} ${sub.slice(sub.length - 6, sub.length - 4)} ${sub.slice(sub.length - 4)}`;
  // Default: country code + groups of 3-4
  return `+${cc} ${sub.replace(/(\d{3})(?=\d)/g, '$1 ')}`;
}

/** Indian-style currency formatter. */
export function inr(n: number | null | undefined): string {
  if (n == null) return '—';
  return '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));
}

/** Indian date formatter (e.g., "08 May 2026, 02:30 PM"). */
export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function relTime(d: Date | string | null | undefined): string {
  if (!d) return '';
  const dt = typeof d === 'string' ? new Date(d) : d;
  const diffMs = Date.now() - dt.getTime();
  const sec = Math.round(diffMs / 1000);
  if (Math.abs(sec) < 60) return 'just now';
  const min = Math.round(sec / 60);
  if (Math.abs(min) < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (Math.abs(hr) < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (Math.abs(day) < 30) return `${day}d ago`;
  return fmtDate(dt);
}
