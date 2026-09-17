# ReviveBot

Event-driven waitlist recovery for South African merchants. A booking cancellation triggers a POPIA-filtered waitlist match, a time-limited Yoco ZAR deposit link, an SMS Portal offer text, and an Upstash QStash hold timer that rolls to the next lead if unpaid.

## Stack

- **Next.js** (App Router) on Vercel
- **Supabase** PostgreSQL + RLS (service-role for webhooks)
- **Upstash QStash** for 15-minute offer expiry
- **Yoco Checkout API** for hosted ZAR payment links
- **SMS Portal** REST API for outbound SMS

## API MVP endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/webhooks/cancellation` | Match waitlist lead, create offer, Yoco link, SMS, schedule QStash |
| `POST` | `/api/webhooks/yoco` | `payment.succeeded` → mark offer paid, cancel timer |
| `POST` | `/api/webhooks/qstash/expire` | Expire unpaid offer, roll to next lead |
| `GET` | `/api/health` | Config / readiness probe |

Out of scope for this MVP: merchant dashboard UI, WhatsApp confirmations, Google Calendar slot locking.

## Setup

1. Create a Supabase project and run [`supabase/migrations/20260317120000_init.sql`](supabase/migrations/20260317120000_init.sql).
2. Copy [`.env.example`](.env.example) to `.env.local` and fill values.
3. Insert a merchant row (Yoco secret key + SMS Portal `clientId:apiSecret`) and POPIA-opted-in waitlist leads with encrypted phones (use the helpers in `src/lib/crypto/phone.ts` from a one-off script or seed).
4. Install and run:

```bash
npm install
npm run dev
```

5. Point booking cancellations at `POST /api/webhooks/cancellation` with header `Authorization: Bearer $CANCELLATION_WEBHOOK_SECRET`.

### Cancellation payload

```json
{
  "merchant_id": "uuid",
  "cancellation_time": "2026-03-17T12:00:00+02:00",
  "slot_start": "2026-03-17T14:00:00+02:00",
  "discounted_price_zar": 150,
  "discount_percent": 20
}
```

### Local mock mode

Set `REVIVEBOT_MOCK_EXTERNALS=true` to stub Yoco, SMS Portal, and QStash publish (still requires Supabase + `PHONE_ENCRYPTION_KEY` for a full dispatch).

## POPIA notes

Phone numbers are encrypted at rest with AES-256-GCM (`PHONE_ENCRYPTION_KEY`). Only `popia_opt_in = true` leads are contacted. Plaintext phones never leave the server except to SMS Portal at send time.
