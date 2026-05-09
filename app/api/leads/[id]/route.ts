import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { updateLeadSchema } from '@/lib/schemas';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  await requireUser();
  const lead = await db.lead.findUnique({
    where: { id: params.id },
    include: {
      quotes: { orderBy: { createdAt: 'desc' } },
      reminders: { orderBy: { dueAt: 'asc' } },
      messages: { orderBy: { createdAt: 'desc' }, take: 50 },
      booking: true,
      customer: true,
    },
  });
  if (!lead) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ lead });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  await requireUser();
  const body = await req.json();
  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const { travelDate, ...rest } = parsed.data;
  const updated = await db.lead.update({
    where: { id: params.id },
    data: {
      ...rest,
      travelDate: travelDate ? new Date(travelDate) : undefined,
      // If lat/lng cleared, also clear distance so it gets recomputed.
      ...(rest.pickupLat != null || rest.dropLat != null ? { distanceKm: null, estimatedDurationMin: null } : {}),
    },
  });

  // Propagate operator-edited fields to the linked Customer so /customers
  // reflects the latest name (Customer is the source of truth for that page).
  if (parsed.data.name !== undefined && updated.customerId) {
    const trimmed = parsed.data.name.trim();
    await db.customer.update({
      where: { id: updated.customerId },
      data: { name: trimmed || null },
    });
  }

  return NextResponse.json({ lead: updated });
}
