# Screens

Light theme only. Active business name always visible on logged-in screens. Primary action is one obvious button.

## Pattern: Additional information

One screen. Required fields visible. Optional fields in a collapsed disclosure labelled **Additional information**. If the user opens it, keep it open for the rest of that session.

## Auth

- Google button
- After first login, lock screen uses biometrics; fallback Google

## Business picker

- Shown only if active businesses > 1
- Copy: `Hi {firstName}, which business are you working in today?`
- Last-used at top

## Create business

Visible: name, FY-end month, VAT status, VAT number if registered  
Additional: trading name, accountant email, notes

## Dashboard

- Period: Last 7 days | This month | This financial year | Custom
- KPI: spent, slip count, business km, evidence outstanding
- Charts: category donut, monthly bars in FY, vs last year
- Month health lines (only if true): missing photos; `{nickname}: no opening km`; home office m² not set
- Search, one box
- Buttons: **Log expense**, Log trip, Export
- Empty/first week: example row + `Log the next slip you get`

## Camera (expense)

- Immediate shutter after first successful save in the install
- Controls: close, shutter, pick file, Log without slip
- Do **not** show credit remaining here

## Confirm expense

Visible:

- Thumbnail
- Date, amount, category
- VAT incl + VAT amount if business registered
- Entertainment one-liner if category is client entertainment
- **Save** / **Retake**

Additional information:

- Vendor (autocomplete from this business)
- Who you were with
- Client / job
- Payment method
- Billable
- Split %
- Notes
- Second photo if paid
- Link to trip

Warnings: poor photo; duplicate (same date+amount+vendor); slip date ≠ today.

Accept `450.00` and `450,00`.

Save never blocked by cloud. Then toast using locked copy.

## Confirm trip

Visible: vehicle, date, from, to, reason, km method, Save  
Additional: link to slip, notes, client/job

## Vehicles list / add

Visible: registration, nickname, current odometer, FY opening odometer  
Additional: make, model, year, colour, notes  
List row: `Bakkie · CA 123-456` with make/model as subtitle if present

## Recurring confirm card

`{payee} — R{amount} due today`  
Buttons: **Confirm** / **Skip this month**  
Confirm creates expense; no photo → evidence outstanding

## Evidence queue

Rows missing proof. Attach photo to clear.

## Change request

Field, old, new, why. Submit applies + stores audit.

Wrong-business shortcut: **Move to {name}** for a few minutes after save.

## Export

1. Pack preview: slips, trips, assets, missing photos
2. Choose Excel and/or PDF
3. Period (gated)
4. Optional: Mark sent to accountant (seals)
5. Paid: include image folder, create accountant link

If requested period exceeds free window → paywall, not a broken export.

## Settings

Plan, buy credits, privacy text, businesses (archive), vehicles/assets/home office shortcuts, sign out.

## Paywall

Year pack / extra businesses / cloud / 2nd photo require paid.  
Credit pack is separate: R50 / 100 reads.
