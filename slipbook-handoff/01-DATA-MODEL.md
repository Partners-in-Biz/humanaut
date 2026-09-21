# Data model

All money in cents (integer). Currency code on business, default `ZAR`.
Soft deletes only where specified. Prefer append-only for expenses/trips.

## User

- id
- google_sub, email, first_name
- plan: `free` | `paid`
- plan_renews_at, plan_cancelled_at
- ai_included_used_this_month, ai_month_key (YYYY-MM)
- purchased_credits_balance
- created_at

## CreditLedger

- id, user_id
- kind: `included_grant` | `purchase` | `spend` | `expiry`
- delta, reason, created_at
- purchase packs: amount_zar_cents = 5000, credits = 100, expires_at = +12 months

Spend order: included monthly first, then earliest-expiring purchased credits.

One spend per successful AI extract. Failed extract does not spend. Manual entry does not spend.

## Business

- id, user_id
- name, trading_name (opt)
- fy_end_month (1–12)
- vat_status: `none` | `voluntary` | `compulsory`
- vat_number (req if vat_status ≠ none)
- accountant_email (opt)
- notes (opt)
- archived_at (null = active)
- Active cap: free 1, paid 3. Archived do not count.

## Vehicle

- id, business_id
- registration (required)
- nickname (opt)
- make, model, year, colour, notes (opt)
- opening_odometer_fy (opt)
- current_odometer (opt)
- Cap: free 1 / paid 3 per account across businesses or per business? **Per account total** matching plan table (1 vs 3).

## Expense

- id, business_id
- date
- amount_cents
- vat_cents (null if business not registered)
- amount_includes_vat (bool, default true if registered)
- category (enum, see product)
- vendor (opt)
- who_with, client_job, payment_method, notes (opt)
- billable (bool)
- split_business_percent (default 100)
- evidence_status: `has_proof` | `outstanding`
- linked_trip_id (opt)
- sealed_period_id (opt; set if date falls in a sealed period — should be blocked except via change request)
- source: `ai` | `manual`
- local_photo_uri, local_photo_uri_2 (paid)
- cloud_photo_key, cloud_photo_key_2 (paid only)
- created_at, posted (true after first save)

## Trip

- id, business_id, vehicle_id
- date, from_place, to_place
- reason (required, min specificity — client-side reject list: meeting, client, business, work)
- open_km, close_km, trip_km
- linked_expense_id (opt)
- local/cloud photo keys for odometer shots
- source: `ai` | `manual`

## RecurringTemplate

- id, business_id
- payee, amount_cents, category, cadence: `monthly` | `yearly`
- next_due_on
- Cap 3 / 20

Confirming a card **inserts an Expense** for that due date.

## Asset

- id, business_id
- label, cost_cents, in_use_on
- photo uris
- serial, supplier, notes
- Cap 5 / 30

## HomeOffice

- business_id unique
- home_m2, office_m2
- percent = office/home * 100 stored
- notes

## PeriodSeal

- id, business_id
- period_start, period_end (typically a calendar month)
- marked_sent_at
- snapshot: slip_count, trip_count, total_cents
- Once exists, refuse new Expense/Trip with date in range unless created via approved ChangeRequest

## ChangeRequest

- id, business_id
- target_type: `expense` | `trip` | `move_business`
- target_id
- field, old_value, new_value, why
- status: `applied` (v1 applies immediately but remains an audit row — still required instead of silent edit)
- For move_business: new_business_id

## ExampleRow

First dashboard may insert one expense flagged `is_example=true` with amount 0 and label Example — delete me.

## Categories (enum)

`travel_fuel`, `vehicle_running`, `parking_tolls`, `client_entertainment`, `meals_travel`, `accommodation`, `office_rent`, `home_office_share`, `utilities`, `phone_internet`, `software_subs`, `stationery`, `equipment`, `marketing`, `professional_fees`, `bank_fees`, `insurance`, `training`, `staff_contractors`, `stock_materials`, `delivery`, `repairs`, `licences`, `other`
