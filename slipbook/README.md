# SlipBook

South African digital logbook for solopreneurs. Capture proof on the go. Hand a file to an accountant.

This is **not** accounting software, a tax engine, a bank app, or a mileage GPS tracker.

Product brief: [`../slipbook-handoff`](../slipbook-handoff).

## Stack

- Expo SDK 57 + TypeScript + Expo Router
- Local SQLite (`expo-sqlite`)
- Vision behind a single `extractReceipt(image)` port (`src/domain/extractReceipt.ts`)
- Light theme, English, ZAR

## Run

```bash
cd slipbook
npm install
npm test
npx expo start
```

Web (for local review): `npx expo start --web`

## v1 behaviour that is locked

- Shutter first. One confirm screen. Optional fields under **Additional information**.
- No in-place edits after save — change requests only.
- On-device first. Cloud backup is paid-only and never blocks save.
- Credits only pay for AI reads.
- Free Excel is this month + previous month. Anything else is the year-pack paywall.

Google Sign-In, Paystack, and encrypted cloud uploads are wired as ports. Without vendor keys, Continue with Google creates a local on-device session, and the R99 / R50 buttons apply the plan and credit pack locally so the logbook can be used.
