# Hooking your existing website form into the CRM

Your site already does **two** things on submit (based on the recon):

1. Sends to Telegram (manually or via a server route).
2. Opens WhatsApp click-to-chat.

We add a **third** action: POST to the CRM's `/api/leads` webhook. This fires in parallel — if it fails, the existing flow still works (zero risk).

## Where the form lives

The site is Next.js (custom build, likely on Vercel). The booking form is somewhere like `components/BookingForm.tsx` and probably calls a server route like `pages/api/enquiry.ts` or an `app/api/enquiry/route.ts`. Find the file that currently sends data to Telegram.

## Patch (server-side, recommended)

Inside the same handler that already sends to Telegram, add this **after** the Telegram call so a CRM failure never breaks the existing flow:

```ts
// app/api/enquiry/route.ts (or wherever your enquiry handler is)
async function forwardToCRM(data: {
  name?: string; phone: string; email?: string;
  tripType?: 'ONE_WAY' | 'ROUND_TRIP' | 'AIRPORT' | 'LOCAL';
  pickupCity?: string; pickupAddress?: string;
  dropCity?: string; dropAddress?: string;
  travelDate?: string; travelTime?: string;
  vehicleClass?: 'HATCHBACK' | 'SEDAN' | 'ETIOS' | 'SUV' | 'INNOVA' | 'CRYSTA';
  passengers?: number; notes?: string;
}) {
  try {
    await fetch(`${process.env.CRM_URL}/api/leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': process.env.CRM_WEBHOOK_SECRET!,
      },
      body: JSON.stringify({ ...data, source: 'WEBSITE' }),
    });
  } catch (e) {
    // Never throw — existing flow must keep working.
    console.error('CRM forward failed', e);
  }
}

// Then inside your existing POST handler, after the Telegram step:
await forwardToCRM({
  name: form.name,
  phone: form.phone,            // raw — CRM normalises +91
  tripType: form.tripType,      // already 'ONE_WAY' / 'ROUND_TRIP' on your site
  pickupCity: form.pickup,
  dropCity: form.drop,
  travelDate: form.date,        // 'YYYY-MM-DD' or anything Date.parse can read
  travelTime: form.time,
  vehicleClass: form.vehicleClass,
  notes: form.notes,
});
```

Add two env vars to your **website's** Vercel project:

```
CRM_URL=https://YOUR-CRM.vercel.app
CRM_WEBHOOK_SECRET=<same value as LEAD_WEBHOOK_SECRET in the CRM>
```

## Test

```bash
curl -X POST https://YOUR-CRM.vercel.app/api/leads \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: YOUR_LEAD_WEBHOOK_SECRET" \
  -d '{
    "name": "Test User",
    "phone": "9876543210",
    "tripType": "ONE_WAY",
    "pickupCity": "Chennai",
    "dropCity": "Bangalore",
    "travelDate": "2026-05-20",
    "vehicleClass": "SEDAN"
  }'
```

You should get `{ "ok": true, "leadId": "...", "shortCode": "..." }`, see a new lead at `/leads`, and get a Telegram ping.

## Why webhook (not direct DB / shared API)

- The CRM is a separate Vercel project with its own Postgres.
- Your site shouldn't import Prisma or hold DB credentials — too much surface area.
- Webhook with shared secret = simple, idempotent, debuggable.

## Field-name compatibility

The webhook accepts most reasonable names — see `lib/schemas.ts` `leadWebhookSchema`. If your form uses different field names, just rename them in the `forwardToCRM` call. Anything beyond `phone` is optional.
