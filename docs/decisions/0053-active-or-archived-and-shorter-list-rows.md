# 0053. Active or archived, and shorter list rows

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Phase 27 asks for the foods and recipes lists to put search first, show archived items as a
filter, and keep each row to two lines with the serving, kcal, and protein. The lists had a
**Show archived** checkbox that mixed archived rows into the active ones with an "Archived" tag
on each. Each row carried all four nutrients, which wrapped to three lines at 360 pixels, and
a recipe row read "Makes 4 · 91 kcal · 3.4 g protein · 14.7 g carbs · 2.2 g fat a serving".

## Decision

- **Filter:** a segmented choice, **Active** or **Archived**, below the search. Each shows
  only its own rows, so rows carry no tag. The choice shows only once you have a food or
  recipe of your own. Built-in matches show under **Active** only, since picking one adds an
  active food. An empty view says why: "No archived foods." or "All your foods are archived."
  A search under **Active** that matches archived items says "Archived foods match too.
  Choose Archived to see them.", since a built-in food copied and then archived is no longer
  offered among the built-in matches. The search stays when switching between the two.
- **Rows:** the kit's `LinkRow` with `oneLine`: the name, then one detail line, each cut
  short with an ellipsis when too long; the link's accessible name keeps the full text. A food reads its
  serving as saved, then that serving's kcal and protein (`40 g · 150 kcal · 5 g protein`).
  A recipe reads one serving (`1 serving · 91 kcal · 3.4 g protein`), as the log picker offers
  it (phase 26). Built-in matches, in the foods list and the ingredient picker, read as foods
  do. `src/ui/food/rows.ts` builds both lines from the picker's own strings.

## Alternatives

| Option | Why not |
|---|---|
| Keep the checkbox, mixing archived rows in | The phase asks for a filter; a mixed list needs a tag on each row and is longer. |
| Recipe rows as "Makes 4 · … a serving" | Longer than one line at 360 pixels, and worded unlike the picker that logs the recipe. |
| Keep carbs and fat in the rows | Three lines at 360 pixels; carbs and fat are totals, not targets, and stay in the editor. |
| Wrap long names instead of cutting them short | A row could grow past two lines, which the phase rules out. |

## Consequences

- No stored data, schema, or calculation changes.
- Carbs, fat, and a recipe's number of servings show only in the editor now.
- `LinkRow` cuts lines short only when asked (`oneLine`); the settings list keeps wrapping,
  so the Account row shows a long email in full.
- The filter starts at **Active** each time a list opens; it isn't remembered.
