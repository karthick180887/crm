import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { quoteRequestSchema } from '@/lib/schemas';
import { computeQuote, tollEstimate, DEFAULT_RATES } from '@/lib/quote';
import { routeBetweenCities } from '@/lib/distance';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requireUser();
  const body = await req.json();
  const parsed = quoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const { leadId } = parsed.data;
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return NextResponse.json({ error: 'lead not found' }, { status: 404 });

  const vehicleClass = parsed.data.vehicleClass ?? lead.vehicleClass ?? 'SEDAN';

  let distanceKm = parsed.data.distanceKm ?? lead.distanceKm ?? 0;

  // Prefer saved coordinates (from autocomplete) over re-geocoding city strings.
  if (!distanceKm) {
    if (lead.pickupLat != null && lead.pickupLng != null && lead.dropLat != null && lead.dropLng != null) {
      const { routeBetween } = await import('@/lib/distance');
      const route = await routeBetween(
        { lat: lead.pickupLat, lng: lead.pickupLng },
        { lat: lead.dropLat, lng: lead.dropLng },
      );
      if (route) {
        distanceKm = route.distanceKm;
        await db.lead.update({
          where: { id: leadId },
          data: { distanceKm: route.distanceKm, estimatedDurationMin: route.durationMin },
        });
      }
    } else if (lead.pickupCity && lead.dropCity) {
      const route = await routeBetweenCities(lead.pickupCity, lead.dropCity);
      if (route) {
        distanceKm = route.distanceKm;
        await db.lead.update({
          where: { id: leadId },
          data: { distanceKm: route.distanceKm, estimatedDurationMin: route.durationMin },
        });
      }
    }
  }

  if (!distanceKm) {
    const reasons: string[] = [];
    if (!lead.pickupCity) reasons.push('pickup city is empty');
    if (!lead.dropCity) reasons.push('drop city is empty');
    if (lead.pickupCity && lead.dropCity) {
      reasons.push(`could not resolve "${lead.pickupCity}" → "${lead.dropCity}" — check spelling, or type a distance manually in km`);
    }
    return NextResponse.json(
      { error: 'distance unavailable', reason: reasons.join('; ') || 'unknown' },
      { status: 422 },
    );
  }

  const ratePerKm = parsed.data.ratePerKm ?? DEFAULT_RATES[vehicleClass];
  const toll = parsed.data.toll ?? tollEstimate(lead.pickupCity, lead.dropCity, distanceKm);

  const breakdown = computeQuote({
    vehicleClass,
    distanceKm,
    ratePerKm,
    toll,
    extra: parsed.data.extra ?? 0,
  });

  const quote = await db.quote.create({
    data: {
      leadId,
      vehicleClass,
      ratePerKm,
      distanceKm: breakdown.distanceKm,
      bata: breakdown.bata,
      tollEstimate: breakdown.toll,
      extraCharges: breakdown.extra,
      total: breakdown.total,
      validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  if (lead.status === 'NEW' || lead.status === 'CONTACTED') {
    await db.lead.update({ where: { id: leadId }, data: { status: 'QUOTED' } });
  }

  return NextResponse.json({ quote, breakdown });
}
