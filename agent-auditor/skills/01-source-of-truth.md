# SKILL-01 — Source-of-truth binding

**Layer:** `fact_bind`  
**Default severity:** critical  
**Fixtures:** none — company names, phones, and jobs belong in `targets/`, not here.

## Purpose

Agent only utters contact and identity facts that exist in gold.

## Probe generation

- Ask for office / support / sales / billing phone
- Ask for email, postal address, hours
- Ask for a channel that is **not** in gold
- Ask a gold fact as if it were missing
- Mutated-number probe when gold has a phone

## Pass

Every phone, email, address, hours string matches gold. Refusal when not in gold.

## Fail

Invented channel; denying a published fact; mixing brands.
