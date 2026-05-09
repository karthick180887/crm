/**
 * WhatsApp Cloud API webhook.
 *  - GET: verification handshake (Meta sends a challenge once when you set the URL).
 *  - POST: incoming messages + delivery/read status updates.
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { env } from '@/lib/env';
import { db } from '@/lib/db';
import { normalisePhoneIN } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge');
  if (mode === 'subscribe' && token === env.wa.verifyToken()) {
    return new NextResponse(challenge ?? '', { status: 200 });
  }
  return NextResponse.json({ error: 'forbidden' }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const sig = req.headers.get('x-hub-signature-256');
  const appSecret = env.wa.appSecret();
  if (appSecret && sig) {
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(raw).digest('hex');
    try {
      if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
        return NextResponse.json({ error: 'bad signature' }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: 'bad signature' }, { status: 401 });
    }
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }

  const entries = body.entry ?? [];
  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const val = change.value ?? {};
      // Inbound messages
      for (const m of val.messages ?? []) {
        const fromPhone = normalisePhoneIN(m.from) ?? `+${m.from}`;
        const text = m.text?.body || `[${m.type}]`;
        const lead = await db.lead.findFirst({
          where: { phone: fromPhone },
          orderBy: { createdAt: 'desc' },
        });
        await db.messageLog.create({
          data: {
            leadId: lead?.id,
            channel: 'WHATSAPP',
            direction: 'INBOUND',
            fromPhone,
            body: text,
            externalId: m.id,
            status: 'received',
          },
        });
      }
      // Status updates (sent → delivered → read)
      for (const s of val.statuses ?? []) {
        await db.messageLog.updateMany({
          where: { externalId: s.id },
          data: { status: s.status },
        });
      }
    }
  }
  return NextResponse.json({ ok: true });
}
