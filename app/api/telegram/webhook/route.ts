/**
 * Telegram bot webhook. Handles:
 *  - inline-button callbacks ("✅ Done" on a reminder)
 *  - operator slash commands (/today, /pending, /start)
 *  - free-text customer DMs → parsed into a Lead
 *  - operator forwarded enquiries → parsed into a Lead
 *
 * Set the webhook once after deploy: `npm run telegram:set-webhook`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { db } from '@/lib/db';
import { sendTelegram } from '@/lib/telegram';
import { parseLeadText } from '@/lib/parse-lead';
import { routeBetweenCities } from '@/lib/distance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-telegram-bot-api-secret-token');
  if (secret !== env.tg.webhookSecret()) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const update = await req.json();

  // 1) Callback button presses (e.g. "✅ Done" on a reminder)
  if (update.callback_query) {
    const data = update.callback_query.data as string;
    const chatId = String(update.callback_query.message?.chat?.id ?? '');
    if (data?.startsWith('reminder:done:')) {
      const id = data.slice('reminder:done:'.length);
      await db.reminder.update({
        where: { id },
        data: { done: true, doneAt: new Date() },
      }).catch(() => null);
      await sendTelegram('✅ Reminder marked done.', { chatId });
    }
    return NextResponse.json({ ok: true });
  }

  // 1.5) Channel posts — bot must be admin in the channel. We treat every post containing
  // a phone number as an enquiry. Slash commands in channels are ignored (channels broadcast).
  const channelPost = update.channel_post || update.edited_channel_post;
  if (channelPost?.text) {
    const text = channelPost.text.trim();
    const channelId = String(channelPost.chat?.id ?? '');
    const channelTitle = channelPost.chat?.title || channelId;
    const parsed = parseLeadText(text);
    if (!parsed.phone) {
      return NextResponse.json({ ok: true, skipped: 'no phone in channel post' });
    }
    const customer = await db.customer.upsert({
      where: { phone: parsed.phone },
      create: { phone: parsed.phone, name: parsed.name },
      update: { name: parsed.name ?? undefined },
    });
    const travelDate = parsed.travelDate ? new Date(parsed.travelDate) : null;
    const lead = await db.lead.create({
      data: {
        phone: parsed.phone,
        name: parsed.name,
        source: 'TELEGRAM',
        tripType: parsed.tripType ?? 'ONE_WAY',
        pickupCity: parsed.pickupCity,
        dropCity: parsed.dropCity,
        travelDate,
        travelTime: parsed.travelTime,
        vehicleClass: parsed.vehicleClass,
        notes: `[Telegram channel: ${channelTitle}]\n${parsed.notes ?? ''}`.slice(0, 2000),
        customerId: customer.id,
      },
    });
    enrichAndNotify(lead.id, null).catch((e) => console.error(e));
    return NextResponse.json({ ok: true, leadId: lead.id, source: 'channel' });
  }

  if (!update.message?.text) return NextResponse.json({ ok: true });

  const message = update.message;
  const text = message.text.trim();
  const chatId = String(message.chat.id);
  const fromChatId = String(message.from?.id ?? chatId);
  const operatorChatId = env.tg.operatorChatId();
  const isOperator = chatId === operatorChatId || fromChatId === operatorChatId;

  // 2) Slash commands (operator-only)
  if (text.startsWith('/')) {
    if (!isOperator) {
      await sendTelegram('Hi! Send your enquiry as a text message — name, phone, route and date.', { chatId });
      return NextResponse.json({ ok: true });
    }
    if (text === '/start' || text === '/help') {
      await sendTelegram(
        [
          '*Bharat One Way Taxi — CRM bot*',
          '',
          'You will get pings here for:',
          '• 🆕 new website leads',
          '• ⏰ callback reminders',
          '',
          'Commands:',
          '/today — leads created today',
          '/pending — open reminders',
          '',
          'Forward any customer enquiry to me and I will create a lead automatically.',
        ].join('\n'),
        { chatId },
      );
    } else if (text === '/today') {
      const since = new Date(); since.setHours(0, 0, 0, 0);
      const count = await db.lead.count({ where: { createdAt: { gte: since } } });
      const recent = await db.lead.findMany({
        where: { createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
      const lines = [
        `📊 ${count} lead${count === 1 ? '' : 's'} today`,
        ...recent.map((l) => `• ${l.shortCode.slice(0, 8)} ${l.name || l.phone} — ${l.pickupCity || '?'} → ${l.dropCity || '?'}`),
      ];
      await sendTelegram(lines.join('\n'), { chatId });
    } else if (text === '/pending') {
      const pending = await db.reminder.findMany({
        where: { done: false },
        orderBy: { dueAt: 'asc' },
        take: 10,
        include: { lead: true },
      });
      if (!pending.length) {
        await sendTelegram('No pending reminders. 🎉', { chatId });
      } else {
        const lines = pending.map((r) =>
          `• ${r.dueAt.toLocaleString('en-IN')} — ${r.lead?.name || r.lead?.phone || 'reminder'}${r.note ? ': ' + r.note : ''}`,
        );
        await sendTelegram(['*Pending reminders*', ...lines].join('\n'), { chatId });
      }
    }
    return NextResponse.json({ ok: true });
  }

  // 3) Free-text → try to parse as a lead.
  // Triggered by: a customer messaging the bot directly, OR the operator forwarding a chat into the bot,
  // OR text appearing in the operator group/channel.
  const forwarded = !!message.forward_from || !!message.forward_origin || !!message.forward_sender_name;
  const parsed = parseLeadText(text);

  if (!parsed.phone) {
    // Tell the customer / operator what we couldn't extract — do not silently drop.
    if (!isOperator) {
      await sendTelegram(
        'Thanks! Please share your *mobile number* and route (e.g., "Chennai to Bangalore on 15-May for 4 passengers"). One of our team will get back shortly.',
        { chatId },
      );
    } else {
      await sendTelegram('⚠️ No phone number found in that message — could not create a lead.', { chatId });
    }
    return NextResponse.json({ ok: true });
  }

  const customer = await db.customer.upsert({
    where: { phone: parsed.phone },
    create: { phone: parsed.phone, name: parsed.name },
    update: { name: parsed.name ?? undefined },
  });

  const travelDate = parsed.travelDate ? new Date(parsed.travelDate) : null;

  const lead = await db.lead.create({
    data: {
      phone: parsed.phone,
      name: parsed.name ?? (forwarded ? message.forward_sender_name : message.from?.first_name) ?? undefined,
      source: 'TELEGRAM',
      tripType: parsed.tripType ?? 'ONE_WAY',
      pickupCity: parsed.pickupCity,
      dropCity: parsed.dropCity,
      travelDate,
      travelTime: parsed.travelTime,
      vehicleClass: parsed.vehicleClass,
      notes: parsed.notes,
      customerId: customer.id,
    },
  });

  // Distance enrichment + operator alert (non-blocking)
  enrichAndNotify(lead.id, isOperator ? null : chatId).catch((e) => console.error(e));

  // Reply to whoever sent it
  if (isOperator) {
    await sendTelegram(`✅ Lead created: *${lead.shortCode.slice(0, 8)}* — ${lead.name || lead.phone}`, {
      chatId,
      inlineKeyboard: [[{ text: 'Open in CRM', url: `${env.appUrl}/leads/${lead.id}` }]],
    });
  } else {
    await sendTelegram(
      [
        `Thank you${parsed.name ? ' ' + parsed.name : ''}!`,
        `Your enquiry is registered (ref *${lead.shortCode.slice(0, 8)}*).`,
        `Our team will contact you on ${parsed.phone} shortly.`,
      ].join('\n'),
      { chatId },
    );
  }

  return NextResponse.json({ ok: true });
}

async function enrichAndNotify(leadId: string, customerChatId: string | null) {
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;

  if (lead.pickupCity && lead.dropCity && !lead.distanceKm) {
    const route = await routeBetweenCities(lead.pickupCity, lead.dropCity);
    if (route) {
      await db.lead.update({
        where: { id: leadId },
        data: { distanceKm: route.distanceKm, estimatedDurationMin: route.durationMin },
      });
    }
  }

  const fresh = await db.lead.findUnique({ where: { id: leadId } });
  if (!fresh) return;

  const lines = [
    `🆕 *Lead via Telegram* — ${fresh.shortCode.slice(0, 8)}`,
    `${fresh.name ? '*' + fresh.name + '*  ' : ''}${fresh.phone}`,
    fresh.pickupCity || fresh.dropCity ? `📍 ${fresh.pickupCity || '?'} → ${fresh.dropCity || '?'}` : '',
    fresh.travelDate ? `🗓️ ${fresh.travelDate.toDateString()}${fresh.travelTime ? ' ' + fresh.travelTime : ''}` : '',
    fresh.vehicleClass ? `🚖 ${fresh.vehicleClass}` : '',
    fresh.distanceKm ? `🛣️ ~${fresh.distanceKm} km` : '',
  ].filter(Boolean);

  await sendTelegram(lines.join('\n'), {
    inlineKeyboard: [
      [
        { text: 'Open in CRM', url: `${env.appUrl}/leads/${fresh.id}` },
        { text: 'Call', url: `tel:${fresh.phone}` },
      ],
      [{ text: 'WhatsApp', url: `https://wa.me/${fresh.phone.replace(/\D/g, '')}` }],
    ],
  });
}
