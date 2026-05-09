/**
 * POST /api/messages/click
 *
 * Records that the operator clicked a "Send via WhatsApp" (or Telegram, etc.) button
 * that opened a click-to-chat URL. We can't confirm delivery (the OS hands the
 * message to WhatsApp), but we log the intent so the activity timeline reflects
 * what was attempted.
 *
 * Optionally bumps lead status when the template implies a workflow transition.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

const schema = z.object({
  leadId: z.string().min(1),
  channel: z.enum(['WHATSAPP', 'TELEGRAM', 'SMS']).default('WHATSAPP'),
  toPhone: z.string().optional(),
  template: z.enum(['quote_click', 'booking_confirm_click', 'reminder_click', 'follow_up_click', 'first_contact_click']),
  body: z.string().min(1).max(4000),
});

const STATUS_TRANSITION: Record<string, string[]> = {
  // template name → allowed FROM-statuses → resulting TO-status (last entry)
  quote_click:           ['NEW', 'CONTACTED'],
  booking_confirm_click: ['QUOTED', 'CONTACTED', 'NEW'],
  reminder_click:        [],
  follow_up_click:       ['COMPLETED'],
  first_contact_click:   ['NEW'],
};
const NEXT_STATUS: Record<string, string> = {
  quote_click:           'QUOTED',
  booking_confirm_click: 'CONFIRMED',
  follow_up_click:       'FOLLOW_UP',
  first_contact_click:   'CONTACTED',
};

export async function POST(req: NextRequest) {
  await requireUser();
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation', details: parsed.error.flatten() }, { status: 422 });
  }
  const { leadId, channel, toPhone, template, body } = parsed.data;

  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return NextResponse.json({ error: 'lead not found' }, { status: 404 });

  const log = await db.messageLog.create({
    data: {
      leadId,
      channel,
      direction: 'OUTBOUND',
      toPhone: toPhone || lead.phone,
      template,
      body,
      status: 'clicked',
    },
  });

  const allowed = STATUS_TRANSITION[template];
  const next = NEXT_STATUS[template];
  if (next && allowed && allowed.includes(lead.status)) {
    await db.lead.update({ where: { id: leadId }, data: { status: next as any } });
  }

  return NextResponse.json({ ok: true, log });
}
