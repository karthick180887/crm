# Deployment guide — Vercel + Supabase

Total time: ~30 minutes for a first deploy.

## 1. Supabase (Postgres + Auth)

1. Create a free project at https://supabase.com → choose region **Mumbai (`ap-south-1`)** (lowest latency for Chennai).
2. Set a strong DB password — you'll paste it into env vars.
3. Project Settings → Database → **Connection string** → grab two URLs:
   - **Transaction pooler** (port `6543`, append `?pgbouncer=true&connection_limit=1`) → `DATABASE_URL`
   - **Session/direct** (port `5432`) → `DIRECT_URL`
4. Project Settings → API → grab:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key → `SUPABASE_SERVICE_ROLE_KEY` (server only — never expose)
5. Authentication → Users → **Add user** → enter your email + password. This is your CRM operator login.

## 2. Push the schema

From `D:\crm`:

```bash
copy .env.example .env.local      # then fill DATABASE_URL + DIRECT_URL
npm install
npx prisma db push
npm run db:seed
```

Open Supabase → Table editor — you should see `Lead`, `Customer`, `Quote`, `Booking`, `Reminder`, `MessageLog`, `PricingRule`.

## 3. Telegram bot

1. Open Telegram → talk to **@BotFather** → `/newbot` → choose a name/handle. Copy the token → `TELEGRAM_BOT_TOKEN`.
2. Add the bot to a group (or just open a 1-1 chat with it). Send any message.
3. Get the chat ID:
   ```
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```
   Look for `"chat":{"id":...}`. Negative IDs (e.g., `-1001234567890`) are groups/channels. → `TELEGRAM_OPERATOR_CHAT_ID`.
4. Pick any random string → `TELEGRAM_WEBHOOK_SECRET`.

## 4. WhatsApp Cloud API (Meta)

1. https://business.facebook.com → create a Business if you don't have one.
2. https://developers.facebook.com → My Apps → Create App → type **Business**.
3. Add product **WhatsApp**.
4. WhatsApp → API Setup → use the test phone number for now (it can message up to 5 verified numbers free), or add your own number (note: moving 9342046010 to Cloud API requires de-registering it from regular WhatsApp first — consider a separate number).
5. Note `Phone number ID` → `WHATSAPP_PHONE_NUMBER_ID` and `WhatsApp Business Account ID` → `WHATSAPP_BUSINESS_ACCOUNT_ID`.
6. Generate a **System User permanent token** (Business Settings → System Users → grant `whatsapp_business_messaging` and `whatsapp_business_management`) → `WHATSAPP_ACCESS_TOKEN`.
7. App → Settings → Basic → `App Secret` → `WHATSAPP_APP_SECRET`.
8. Pick any random string → `WHATSAPP_VERIFY_TOKEN`.
9. Submit the four message templates listed in [`whatsapp-templates.md`](whatsapp-templates.md). Approval usually takes a few hours.

## 5. Generate strong secrets

```powershell
# Run in PowerShell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])
```

Generate three: `LEAD_WEBHOOK_SECRET`, `CRON_SECRET`, and (if not already chosen) the Telegram + WA verify tokens.

## 6. Push the code to GitHub, then to Vercel

```bash
cd D:\crm
git init
git add .
git commit -m "initial CRM"
git branch -M main
git remote add origin <your repo>
git push -u origin main
```

In Vercel:

1. Import the repo.
2. Framework preset: **Next.js**. Build command: `npm run build` (already includes `prisma generate`).
3. Add **all** env vars from `.env.example` (paste the real values). Set `NEXT_PUBLIC_APP_URL` to the final domain after first deploy.
4. Deploy.

## 7. Wire up the webhooks (run once)

After the first deploy:

```powershell
# Set NEXT_PUBLIC_APP_URL to your live URL in your local .env first.
npm run telegram:set-webhook
```

Then in Meta → WhatsApp → Configuration → Webhooks:
- Callback URL: `https://YOUR-CRM.vercel.app/api/whatsapp/webhook`
- Verify token: value of `WHATSAPP_VERIFY_TOKEN`
- Subscribe to fields: `messages`.

Vercel Cron is wired automatically via [`vercel.json`](../vercel.json) (every 5 min hits `/api/cron/reminders`).

## 8. Patch the website

Follow [`site-integration.md`](site-integration.md) — it's a ~10-line addition to your existing Next.js site.

That's it. Submit a test enquiry from the website and watch:
1. A new row in Supabase `Lead` table.
2. A Telegram ping in your operator chat.
3. The lead in https://YOUR-CRM.vercel.app/leads.
