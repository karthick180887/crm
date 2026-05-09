# WhatsApp Cloud API — message templates

Submit these in **Meta Business Manager → WhatsApp Manager → Message Templates → Create Template**.

Approval typically completes in a few hours. Until approved you can still use the **click-to-chat** button in the CRM (works without Cloud API).

All four are **Utility** category, language **English (en)**.

---

## 1) `taxi_quote_v1`

Category: `UTILITY` · Language: `en` · Header: text "Your taxi quote"

**Body** (use `{{1}}` … `{{5}}` exactly):

```
Hello {{1}}, thank you for choosing Bharat One Way Taxi.

Trip: {{2}} → {{3}}
Vehicle: {{4}}
Estimated total: ₹{{5}} (incl. driver bata; tolls/parking extra)

Reply YES to confirm, or call +91 93420 46010.

📱 Download our app for faster booking:
https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share
```

**Recommended addition — CTA URL button** (cleaner than the inline link). In Meta's WhatsApp Manager → Buttons → **Visit website**:

| Field | Value |
|---|---|
| Button text | `Download app` |
| URL type   | Static |
| URL        | `https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share` |

If you add the button, drop the bottom two lines from the body to keep the message tight.

Example values for the preview:
- `{{1}}` = `Karthik`
- `{{2}}` = `Chennai`
- `{{3}}` = `Bangalore`
- `{{4}}` = `Sedan (Dzire/Aura)`
- `{{5}}` = `5,950`

Footer: `Bharat One Way Taxi · 100+ cities · 24x7`

---

## 2) `taxi_booking_confirm_v1`

Category: `UTILITY` · Language: `en`

**Body**:

```
Hi {{1}}, your booking with Bharat One Way Taxi is CONFIRMED.

{{2}} → {{3}}
Date: {{4}}
Total: {{5}}

Driver details will be shared 30 min before pickup. For changes, call +91 93420 46010.

📱 Download our app for faster booking:
https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share
```

**Recommended addition — CTA URL button** (cleaner than the inline link). Configure in Meta's WhatsApp Manager → Buttons → **Visit website**:

| Field | Value |
|---|---|
| Button text | `Download app` |
| URL type   | Static |
| URL        | `https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share` |

If you add the button, drop the bottom line from the body to avoid duplication.

---

## 3) `taxi_trip_reminder_v1`

Category: `UTILITY` · Language: `en`

**Body**:

```
Hi {{1}}, gentle reminder for your trip with Bharat One Way Taxi:

{{2}} → {{3}}
Date: {{4}}

Driver will reach the pickup point on time. Reply if any changes are needed.

📱 Download our app for faster booking:
https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share
```

---

## 4) `taxi_followup_v1`

Category: `MARKETING` · Language: `en`

**Body**:

```
Hi {{1}}, hope your last trip with Bharat One Way Taxi was comfortable.

Need a cab again? We cover 100+ cities across South India — Chennai, Bangalore, Coimbatore, Madurai, Hyderabad, Kochi and more.

📱 Download our app for faster booking:
https://play.google.com/store/apps/details?id=com.bharatonewaytaxi.customer&pcampaignid=web_share

Or reply with your route to get a quick quote — call +91 93420 46010.
```

**Recommended addition — same CTA button as above** (`Download app` → Play Store URL).

> Marketing templates require explicit user opt-in per WhatsApp policy. Only send to customers who have previously contacted you.

---

## Variables sent by the CRM

The variable mapping is in `app/api/whatsapp/send/route.ts`:

| Template                  | Body params (in order)                                                  |
|---------------------------|-------------------------------------------------------------------------|
| `taxi_quote_v1`           | name, pickupCity, dropCity, vehicleLabel, total                         |
| `taxi_booking_confirm_v1` | name, pickupCity, dropCity, formattedDate, formattedTotal               |
| `taxi_trip_reminder_v1`   | name, pickupCity, dropCity, formattedDate                               |
| `taxi_followup_v1`        | name                                                                    |

If you change the template body, keep the same number of `{{n}}` placeholders or update the route handler to match.
