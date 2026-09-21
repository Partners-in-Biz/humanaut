# Design Context — SlipBook

Client: SlipBook · Domain/slug: slipbook · Updated: 2026-09-21
Source: SlipBook Cursor handoff (v1), PiB impeccable-design-discipline skill, live repo scan

## Platform & surface inventory

SlipBook is a South African solopreneur **mobile logbook**. v1 surfaces are operate screens in an Expo Router app (web + native), not a marketing site:

- Cover: sign-in, lock
- Book: dashboard (the cashbook), expense/trip rows and detail
- Capture: shutter, confirm expense, confirm trip
- File: export, evidence outstanding, year-open/year-close
- Setup: business create/picker, settings, vehicles, assets, home office, recurring
- Commerce: paywall, credits, cancel paid
- Exception: change request (posted rows are not edited in place)

## Users

English-speaking SA solopreneurs keeping proof for an accountant. Primary jobs:

1. Photograph a slip and confirm amount, date, category
2. See this month in a book they trust
3. Hand over a file (Excel/PDF) without becoming a bookkeeper

They are not CFOs. They do not want dashboards, funnels, or cheer.

## Positioning

A cashbook you already understand, on this phone. Capture proof. Hand over a file.

Distinct from accounting SaaS: on-device first, shutter-first, ZAR, posted rows, change requests, no tax calculation.

## Evidence

- v1 copy is locked in `src/domain/copy.ts` and must ship verbatim (including em dashes in those strings).
- First browser pass proved capture → confirm → save → dashboard row, with "Saved on this phone".
- Cream/Georgia/rounded-card UI read as generic warm SaaS, not a logbook. This pass replaces that.

## Voice

Blunt, local, paper-honest. Short sentences. No pep. No "your journey".

Do: use locked COPY strings; "slip", "logbook", "this phone", "year pack".
Don't: invent cheerier variants; call it accounting; use em dashes in *new* UI chrome (locked copy is the exception).

## Anti-references

- Stripe / Linear / Notion dashboards
- Inter / Geist / Fraunces / Plus Jakarta marketing sites
- Pill chips, nested white cards, uppercase kickers, glassmorphism
- Purple AI palettes, gradient text, italic serif heroes
- Soft "wellness ledger" cream-and-sage templates

## Surface modes

| Surface | Mode | Job |
| --- | --- | --- |
| Sign-in / lock | Experience (cover) | Feel like opening a real book, then get in |
| Dashboard | Operate | Scan the month; log the next slip |
| Capture / confirm | Operate | Shutter, then write the row |
| Export / settings / lists | Operate | Find the task; no marketing chrome |
| Paywall / credits | Persuade (quiet) | Price is the sentence; no confetti |

Operate wins. Density over decoration. One primary stamp per screen.
