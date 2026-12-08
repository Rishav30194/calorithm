# 0068. The day's energy split by macro, with carbs and fat recolored to stay apart without full color vision

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** none

## Context

Phase 30's scope puts carbs and fat in use: a labelled split bar on the day summary, from
each macro's share of energy, hidden when carbs or fat are partial, with the three colors
checked for color blindness and greyscale. Until now the carbs and fat tokens existed but no
screen used them.

A split bar puts the three colors side by side, so they must differ for people without full
color vision. Measured as the OKLab distance times 100 (about 2 is just noticeable), after
the Machado, Oliveira, and Fernandes (2009) simulation at full severity:

| Pair | Light, worst case | Dark, worst case |
|---|---|---|
| Protein (`#6d28d9`, `#a78bfa`) and carbs (`#1d4ed8`, `#60a5fa`) | 0.3, deuteranopia | 0.3, deuteranopia |
| Protein and fat (`#92400e`, `#fbbf24`) | 0.0, greyscale | 13.8, greyscale |
| Carbs and fat | 1.3, greyscale | 12.0, greyscale |

Violet and blue merge with red-green deficiencies, and in light all three had the same
lightness.

## Decision

- **Colors:** keep each macro's family and order them by lightness in both themes, carbs
  darkest, protein in the middle, fat lightest. `--carbs` becomes `#1e3a8a` in light and
  `#2563eb` in dark; `--fat` becomes `#b7791f` in light and `#fcd34d` in dark. Protein
  doesn't change. Each pair is then at least 8.9 apart with protanopia, deuteranopia,
  tritanopia, and greyscale (the closest: light protein and carbs in greyscale).
- **Graphics only:** carbs and fat are never text, so they're held to 3 to 1 against every
  surface (WCAG 1.4.11), not 4.5 to 1. Light fat reaches 3.31 on the surface and dark carbs
  3.08 on a dialog.
- **The check:** `src/ui/theme.node.test.ts` runs the same simulation and fails when any two
  macro colors fall under 8 apart in either theme.
- **The split:** `energySplit` in `src/domain/nutrition.ts` weighs protein and carbs at 4
  kcal a gram and fat at 9 (Atwater's general factors), from the grams rather than the
  logged kcal, which can differ from them. Its whole percentages add up to 100 by the
  largest remainder, so a macro with nothing never shows as 1%.
- **The bar:** the kit's `SplitBar` draws the segments in the order protein, carbs, fat, with
  2-pixel gaps in the card's color and no track, hidden from screen readers. Under it, a
  list named "Share of energy" gives each macro's swatch, name, and percentage. The gaps and
  the legend carry the meaning, so color is never the only cue.
- **When it shows:** on any day with something logged, today or not, when every entry has
  carbs and fat set; hidden while they're partial.

## Alternatives

| Option | Why not |
|---|---|
| Keep the colors and rely on the gaps and legend | Fails the phase's color-blindness criterion; segments would look like one color to about 1 in 20 men |
| Keep carbs and fat at 4.5 to 1 as text | Forces light carbs to near-black navy, close to the kcal ink |
| A colorblind-safe set such as Okabe and Ito's | Its blue and vermillion sit near teal's role and the danger red; ordering by lightness keeps the families |
| Shares of the logged kcal | The logged kcal isn't split by macro, and can include what the three don't (or differ from label rounding) |
| Show the bar while carbs or fat are partial | The shares would be wrong in an unknown direction |

## Consequences

- Carbs and fat look different from before; they hadn't been visible anywhere.
- The protein bar against its track (2.77 to 1 in light) and the increased-contrast colors
  are still to come in PR 5, with the three macro colors kept apart there too.
- The swatches stay 10 pixels at large text; the names beside them carry the meaning.
