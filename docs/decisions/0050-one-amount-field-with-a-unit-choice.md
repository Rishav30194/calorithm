# 0050. One amount field with a unit choice

- **Status:** Accepted; the unit choice's place beside the field superseded by
  [0070](0070-segmented-control-as-one-track.md), which puts it under the field
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Since phase 14 the amount step and the entry dialog showed two fields kept in step: the
amount in g or ml (or oz or fl oz, chosen with radio buttons above it) and the servings,
with a one-line preview of kcal, protein, carbs, and fat. Phase 26 asks for the amount as
the main field, the unit choice beside it, and a preview that also says what's left of
today's targets. Whether the servings stay as a second field or become one of the units
was the user's choice.

## Decision

One field, with a segmented choice beside it: **servings**, then the food's two weight or
volume units (**g** and **oz**, or **ml** and **fl oz**); a food without a weight has the
field alone, in servings (chosen by the user, 2026-12-04). The field's label names the unit
("Amount (g)", "Servings"), and the hint under it keeps "1 serving is 40 g". It starts in
the unit the log row shows (phase 25): a food measured by weight or volume in the Units
setting's unit, a counted food ("3 × medium") in servings, so the entry dialog opens on the
same amount as its row.

Switching keeps the servings: between weights the typed amount converts itself (5 oz is
141.7 g, not the 141.6 g that the rounded 3.54 servings give); to servings the field shows
the servings; from servings it shows their amount. Text that doesn't read as an amount stays
as typed and reports nothing until it's retyped, so a number refused in one unit isn't
taken in another; the error stays on the one field, shown under the row with the hint so
the unit choice stays level with the input when the label wraps.

The preview is kcal and protein at heading size, carbs and fat under them, and on today,
with targets, what's left after the amount ("After this: 500 kcal left · 49.6 g protein
left", or "over"). The entry dialog takes the entry's own amount off what's eaten first,
as the day holds it now (`budgetWithout`), since a sync can change it while the dialog is
open.
The numbers come from the same `leftOf` the summary card uses.

## Alternatives

| Option | Why not |
|---|---|
| Keep **Servings** beside the amount | Two fields to read and two that change at once; the scope asks for one main field |
| Start every weighed-or-counted food in grams, as before | A row reading "3 × medium" would open on "354 g"; the dialog wouldn't match the row |
| Drop the servings choice for weighed foods | Some foods are easier to count in servings even with a weight, such as a scoop with its grams in brackets |

## Consequences

- The servings option reads "servings", lowercase like the units, so the field's
  "Servings" label stays unique. Playwright's `getByLabel` is case-insensitive, so browser
  tests ask for `{ exact: true }`.
- A browser test taps an option's label: its radio is visually hidden under the label, which
  Playwright reports as intercepting `check()`.
- Changing an amount on the plate starts as that item's row shows it, so a counted food
  starts in servings.
