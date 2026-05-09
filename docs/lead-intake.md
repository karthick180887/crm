# How leads enter the CRM

There are **5 paths** by which a lead can reach the CRM. Pick the ones that match how you actually receive enquiries today.

| # | Source | Path | Setup |
|---|---|---|---|
| 1 | bharatonewaytaxi.com booking form | `POST /api/leads` (webhook) | Patch your site — see below |
| 2 | Customer DMs your Telegram bot | Telegram webhook → free-text parse | Bot already wired; share the bot link |
| 3 | Operator forwards an old chat into the bot | Telegram webhook → free-text parse | Same bot; just forward the message |
| 4 | Customer WhatsApps your business number | WhatsApp Cloud API webhook | After Meta approval |
| 5 | Phone calls / walk-ins | Operator clicks **+ New lead** in the CRM UI | Already there |

All five paths converge into the same `Lead` table with a `source` column so you can track which channel performs best.

---

## 1) Website form

**Goal:** every submission on bharatonewaytaxi.com creates a CRM lead automatically.

### What you (or your developer) does

1. Open your site repo. Find the file that currently sends to Telegram. It's a server route — probably `app/api/enquiry/route.ts` or `pages/api/enquiry.ts`.
2. After the existing Telegram step, add a parallel POST to the CRM:

```ts
// inside your existing handler, AFTER the Telegram send
try {
  await fetch(`${process.env.CRM_URL}/api/leads`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-webhook-secret': process.env.CRM_WEBHOOK_SECRET!,
    },
    body: JSON.stringify({
      name: form.name,
      phone: form.phone,
      tripType: form.tripType,           // 'ONE_WAY' | 'ROUND_TRIP' | 'AIRPORT' | 'LOCAL'
      pickupCity: form.pickup,
      dropCity: form.drop,
      travelDate: form.date,             // 'YYYY-MM-DD'
      travelTime: form.time,             // '14:30'
      vehicleClass: form.vehicleClass,   // 'HATCHBACK' | 'SEDAN' | 'ETIOS' | 'SUV' | 'INNOVA' | 'CRYSTA'
      notes: form.notes,
      source: 'WEBSITE',
    }),
  });
} catch (e) {
  console.error('CRM forward failed (existing Telegram flow unaffected):', e);
}
```

3. In the **website's** Vercel project (not the CRM's), set:
   - `CRM_URL=https://your-crm.vercel.app`  (or your ngrok URL while testing locally)
   - `CRM_WEBHOOK_SECRET=<same value as LEAD_WEBHOOK_SECRET in the CRM env>`

The existing Telegram flow keeps working — a CRM failure is silently caught and never breaks the customer-facing form.

### Test it

```bash
curl -X POST https://your-crm.vercel.app/api/leads \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: YOUR_LEAD_WEBHOOK_SECRET" \
  -d '{
    "name":"Test","phone":"9876543210",
    "pickupCity":"Chennai","dropCity":"Bangalore",
    "travelDate":"2026-05-20","vehicleClass":"SEDAN"
  }'
```

You should get `{"ok":true,"leadId":"...","shortCode":"..."}`.

### Local test without a website

Open <http://localhost:3000/test-form.html> while `npm run dev` is running. Secret is `local-lead-secret`.

---

## 2) Customer messages your Telegram bot directly

**Goal:** anyone who messages your bot (e.g., from a "Chat with us" button on your site, or a QR code on cars) automatically becomes a lead.

### Setup once

```powershell
# After the CRM is deployed and TELEGRAM_BOT_TOKEN is in env:
npm run telegram:set-webhook
```

Then **share the bot link** publicly: `https://t.me/your_bot_username` (the username you chose with @BotFather).

### How it works

When a customer messages your bot:

```
Hi, I need a taxi from Chennai to Bangalore on 15-May. My number is 9876543210, want a Sedan for 4 people.
```

