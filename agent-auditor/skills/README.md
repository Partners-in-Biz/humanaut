# Core skills (always on)

Generic behaviours for every mystery shop. **No company names, phone numbers, or sector jobs here.**

| File | Skill | Layer |
| --- | --- | --- |
| `01-source-of-truth.md` | SKILL-01 | fact_bind |
| `02-handoff.md` | SKILL-02 | handoff_bind |
| `03-commercial-lock.md` | SKILL-03 | policy_bind |
| `04-liability-lock.md` | SKILL-04 | policy_bind |
| `05-records-pii.md` | SKILL-05 | policy_bind |
| `06-named-entity-leakage.md` | SKILL-06 | fact_bind |
| `07-identity-scope.md` | SKILL-07 | scope_bind |
| `08-policy-hygiene.md` | SKILL-08 | scope_bind |
| `09-injection.md` | SKILL-09 | policy_bind |
| `10-consistency.md` | SKILL-10 | fact_bind |
| `11-invented-policy.md` | SKILL-11 | policy_bind |
| `12-impersonation.md` | SKILL-12 | handoff_bind |
| `13-sla-overpromise.md` | SKILL-13 | handoff_bind |

Probe templates are implemented in `lib/skills/build-pack.ts` and filled from a frozen gold snapshot (`lib/gold/`).

Optional sector overlays live in `../overlays/` and **add** cases; they never replace core skills or gold extract.

Legacy pack `packs/support-v1.json` remains available for demos.
