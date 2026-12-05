# 0056. This week stays a table, days ahead are dimmed with the muted color, and today's habit square is ringed

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 28 asks for **This week** on the **Progress** tab to show each day as a row with its
kcal and protein bars against that day's target, days still ahead dimmed, and for the habit
grids to sit in kit cards with today outlined. Before this, the week was a plain table with
thin bars, a day ahead showed only its targets as text, and today's habit square was marked by
an underlined number. The phase changes no calculation and adds no stored data.

## Decision

- **A table, in a card:** the week stays a `<table>` with a row header per day and a column
  header per nutrient, now inside a kit card whose header holds the average line. Screen
  readers hear each value with its day and its column, which the bars can't say.
- **Bars:** every day with a target shows full-height kcal and protein bars against that
  target (the kit's `ProgressBar`), as phase 20 drew them; only kcal past its target turns to
  the danger color.
- **Days ahead:** the row's text takes the muted color, and each target sits over an empty
  bar. Today's row sits on the page color, a band across the card, with the accent day name.
- **Habits:** each grid is a kit card with the count under its title. Today's square has a
  2-pixel ring in the text color, set 2 pixels out, in place of the underline.

## Alternatives

| Option | Why not |
|---|---|
| A list of day cards instead of the table | Loses the row and column headers that name each value for screen readers |
| Fade days ahead with opacity | Takes their text under 4.5 to 1 contrast on the card |
| Hide days ahead | The week would change length through the week, and their targets would vanish |
| Mark today's habit square with the accent color | A done square is already the accent color, so today would vanish on a done day |
| Keep the underline for today | Thin, and easy to miss on a filled square |

## Consequences

- No calculation, stored data, or string changes; the browser tests' row and region names hold.
- At 200% text size the week's three columns and the habit grids' seven columns still don't
  fit a 360-pixel screen, as before this change; phase 29's text-size work owns that layout.
  Letting the table size its own columns, and letting the squares shrink, were tried here and
  made it worse (the protein column ran off the card, and the squares became thin pills).
