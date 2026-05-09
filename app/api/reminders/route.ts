import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { reminderSchema } from '@/lib/schemas';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requireUser();
  const body = await req.json();
  const parsed = reminderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const reminder = await db.reminder.create({
    data: {
      leadId: parsed.data.leadId || null,
      kind: parsed.data.kind,
      dueAt: new Date(parsed.data.dueAt),
      note: parsed.data.note,
    },
  });
  return NextResponse.json({ reminder });
}

export async function GET() {
  await requireUser();
  const reminders = await db.reminder.findMany({
    where: { done: false },
    orderBy: { dueAt: 'asc' },
    take: 100,
    include: { lead: { select: { id: true, shortCode: true, name: true, phone: true, pickupCity: true, dropCity: true } } },
  });
  return NextResponse.json({ reminders });
}
