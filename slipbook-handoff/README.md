# SlipBook — Cursor handoff

Build **only** what is in this folder. If a feature is not specified, do not add it.

SlipBook is a South African **digital logbook** for solopreneurs. Capture proof on the go. Hand a file to an accountant. It is **not** accounting software, a tax engine, a bank app, or a mileage GPS tracker.

## Read in this order

1. `00-PRODUCT.md` — stance, plans, limits, what is out
2. `01-DATA-MODEL.md` — entities and rules
3. `02-SCREENS.md` — IA, fields, Additional information pattern
4. `03-COPY.md` — locked strings
5. `04-EXPORTS.md` — Excel / PDF / seal
6. `05-ACCEPTANCE.md` — done means these checks pass
7. `../SlipBook_Product_Pack_v1.docx` — same brief in document form

## Suggested stack (you may swap if equivalent)

- Expo (React Native) + TypeScript
- Local SQLite (e.g. expo-sqlite + drizzle)
- On-device first; encrypted cloud only for **paid**
- Google Sign-In + device biometrics
- On-device image compression before any upload (~1600px JPEG)
- Vision/OCR behind a single `extractReceipt(image)` interface (cheap model first)
- Paystack for R99 / R1,010 / R50 credit packs (do not depend on store IAP for v1 logic)
- Light-only theme
- ZAR only in UI; store `currency = ZAR` so it can extend

## Two questions every screen must answer

1. Log this now?
2. Is this period ready to hand over?

If a control serves neither, do not put it on the main path.
