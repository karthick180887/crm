# Bharat One Way Taxi — CRM

A purpose-built CRM for an Indian intercity one-way taxi business.

**Stack:** Next.js 14 (App Router) · Postgres on Supabase · Prisma · Tailwind · WhatsApp Cloud API · Telegram Bot · Vercel hosting + Vercel Cron.

## Why this exists

Leads from the website used to land in Telegram with no structure. This CRM:

1. Receives the same form submissions via webhook → builds a structured pipeline.
2. Auto-computes per-km quotes (OSRM distance × vehicle rate + ₹300 bata + toll estimate).
3. One-click WhatsApp follow-ups (Cloud API templates + click-to-chat fallback).
4. Telegram bot pings the operator on every new lead and every callback reminder.
5. Customer DB keyed by phone number — see lifetime trips and revenue per customer.

## Quick start (local, against Supabase)

Local dev hits a real Supabase project — no Docker, no local Postgres. Use a dedicated
"crm-dev" project on the free tier so you don't write to prod data.

1. Create a Supabase project at <https://supabase.com> (region: **Mumbai `ap-south-1`** for Chennai latency).
2. Copy `.env.example` → `.env` and fill the five Supabase values:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API.
   - DB password — Project Settings → Database (set/reset there). Drop it into `DATABASE_URL` and `DIRECT_URL`.
   - Region — shown on the project home page; goes into the `aws-0-REGION.pooler.supabase.com` host.
3. Add a CRM operator: Supabase → Authentication → Users → **Add user** (email + password).
4. Then:

```powershell
cd D:\crm
npm install
npx prisma db push              # creates tables in Supabase
npm run db:seed                 # inserts pricing rules
npm run dev                     # http://localhost:3000
```

- App: <http://localhost:3000/leads> (auto-redirected from `/`). Log in with the user you created.
- DB browser: Supabase Dashboard → Table editor.
- Test the lead webhook: <http://localhost:3000/test-form.html> — secret defaults to `local-lead-secret`.

When you're ready to deploy to production, follow [`docs/deploy.md`](docs/deploy.md).

## Documentation index

| Doc                                            | What it covers                                              |
|------------------------------------------------|-------------------------------------------------------------|
| [`docs/deploy.md`](docs/deploy.md)             | Deploy to Vercel + Supabase from scratch                    |
| [`docs/lead-intake.md`](docs/lead-intake.md)   | All 5 ways leads enter the CRM (form, Telegram, WhatsApp, manual)  |
| [`docs/site-integration.md`](docs/site-integration.md) | Patch your existing Next.js site form to feed the CRM |
| [`docs/whatsapp-templates.md`](docs/whatsapp-templates.md) | Exact WhatsApp Cloud API templates to submit         |
| [`docs/telegram-bot.md`](docs/telegram-bot.md) | Set up the operator's Telegram bot + webhook                |
| [`docs/architecture.md`](docs/architecture.md) | How the pieces fit together                                 |

## Project layout

```
app/
  (app)/             auth-gated CRM UI (leads, customers, reminders, settings)
  api/               webhooks + JSON APIs
  login/             Supabase auth
lib/                 db, auth, quote engine, distance, whatsapp, telegram
prisma/schema.prisma data model
scripts/             one-shot setup scripts
docs/                operator + integration guides
```
