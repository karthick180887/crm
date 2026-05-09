# Telegram bot

The bot does **four** things:

1. Pings you (in a chat or group) **every time a new lead arrives** with quick-action buttons.
2. Pings you for **due reminders** (callbacks, follow-ups) every 5 minutes.
3. Responds to a few **slash commands** so you can query the CRM from inside Telegram.
4. **Ingests leads automatically from a Telegram channel** where it is admin — see [Channel ingestion](#channel-ingestion-pull-leads-from-an-existing-telegram-channel) below.

## Setup (5 min)

1. Open Telegram, message **@BotFather**, send `/newbot`. Choose a name (e.g. *Bharat Taxi Ops*) and a unique username (e.g. *bharat_taxi_ops_bot*). Save the **token**.
2. Either DM the bot directly, or add it to a private group with your team and **promote it to admin**.
3. Send any message in that chat (e.g. `/start`).
4. Visit `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser to see the chat ID. Negative IDs are group chats. Save it as `TELEGRAM_OPERATOR_CHAT_ID`.
5. Pick any random string → `TELEGRAM_WEBHOOK_SECRET` (this stops random people from posting fake updates).
6. After deploying the CRM, run from the project root:
   ```bash
   npm run telegram:set-webhook
   ```

## Slash commands

Send these to the bot:

| Command   | Result                                              |
|-----------|-----------------------------------------------------|
| `/start`  | shows help                                          |
| `/today`  | leads created since midnight (count + last 10)      |
| `/pending`| open reminders, sorted by due time                  |

## Inline buttons

When a reminder fires, you'll see three buttons:
- **Open lead** → deep-link to the CRM lead page
- **Call** → opens the dialer with the customer's number
- **WhatsApp** → opens wa.me chat
- **✅ Done** → marks the reminder complete (no app switch)

## Channel ingestion — pull leads from an existing Telegram channel

If your website already posts enquiries to a Telegram **channel** (broadcast type — only admins post), the bot can read those posts and create CRM leads automatically. You don't need to touch the website.

### Setup (3 minutes, one-time)

1. **Open the channel in Telegram** (mobile or desktop).
2. Tap the channel name → **Manage channel** (or the gear icon) → **Administrators** → **Add admin**.
3. Search for your bot's username (e.g. `bharat_taxi_ops_bot`) and tap it.
4. Grant the **default admin permissions**. The bot only needs to *read* posts — `Post messages` is optional unless you want it to also reply in the channel. **Save**.
5. Done. The bot now receives every new post in the channel as a `channel_post` update on the existing webhook (no extra setup).

> **Channel vs Group?** A *channel* is one-way (only admins post). If your enquiries land in a group instead, just add the bot as a regular member — group messages already flow through `message` updates.

### What gets created

Each new channel post is parsed by `lib/parse-lead.ts`. The parser looks for:

- **Phone** (Indian mobile, with or without `+91`) — required, posts without a phone are silently skipped
- Route ("Chennai to Bangalore", "Chennai - Bangalore", "from X to Y", "X → Y")
- Travel date (`15-05-2026`, `15/05/2026`, `15 May 2026`, `today`, `tomorrow`)
- Travel time (`8am`, `08:00`, `14:30`, `8:30 PM`)
- Vehicle keywords (Crysta, Innova, SUV/Ertiga, Sedan/Dzire, etc.)
- Trip type ("round trip", "one way", "airport")

If a phone is found, a Customer + Lead is created with `source = TELEGRAM`. The notes include a `[Telegram channel: <channel name>]` prefix so you can see where it came from. The operator gets the usual new-lead Telegram ping with **Open in CRM / Call / WhatsApp** buttons.

### After adding the bot

Re-register the webhook so Telegram knows we want `channel_post` updates:

```bash
npm run telegram:set-webhook
```

(One-shot per deploy. Subsequent posts flow automatically.)

### Test it

1. Post a test message in your channel:
   ```
   Karthik 9876543210 Chennai to Bangalore on 15-May, Sedan
   ```
2. Within ~1 second, the lead appears at /leads with `source = TELEGRAM` and the operator chat gets a ping with the parsed details.

### Limitations

- The parser is heuristic. If your existing channel posts use a wildly different format, you'll need to extend `lib/parse-lead.ts`.
- Posts without a phone number are dropped (no false leads).
- No dedup — if a website webhook *also* fires for the same enquiry, you'll get two leads. Pick one intake path or merge in the CRM.

---

## Why not Telegraf?

Telegraf and grammY are great, but they're heavyweight for our needs (dispatch + scenes + middleware). The CRM only needs `sendMessage`, `setWebhook`, and a small `if/else` over `update.message.text` and `update.callback_query.data`. The hand-rolled client in `lib/telegram.ts` is ~50 lines and dependency-free.
