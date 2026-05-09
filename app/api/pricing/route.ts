/**
 * GET  /api/pricing — list all rules
 * PATCH /api/pricing — upsert one rule by vehicleClass
 *
 * Auth: requireUser (operators only).
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import type { VehicleClass } from '@prisma/client';
import { DEFAULT_RATES } from '@/lib/quote';

export const runtime = 'nodejs';

const schema = z.object({
  vehicleClass: z.enum(['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA']),
  ratePerKm: z.coerce.number().int().min(1).max(1000).optional(),
  bata: z.coerce.number().int().min(0).max(10000).optional(),
  minKm: z.coerce.number().int().min(0).max(5000).optional(),
  active: z.boolean().optional(),
});

export async function GET() {
  await requireUser();
  const rules = await db.pricingRule.findMany();
  return NextResponse.json({ rules });
}

export async function PATCH(req: NextRequest) {
  await requireUser();
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const { vehicleClass, ...patch } = parsed.data;

  const rule = await db.pricingRule.upsert({
    where: { vehicleClass: vehicleClass as VehicleClass },
    create: {
      vehicleClass: vehicleClass as VehicleClass,
      ratePerKm: patch.ratePerKm ?? DEFAULT_RATES[vehicleClass as VehicleClass],
      bata: patch.bata ?? 300,
      minKm: patch.minKm ?? 130,
      active: patch.active ?? true,
    },
    update: patch,
  });
  return NextResponse.json({ rule });
}
