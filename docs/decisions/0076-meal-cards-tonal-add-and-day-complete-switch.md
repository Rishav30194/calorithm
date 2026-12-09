# 0076. Meal cards lead with a tonal +, and Day complete is a switch

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 32 asks for each meal card's **+** as a tonal accent button with its **…** neutral, a
one-tap add row in an empty meal, and **Day complete** as a switch row. Until 0.70.0 the **+**
was outlined like any secondary control, and the **…** beside it was teal, so the card's
second action drew the eye as much as its first. An empty meal said "Nothing logged yet." and
left the outlined **+** as the only way in. **Day complete** was a checkbox, though it's a
setting that takes effect at once, which is what a switch means on iOS.

The kit had no fill between the accent (for primary buttons) and none, so a tonal button
needed a new color.

## Decision

- A new token, `--accent-tint` (`#cceae5` light, `#173b38` dark, unchanged with increased
  contrast), fills `IconButton`'s new `look="tonal"`, drawn in the accent with no outline.
  The theme test holds the accent on it to the graphics minimum in all four themes (at
  least 4.29 to 1, and 7.43 to 1 with increased contrast) and keeps the tint apart from the
  card.
- `Menu` takes `tone="neutral"`, which draws its **…** in the muted text color; a screen's
  own menu, such as the day menu, stays teal.
- An empty meal replaces "Nothing logged yet." with an **Add food** row, a quiet accent
  button the card's width, named "Add food to *meal*" so it stays apart from the **+**.
- **Day complete** is the kit's `SwitchRow`, with the hint as its description.

## Alternatives

| Option | Why not |
|---|---|
| The **+** filled in the accent | A solid teal circle on every card is four primary buttons on one screen |
| The tint as the accent at a low opacity | The theme test checks hex tokens; a tint built from opacity changes with whatever is under it |
| Hide the **+** on an empty meal | The card's header would change shape as the meal fills |
| Keep the checkbox | It reads as part of a form waiting for a save, though the choice is stored at once |

## Consequences

- Each card has one action in teal, and an empty meal opens its picker from a full-width
  row.
- Browser tests can't `check()` the switch, whose checkbox is visually hidden; they tap its
  title and check its state, as they do for segmented choices.
- At 200 percent text the switch row's title and hint wrap into a narrow column beside the
  switch; if that reads badly on the iPhone, `SwitchRow` can put the switch under its text at
  large sizes.
