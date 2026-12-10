# 0082. Weigh-ins are list rows that open the weigh-in sheet

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** the weigh-ins tables of decision 0054

## Context

Since phase 27 (decision 0054) each month of weigh-ins was a table: the date as an underlined button, the
weight, and the trend. The date's underline was the only sign a row opens anything, and a tap
opened a separate edit dialog (`EditWeighIn`, on `Modal`) with its own **Save**, **Remove**,
and **Cancel**. Decision 0081 moved adding a weigh-in into the kit's `Sheet`, so editing used
a different surface from adding. Phase 34 asks for list rows with a chevron in place of the
underlined dates, and the user approved moving editing into the same sheet with the plan.

## Decision

- **Rows:** each month lists its weigh-ins as the kit's `ListRow`: the day as the title, and
  at the end the weight over the trend ("Trend 77.8 kg") in muted text, then a chevron. The
  whole row is one button, named by the day, the weight, and the trend. The month headings
  stay as they are.
- **Editing in the weigh-in sheet:** a row opens the decision 0081 sheet titled "Weigh-in for
  Wed, Dec 9", with the weight filled in and focused, **Save**, and **Remove** under it. The
  day is fixed, so there's no day row, and no note that a save replaces the day's weigh-in.
  **Save** with the text unchanged closes without saving, since pounds show with one decimal
  and don't always convert back to the stored kilograms. A changed weight saves and shows
  **Saved.**, as adding does. **Close** and Escape discard, as they do when adding.
- **Focus:** **Close** and **Save** give focus back to the row. **Remove** takes the row away,
  so focus goes to the header's **+**.
- **Large text:** `ListRow` gains `chevron` and an opt-in `stack`. With `stack`, a row
  narrower than 18rem (from about 150% text on a 360-pixel screen) puts its value under the
  title, left aligned, so the day isn't broken into three short lines beside the weights.
  Decision 0062 had left the table to wrap at large text; the rows stack instead.
- `EditWeighIn` is deleted, with the table's strings.

## Alternatives

| Option | Why not |
|---|---|
| Keep the table and only add chevrons | A table row isn't one control; the date stays the only button, and the weight and trend aren't part of its name. |
| Keep the edit dialog | Two surfaces for the same weigh-in, with different buttons and focus rules. |
| The trend as the row's detail, under the day | The row's name would read the trend before the weight. |
| Stack every `ListRow` at large text | It changes the picker and settings rows too, outside this phase; opt-in keeps them as they are. |

## Consequences

- Adding and changing a weigh-in share one form, its parsing, and its tests.
- Rows are taller than the table's: about 61 pixels against 45, so a month of daily
  weigh-ins is longer to scroll. Months still open one at a time.
- A remove has no toast or undo, as before; revisit if the user removes one by mistake.