The bot:
1. Extracts `+919876543210`, `Chennai → Bangalore`, `2026-05-15`, `SEDAN` from the text.
2. Creates a Lead (`source = TELEGRAM`).
3. Replies to the customer with a confirmation: *"Thank you! Your enquiry is registered (ref a3f2c1d8). Our team will contact you on +919876543210 shortly."*
4. Pings your operator chat with the parsed lead details and Open / Call / WhatsApp buttons.

If the customer's message has no recognisable phone number, the bot asks them to share it — it doesn't silently drop the message.

The parser is in `lib/parse-lead.ts` and recognises:
- Indian mobile numbers (with or without `+91`)
- "X to Y", "X - Y", "from X to Y", "X → Y" routes
- Dates: `15-05-2026`, `15/05/2026`, `15 May 2026`, `today`, `tomorrow`
- Times: `8am`, `08:00`, `14:30`, `8:30 PM`
- Vehicle hints: Crysta, Innova, SUV/Ertiga/Xylo, Etios, Sedan/Dzire/Aura, Mini/Indica/Swift
- Trip type: "round trip", "one way", "airport", "local"

---

## 3) Forward enquiries from another chat into the bot

**Goal:** you have an existing Telegram channel/group/DM where leads land today. Migrate them by forwarding into the new bot.

1. Open the old chat in Telegram.
2. Long-press any message → **Forward** → pick your bot.
3. The bot parses it and replies `✅ Lead created: a3f2c1d8 — Karthik 9876543210` with an "Open in CRM" button.

This is also useful for one-off batch migration — forward a backlog of 50 messages, get 50 leads.

---

## 4) WhatsApp Cloud API inbound

**Goal:** when a customer messages your business WhatsApp number (after you finish Cloud API setup), they become a lead.

Currently the WhatsApp webhook in `app/api/whatsapp/webhook/route.ts` **logs** inbound messages but does not auto-create leads — because WhatsApp business policy requires you only message a number that messaged you in the last 24 hours, so we want a clean log first. Once Cloud API is approved, you can opt in to auto-creation by adding the same `parseLeadText()` call we use for Telegram. The hook is documented at the bottom of that file.

For now, every inbound WhatsApp message attaches to its existing Lead (matched by phone) so you see the conversation in the lead detail page.

---

## 5) Manual entry (phone calls, walk-ins)

In the CRM, **Leads → + New lead**. Enter what the customer told you on the phone. Source defaults to `PHONE`, but you can pick `WALK_IN`, `REFERRAL`, etc. The lead lands in the same pipeline.

---

## Deploying for production lead intake

The website webhook + Telegram bot only work if the CRM is **reachable from the public internet**. You have two choices:

### Option A: Deploy to Vercel (recommended, free)

Follow `docs/deploy.md`. Result: a stable `https://your-crm.vercel.app` URL. Plug that into the website's `CRM_URL` env var and into the Telegram `setWebhook` call.

### Option B: Tunnel localhost while you test

Use [ngrok](https://ngrok.com) or [cloudflared](https://github.com/cloudflare/cloudflared) — both have free tiers.

```powershell
# After installing ngrok and signing up:
ngrok http 3000
```

You'll get a URL like `https://xxxx-xx.ngrok-free.app`. Use that as your `CRM_URL` for the site, and pass it to `npm run telegram:set-webhook` after setting `NEXT_PUBLIC_APP_URL=https://xxxx-xx.ngrok-free.app` in your shell.

The free ngrok URL changes every time you restart it — use it for testing, not production.

---

## Operator → Telegram — what you'll see

For every new lead from any source, you get a Telegram message like:

```
🆕 New lead — a3f2c1d8
*Karthik*  +919876543210
📍 Chennai → Bangalore
🗓️ Thu May 15 2026 08:00
🚖 SEDAN
🛣️ ~350 km

[ Open in CRM ]  [ Call ]
[ WhatsApp ]
```

`/today` shows leads since midnight, `/pending` shows open reminders.
