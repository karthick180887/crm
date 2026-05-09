# Architecture

```
                       ┌─────────────────────────┐
                       │  bharatonewaytaxi.com   │   (existing Next.js site)
                       │     enquiry form        │
                       └──────────┬──────────────┘
                                  │  POST /api/leads
                                  │  + x-webhook-secret
                                  ▼
                       ┌─────────────────────────┐
                       │   CRM (Next.js, this)   │
                       │                         │
                       │  POST /api/leads        │ ─► Supabase Postgres
                       │  POST /api/quote        │      (Prisma)
                       │  POST /api/whatsapp/... │
                       │  POST /api/reminders    │
                       │  GET  /api/cron/...     │ ◄─ Vercel Cron (5 min)
                       └─────┬─────────────┬─────┘
                             │             │
                 fan-out     │             │
              ┌──────────────┘             └─────────────┐
              ▼                                          ▼
   ┌────────────────────┐                  ┌──────────────────────────┐
   │ Telegram bot ping  │                  │  WhatsApp Cloud API      │
   │ (operator inbox)   │                  │  (templated messages to  │
   │ + reminder pings   │                  │   customer's WhatsApp)   │
   └────────────────────┘                  └──────────────────────────┘
```

## Data model (Prisma)

- **Customer** — phone is the natural key. Aggregates `totalTrips` and `totalSpent` over time.
- **Lead** — a single enquiry. Linked to Customer (created/upserted on intake). Carries pickup/drop, vehicle, status, distance.
- **Quote** — many per lead (you can re-quote with a different vehicle). Snapshots the rate so price changes don't rewrite history.
- **Booking** — at most one per Lead. Created when customer confirms. Holds driver, vehicle no., GST.
- **Reminder** — `dueAt`, `done`, optional `leadId`. Cron pulls overdue rows.
- **MessageLog** — every WhatsApp/Telegram outbound + inbound, for auditing.
- **PricingRule** — per VehicleClass rate, bata, min km. Editable via Prisma Studio (UI editor is a future addition).

## Auth

- Supabase Auth (email/password or magic link).
- Server-rendered pages call `requireUser()` in `lib/auth.ts`.
- Public endpoints (lead webhook, WA webhook, TG webhook, cron) are gated by either:
  - shared secret in a header (lead, telegram, cron), or
  - signed payload (WhatsApp x-hub-signature-256).

## Why Next.js + Supabase, not (Hubspot|Zoho|Bitrix24)

Generic CRMs charge per seat and aren't shaped for this workflow:
- Per-km auto-quote with route lookup, ₹300 bata, toll heuristics.
- Telegram-native operator inbox.
- WhatsApp template messaging where Cloud API is free up to 1k convos/month.
- Indian phone normalisation and ₹ formatting everywhere.
- GST-ready Booking entity for corporate trips.

A focused ~2.5k LoC app fits the user's reality and stays free at this scale (Vercel Hobby + Supabase Free).

## What's deliberately not in v1

- **Driver assignment + dispatch** — only `Booking.driverName` text fields. A proper Driver/Vehicle model + assignment flow is v2 once the lead pipeline is proven.
- **Invoice PDF generation** — `Booking.invoiceNumber` is captured but PDF render is v2.
- **Marketing broadcasts** — `taxi_followup_v1` template is registered but a campaign UI is v2.
- **Mobile app** — the dashboard is mobile-first PWA-friendly already; a TWA wrapper is trivial later.
