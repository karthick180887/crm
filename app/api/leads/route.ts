/**
 * POST /api/leads — public webhook called by the website form (and other lead sources).
 * Authentication: shared secret in `x-webhook-secret` header (matches LEAD_WEBHOOK_SECRET).
 *
 * GET /api/leads — list leads (auth-gated by caller; this returns up to 100).
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { leadWebhookSchema } from '@/lib/schemas';
import { normalisePhoneIN } from '@/lib/utils';
import { sendTelegram } from '@/lib/telegram';
import { routeBetweenCities } from '@/lib/distance';
import { getCurrentUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  // Dual auth: either an external service with the shared secret,
  // or a logged-in operator (manual entry from the dashboard).
  const secret = req.headers.get('x-webhook-secret');
  const hasSecret = secret && secret === env.leadWebhookSecret();
  if (!hasSecret) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const parsed = leadWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const data = parsed.data;

  const phone = normalisePhoneIN(data.phone);
  if (!phone) {
    return NextResponse.json({ error: 'invalid phone — expecting Indian mobile' }, { status: 422 });
  }

  // Upsert customer by phone (the natural key in this business).
  const customer = await db.customer.upsert({
    where: { phone },
    create: { phone, name: data.name, email: data.email, city: data.pickupCity },
    update: {
      name: data.name ?? undefined,
      email: data.email ?? undefined,
    },
  });

  // Best-effort travelDate parse (accepts "2026-05-12" or "12/05/2026" or natural input).
  let travelDate: Date | null = null;
  if (data.travelDate) {
    const d = new Date(data.travelDate);
    if (!isNaN(d.getTime())) travelDate = d;
  }

  const lead = await db.lead.create({
    data: {
      phone,
      name: data.name,
      email: data.email,
      source: data.source ?? 'WEBSITE',
      tripType: data.tripType ?? 'ONE_WAY',
      pickupCity: data.pickupCity,
      pickupAddress: data.pickupAddress,
      pickupLat: data.pickupLat,
      pickupLng: data.pickupLng,
      dropCity: data.dropCity,
      dropAddress: data.dropAddress,
      dropLat: data.dropLat,
      dropLng: data.dropLng,
      travelDate,
      travelTime: data.travelTime,
      vehicleClass: data.vehicleClass,
      passengers: data.passengers,
      notes: data.notes,
      customerId: customer.id,
    },
  });

  // Fire-and-forget: route enrichment + Telegram alert (don't block 200 response).
  enrichAndNotify(lead.id).catch((e) => console.error('enrichAndNotify failed', e));

  return NextResponse.json({ ok: true, leadId: lead.id, shortCode: lead.shortCode }, { status: 201 });
}

async function enrichAndNotify(leadId: string) {
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;

  // Enrich with distance — prefer lat/lng (precise) over re-geocoding city names.
  if (!lead.distanceKm) {
    const { routeBetween } = await import('@/lib/distance');
    if (lead.pickupLat != null && lead.pickupLng != null && lead.dropLat != null && lead.dropLng != null) {
      const route = await routeBetween(
        { lat: lead.pickupLat, lng: lead.pickupLng },
        { lat: lead.dropLat, lng: lead.dropLng },
      );
      if (route) {
        await db.lead.update({
          where: { id: leadId },
          data: { distanceKm: route.distanceKm, estimatedDurationMin: route.durationMin },
        });
      }
    } else if (lead.pickupCity && lead.dropCity) {
      const route = await routeBetweenCities(lead.pickupCity, lead.dropCity);
      if (route) {
        await db.lead.update({
          where: { id: leadId },
          data: { distanceKm: route.distanceKm, estimatedDurationMin: route.durationMin },
        });
      }
    }
  }

  // Telegram alert to operator
  const fresh = await db.lead.findUnique({ where: { id: leadId } });
  if (!fresh) return;

  const lines = [
    `🆕 *New lead* — ${fresh.shortCode}`,
    `${fresh.name ? '*' + fresh.name + '*  ' : ''}${fresh.phone}`,
    fresh.pickupCity || fresh.dropCity ? `📍 ${fresh.pickupCity || '?'} → ${fresh.dropCity || '?'}` : '',
    fresh.travelDate ? `🗓️ ${fresh.travelDate.toDateString()}${fresh.travelTime ? ' ' + fresh.travelTime : ''}` : '',
    fresh.vehicleClass ? `🚖 ${fresh.vehicleClass}` : '',
    fresh.distanceKm ? `🛣️ ~${fresh.distanceKm} km` : '',
    fresh.notes ? `📝 ${fresh.notes}` : '',
  ].filter(Boolean);

  const appUrl = env.appUrl;
  await sendTelegram(lines.join('\n'), {
    inlineKeyboard: [
      [
        { text: 'Open in CRM', url: `${appUrl}/leads/${fresh.id}` },
        { text: 'Call', url: `tel:${fresh.phone}` },
      ],
      [
        { text: 'WhatsApp', url: `https://wa.me/${fresh.phone.replace(/\D/g, '')}` },
      ],
    ],
  });
}

export async function GET() {
  const leads = await db.lead.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: { quotes: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  return NextResponse.json({ leads });
}
