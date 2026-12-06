# 0062. At large text, tables stack into day blocks and keep their table roles

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29's PR 4 makes the **Progress** and **Weight** screens hold at large text, as PR 3 did
for the shared pieces (decision 0061). At 200% text on a 360-pixel screen, **This week**'s
kcal and protein columns ran into each other, the habit grids' day names and squares ran
together, the six weight ranges overlapped, and the weigh-in row squeezed its input to
nothing. The table under **Show each day** grew wider than its card. Decision 0056 kept
**This week** a table so screen readers hear each value with its day and column. Letting
the table size its own columns, or letting the squares shrink on their own, made it worse.

Measured in Chromium at a 360-pixel width, by raising the root size until something
spilled, with each container's width in rem: **This week** spills below 12.7 rem, the day
table below 11.7 rem, the habit grids' short names below 11.8 rem and their numbers below
9.4 rem once the squares share the width, the ranges below 17.1 rem, and the weigh-in input
gets narrower than 4 rem below 12.9 rem.

## Decision

- **Tables stack below 14 rem:** **This week** and the day table draw each row as a block.
  The day's name sits on a line of its own. In **This week**, kcal and protein go side by
  side, and one under the other below 9 rem. In the day table, each column gets a line of its
  own. The header row stays for screen readers only, and each value shows its column's name
  in muted text, hidden from screen readers since the column header names it.
- **Explicit table roles** (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`)
  on both tables, because changing a table's `display` dropped its meaning in Safari until
  late 2023 (Adrian Roselli, "Tables, CSS Display Properties, and ARIA", updated 2023). Biome
  calls the roles redundant; each file carries one `biome-ignore-all` with this reason.
- **Habit grids:** the squares take `w-full max-w-9`, kept square, so seven always fit. Day
  names drop to one letter below 13 rem, with the short name kept for screen readers. The
  numbers hide below 10.5 rem; each square's screen reader text already names its day.
- **Weight ranges:** six across, three across below 17.25 rem, and two across below 10 rem.
- **Weigh-in row:** below 16 rem, the input takes the whole row, with **Day** and **Save**
  side by side under it, matching `FieldRow`'s width (decision 0061).
- **Weigh-ins table:** unchanged. Its values wrap but hold at 200% text; space between the
  columns was tried and made every value wrap onto three lines.

At the default text size (17 pixels), none of these switches on a 360-pixel screen, and only
the ranges' row of three switches on a 320-pixel one. Normal-text screenshots are unchanged.
`e2e/text-size.spec.ts` checks the progress and weight screens, and the day table, at every
size. It now also fails when a table cell's content spills out of its cell, which the edge
and overlap checks missed. To give these screens content, it writes a synthetic history for
the layout user first (`writeLayoutHistory` in `e2e/database.ts`).

## Alternatives

| Option | Why not |
|---|---|
| A table that scrolls sideways | Hides columns; a value is out of sight with no sign it's there |
| A list of day cards with no table roles | Loses the column header that names each value for screen readers (decision 0056) |
| No explicit roles, relying on current Safari | Older iPhones that can't update past Safari 16 would hear a list of loose text |
| Squares that keep their size and wrap to more rows | A week would no longer be one row, and the weekday columns would be lost |
| Smaller text in the tables at large settings | Defeats the larger text the user chose |

## Consequences

- At large text, **This week** and the day table grow taller, and the habit squares turn to
  circles, since their corner radius is in rem and grows with the text. Filled and outlined
  still tell done from not done.
- A row's text content now includes the hidden column names, so unit tests that compare a
  row's whole text list them.
- The thresholds come from Chromium on the Mac. Safari on the iPhone may set text slightly
  wider; the user's iPhone check settles it. If Accessibility sizes go past about 39 pixels,
  the point where the stacked layouts start to spill in the sweep, they need another step.
