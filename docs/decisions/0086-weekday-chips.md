# 0086. Higher-calorie days are weekday chips that wrap as four and three

- **Status:** Accepted
- **Date:** 2026-12-10
- **Supersedes:** none

## Context

Phase 36 turns the higher-calorie days' seven checkboxes, one row each, into seven chips in
one row. The approved plan fixes how a chip reads ("Saturday, on") and asks for short names
that shorten to one letter at large text and wrap rather than overflow. Building it showed
two choices the plan didn't settle:

- The page's padding is in rem, so the row narrows as the text grows: 328 pixels at a
  16-pixel root, 318 at 21, and 296 at 32 (200% zoom).
- Seven chips need 7 × 44 pixels plus their gaps, so from a 21-pixel root they no longer fit
  in one row.

## Decision

- **The element:** a kit `ChipGroup`. Each chip is a visually hidden checkbox with
  `role="switch"` inside a bordered label, as in `SwitchRow` (decision 0073).
- **Sizes:** each chip is at least 44 pixels wide with a 2-pixel gap. Both are fixed in
  pixels, so seven fit a 320-pixel row at any text size.
- **Names:** the short name by default and the full name where the row is at least 36rem.
  One letter shows where seven chips share a row under 18rem, the point where the short names
  stop fitting inside the chips' borders.
- **Wrapping:** under 320 pixels the grid turns to four columns, Monday to Thursday and then
  Friday to Sunday, and the chips, about 75 pixels wide there, show short names again.

## Alternatives

| Option | Why not |
|---|---|
| The week strip's 16rem threshold for one letter | At a 19-pixel root, "Mon" and "Wed" touch the chips' borders; the strip's cells have no border. |
| Free wrapping (flex-wrap) | From a 21-pixel root it leaves Sunday alone, stretched across a second row. |
| Sizes in rem | A 44-pixel minimum that grows with the text wraps the row from a 17-pixel root, though one letter would fit. |
| Buttons with `aria-pressed` | They read as pressed or not pressed, not "on". `SwitchRow` already sets the hidden-switch pattern. |

## Consequences

- The row holds at every text size the large-text sweep checks (`e2e/text-size.spec.ts`).
- One letter repeats: two Ts and two Ss, told apart only by position, unlike the week strip,
  whose cells also show a date. Screen readers get the full name. If the iPhone check finds
  this confusing, two-letter names are the next step.
- `ChipGroup`'s grid assumes seven chips. Another use with a different count needs its own
  columns.
