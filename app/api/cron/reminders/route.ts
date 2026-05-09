/**
 * Vercel Cron: GET /api/cron/reminders
 * Configure in vercel.json to run every 5 minutes.
 *
 * Fires Telegram pings for any reminder whose dueAt has passed and which has not yet been notified.
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { sendTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`.
  const auth = req.headers.get('authorization') || '';
  const expected = `Bearer ${env.cronSecret()}`;
  if (auth !== expected) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const now = new Date();
  const due = await db.reminder.findMany({
    where: { done: false, dueAt: { lte: now } },
    include: { lead: true },
    take: 50,
  });

  let sent = 0;
  for (const r of due) {
    const lines = [
      `⏰ *Reminder*${r.kind !== 'CALLBACK' ? ` — ${r.kind}` : ''}`,
      r.lead ? `${r.lead.name || ''}  ${r.lead.phone}` : '',
      r.lead && (r.lead.pickupCity || r.lead.dropCity) ? `📍 ${r.lead.pickupCity || '?'} → ${r.lead.dropCity || '?'}` : '',
      r.note ? `📝 ${r.note}` : '',
    ].filter(Boolean);

    const buttons: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
    if (r.lead) {
      buttons.push([
        { text: 'Open lead', url: `${env.appUrl}/leads/${r.lead.id}` },
        { text: 'Call', url: `tel:${r.lead.phone}` },
      ]);
      buttons.push([{ text: 'WhatsApp', url: `https://wa.me/${r.lead.phone.replace(/\D/g, '')}` }]);
    }
    buttons.push([{ text: '✅ Done', callback_data: `reminder:done:${r.id}` }]);

    const ok = await sendTelegram(lines.join('\n'), { inlineKeyboard: buttons });
    if (ok.ok) {
      sent++;
      // Mark notified by bumping dueAt by 6h to avoid spamming if the operator ignores it.
      // (Real "done" is set when the operator presses ✅ Done.)
      await db.reminder.update({
        where: { id: r.id },
        data: { dueAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
      });
    }
  }

  return NextResponse.json({ ok: true, processed: due.length, sent });
}
