import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendWhatsAppSchema } from '@/lib/schemas';
import { sendTemplate } from '@/lib/whatsapp';
import { quoteMessage, VEHICLE_LABELS } from '@/lib/quote';
import { requireUser } from '@/lib/auth';
import { fmtDate, inr } from '@/lib/utils';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requireUser();
  const body = await req.json();
  const parsed = sendWhatsAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const { leadId, template } = parsed.data;
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    include: { quotes: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  if (!lead) return NextResponse.json({ error: 'lead not found' }, { status: 404 });

  const to = lead.phone.replace(/\+/g, '');
  let templateName: string;
  let bodyParams: string[] = [];
  let preview: string;
  const q = lead.quotes[0];

  switch (template) {
    case 'quote': {
      if (!q) return NextResponse.json({ error: 'no quote yet — generate a quote first' }, { status: 400 });
      templateName = 'taxi_quote_v1';
      bodyParams = [
        lead.name || 'Sir/Madam',
        lead.pickupCity || '—',
        lead.dropCity || '—',
        VEHICLE_LABELS[q.vehicleClass],
        String(q.total),
      ];
      preview = quoteMessage({
        customerName: lead.name,
        pickup: lead.pickupCity || '—',
        drop: lead.dropCity || '—',
        travelDate: lead.travelDate ? fmtDate(lead.travelDate) : null,
        vehicleLabel: VEHICLE_LABELS[q.vehicleClass],
        q: {
          vehicleClass: q.vehicleClass,
          ratePerKm: q.ratePerKm,
          distanceKm: q.distanceKm,
          chargeableKm: q.distanceKm,
          baseFare: q.ratePerKm * q.distanceKm,
          bata: q.bata,
          toll: q.tollEstimate,
          extra: q.extraCharges,
          total: q.total,
        },
        tripType: lead.tripType,
      });
      break;
    }
    case 'booking_confirm': {
      templateName = 'taxi_booking_confirm_v1';
      bodyParams = [
        lead.name || 'Sir/Madam',
        lead.pickupCity || '—',
        lead.dropCity || '—',
        lead.travelDate ? fmtDate(lead.travelDate) : '—',
        q ? inr(q.total) : '—',
      ];
      preview = `Booking confirmed: ${bodyParams.join(' | ')}`;
      break;
    }
    case 'reminder': {
      templateName = 'taxi_trip_reminder_v1';
      bodyParams = [
        lead.name || 'Sir/Madam',
        lead.pickupCity || '—',
        lead.dropCity || '—',
        lead.travelDate ? fmtDate(lead.travelDate) : '—',
      ];
      preview = `Reminder for ${bodyParams.join(' | ')}`;
      break;
    }
    case 'follow_up': {
      templateName = 'taxi_followup_v1';
      bodyParams = [lead.name || 'Sir/Madam'];
      preview = `Follow-up to ${lead.name || 'customer'}`;
      break;
    }
  }

  const r = await sendTemplate({ to, template: templateName, bodyParams, language: 'en' });

  await db.messageLog.create({
    data: {
      leadId,
      channel: 'WHATSAPP',
      direction: 'OUTBOUND',
      toPhone: lead.phone,
      template: templateName,
      body: preview,
      externalId: r.messageId,
      status: r.ok ? 'sent' : 'failed',
      error: r.error,
    },
  });

  if (r.ok && template === 'quote' && lead.status !== 'CONFIRMED') {
    await db.lead.update({ where: { id: leadId }, data: { status: 'QUOTED' } });
    if (q) await db.quote.update({ where: { id: q.id }, data: { sentAt: new Date() } });
  }

  return NextResponse.json({ ok: r.ok, messageId: r.messageId, error: r.error });
}
