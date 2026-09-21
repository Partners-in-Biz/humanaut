# Design System — SlipBook

Cashbook on a desk blotter. Bond paper, red margin, navy ink, rubber-stamp actions. Light only.

## Colors

| Token | Hex | Use |
| --- | --- | --- |
| blotter | `#1F2A24` | Desk behind the book |
| paper | `#F6F1E4` | Bond page fill |
| ink | `#152238` | Primary text |
| muted | `#4A453C` | Secondary text (AA on paper) |
| line | `#D4CCBA` | Ruled hairlines |
| margin | `#9C1C14` | Cashbook margin rule, danger, selected underline |
| stamp | `#123D32` | Primary actions, brand |
| stampPressed | `#0C2B24` | Pressed stamp |
| paperHi | `#FBF8F0` | Input wash, toast type on stamp |
| warnInk | `#6B2A12` | Health / caution text on paper (no yellow tiles) |

No gradients. No purple. No dark mode.

Usage: colour is structural (margin, stamp, ink). It is not decoration. Amounts stay ink, not green, except the stamp button.

## Typography

- Sans: IBM Plex Sans (UI, labels, body)
- Serif: IBM Plex Serif (product name, screen titles only)
- Mono: IBM Plex Mono (ZAR amounts, km, dates in ledger)
- Never: Inter, Roboto, Geist, Fraunces, Plus Jakarta Sans, Space Grotesk, Georgia in the app UI

Scale:

| Role | Face | Size / line | Weight |
| --- | --- | --- | --- |
| Brand | Serif | 15 / 20 | 600 |
| Title | Serif | 30 / 36 | 600 |
| Body | Sans | 16 / 24 | 400 |
| Muted | Sans | 14 / 20 | 400 |
| Label | Sans | 13 / 18 | 500 |
| Amount | Mono | 16 / 22 | 500 |
| Button | Sans | 16 / 20 | 600 |
| Ledger date | Mono | 12 / 16 | 400 |

No uppercase tracked kickers. No italic serif heroes. Measure ~45–70ch inside the 420px book.

## Components

- **Book**: 420px max, centred on blotter; 2px left margin rule in `#9C1C14`
- **Buttons**: stamp fill, radius 2, full width. Secondary is ink hairline, same radius. No pills.
- **Inputs**: underline only, no rounded wells
- **Tabs**: text + 2px red underline on the selected item
- **Choices**: wrap of labels; selected = red underline, not a filled chip
- **Radios**: `●` / `○` in ink/stamp, not custom bubbles
- **Ledger row**: date | title | amount; hairline; not a card
- **Stat strip**: four figures in one ruled band, no nested tiles
- **Warn**: 3px left margin rule, paper background, no amber card
- **Toast**: stamp rectangle, radius 2, paperHi type
- **Photo**: pasted slip, radius 2, 1px line

## Radii & elevation

Radius scale: **2px only** (paper, stamp, photo). No 12/16/24 card radii.

Elevation: the book sits on blotter; no drop shadows, no nested cards, no extra fill behind rows. Hairlines only.

## Motion

None beyond Expo stack slide. No bounce easing, no fade-up heroes.

## Rules / do-nots

- Contrast AA for body and muted-on-paper
- Body >= 14px; titles are serif, everything else sans/mono
- No nested cards, no pill chips, no kickers, no em dashes in chrome
- Locked `COPY` strings stay verbatim (em-dash waiver on `src/domain/copy.ts`)
- One stamp button per screen; Log expense is sticky on the dashboard
- Light-only; English; ZAR formatted in mono
