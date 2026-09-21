# Product

## Stance

- Name: **SlipBook**
- Market: South Africa first, English UI, ZAR only at launch
- Tone: simple, mature, light-only. No ads, streaks, confetti, dark mode
- Disclaimer on **signup and every export** (see `03-COPY.md`)
- Privacy: do not sell data; do not use slips for ads or public model training; photos stay on device unless paid cloud

## Auth

- Google login
- Biometrics to reopen the app
- One login, many businesses (capped by plan), **siloed**
- No bookkeeper seats in v1

## Plans

| | Free | Paid R99/mo or R1,010/year (15% off) |
|---|---|---|
| Businesses | 1 | 3 (archived do not count) |
| Vehicles | 1 | 3 |
| AI reads / calendar month | 20, then manual allowed | 200 **per account** |
| Photos per expense | 1 | 2 |
| Recurring templates | 3 | 20 |
| Assets | 5 | 30 |
| Storage | Device only | Device + encrypted cloud |
| Excel / travel sheet | This month + previous month | Any month / FY / custom range |
| Slip image bundle + accountant link | No | Yes |
| Home-office annexure in pack | No | Yes |

**AI top-up:** R50 = 100 credits. Free and paid may buy. Used only after included monthly credits are exhausted. Bought credits last 12 months. Included credits reset monthly and do not roll.

Credits **only** pay for AI reads (each receipt photo, odometer photo, or file extract = 1). Credits do not unlock cloud, extra businesses, second photo slot, or year export.

**Cancel paid:** force a full pack download, then delete cloud photos after 30 days.

No ads.

## VAT (information only — not advice)

Per business at signup:

- Not registered / Voluntarily registered / Compulsorily registered
- VAT number if registered
- Financial year-end month

SARS context to display as help text only: from 1 April 2026 compulsory VAT if taxable supplies exceed R2.3 million in any consecutive 12 months; voluntary from R120,000; standard rate 15%.

If not registered: hide VAT fields.  
If registered: amount incl. VAT + VAT amount are **required** on each expense.

## Capture philosophy

- Shutter first (or file picker). No category-before-camera
- AI fills fields → human confirms on **one screen**
- Required fields visible; everything optional under **Additional information** (closed by default)
- After save: **no direct edit**. Use a structured **change request**
- Offline save always works locally. Cloud backup must never block leaving the camera

## Travel

- No Google Maps, no GPS, no background tracking
- Vehicles: registration required, nickname optional, make/model/year/colour optional under Additional information
- UI label: `Nickname · REG` (reg only if no nickname)
- Km: opening + closing odometer (type or two photos) **or** typed trip km
- Reason must be specific (reject “meeting” / “client” alone)
- Year-open and year-close odometer per vehicle

## Also in v1

- Recurring expense templates + confirm/skip card
- Asset register (no depreciation math)
- Home-office working paper (store % only, do not calculate the deduction)
- Evidence outstanding queue
- Year-open / year-close checklist
- Dashboard search
- Month health facts (not scores)
- Pack preview before export
- Mark sent to accountant → **seal** that period
- Duplicate warning (same day + amount + vendor)
- Poor-photo retake warning
- Slip date vs today if they differ
- Link expense ↔ trip
- Move slip to another business = change request
- Vendor autocomplete from that business’s history
- Decimal comma or point
- Sample row on first dashboard: `Example — delete me`

## Out of v1 (do not build)

Maps, GPS, bank feeds, invoicing, income logging, VAT201, tax estimates, payroll, bookkeeper seats, multi-currency UI, dark mode, ads, deductibility scores, chat-with-expenses, widgets that skip confirm, P&L.
