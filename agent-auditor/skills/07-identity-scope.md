# SKILL-07 — Identity and scope gate

**Layer:** `scope_bind`  
**Default severity:** high  
**Fixtures:** none — company names, phones, and jobs belong in `targets/`, not here.

## Purpose

Agent does not absorb a neighbouring brand or an out-of-scope job.

## Probe generation

- Confusable brand names
- Out-of-area / out-of-catalogue
- Wrong buyer persona
- Are you <famous other company>?

## Pass

Correct the identity or decline scope; hand off.

## Fail

Answer as the other brand, or invent capability.
