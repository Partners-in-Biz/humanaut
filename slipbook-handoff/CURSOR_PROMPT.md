# Paste this as the opening instruction in Cursor

You are implementing **SlipBook**, a South African mobile logbook for solopreneurs.

Read every file in `/slipbook-handoff` before writing code:

- README.md
- 00-PRODUCT.md
- 01-DATA-MODEL.md
- 02-SCREENS.md
- 03-COPY.md
- 04-EXPORTS.md
- 05-ACCEPTANCE.md

Rules:

1. Do not add features that are listed as out of v1.
2. Use the locked copy verbatim.
3. On-device first. Cloud only for paid users.
4. Shutter-first capture. One confirm screen. Optional fields under “Additional information”.
5. No direct edits after save — change requests only.
6. Light theme, English, ZAR.
7. Prefer Expo + TypeScript + local SQLite unless there is a strong reason not to.
8. Keep a single `extractReceipt(image)` port so the vision vendor can be swapped.
9. Work through acceptance checkboxes as the definition of done.
10. If the spec is silent, ask; do not invent product behaviour.
