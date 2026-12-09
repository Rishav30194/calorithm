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
  macro colors fall under 8 apart in either theme, and fails on carbs or fat as text
  anywhere in `src/ui` (`text-carbs`, a `fill-` on SVG `<text>`, or the variable itself).
- **The split:** `energySplit` in `src/domain/nutrition.ts` weighs protein and carbs at 4
  kcal a gram and fat at 9 (Atwater's general factors), from the grams rather than the
  logged kcal, which can differ from them. Its whole percentages add up to 100 by the
  largest remainder, so a macro with nothing never shows as 1%.
- **The bar:** the kit's `SplitBar` draws the segments in the order protein, carbs, fat, sized
  by the whole percentages, with 2-pixel gaps in the card's color and no track, hidden from
  screen readers; a macro shown as 0% draws nothing.
- **Collapsed by default (the user's choice, 2026-12-08):** the bar made the summary about
  45 pixels taller, and phase 25's criterion (today's summary and a breakfast of three fit a
  360 by 780 screen) failed by 35. So the carbs and fat line becomes a caption-size kit
  `Disclosure` whose line shows each macro's swatch, name, and percentage; opening it shows
  the bar and the carbs and fat grams. Its 44-pixel target reaches into the card's gaps
  (`-my-3`), so collapsed it takes the old line's height. Screen readers hear "Share of
  energy:" before the percentages. Each macro is its own box, so a narrow screen wraps
  between macros. The swatches and names carry the meaning, so color is never the only cue.
- **When it shows:** on any day with something logged, today or not, when every entry has
  carbs and fat set; hidden while they're partial.

## Alternatives

| Option | Why not |
|---|---|
| Keep the colors and rely on the gaps and legend | Fails the phase's color-blindness criterion; protein and carbs would look like one color to people with red-green color blindness, commonly cited as about 1 in 12 men |
| Keep carbs and fat at 4.5 to 1 as text | Light fat would have to darken toward brown, close to protein in greyscale, and dark carbs lighten toward protein; the lightness order that separates them needs the room |
| A colorblind-safe set such as Okabe and Ito's | Its bluish green and vermillion sit near the teal action color and the danger red; ordering by lightness keeps each macro's family |
| Shares of the logged kcal | The logged kcal isn't split by macro, and can differ from the grams' energy |
| Show the bar while carbs or fat are partial | The shares would be wrong in an unknown direction |
| The bar and legend always shown | Today's first screen no longer fits a breakfast of three (phase 25 criterion) |
| Change phase 25's fit criterion to two foods | Gives up a tested criterion for a detail most days don't need open |
| Swatches in the grams line, percentages for screen readers only | Sighted users would get no percentages |
| The split on Progress instead | Outside the phase's written scope (the day summary) |

## Consequences

- Carbs and fat look different from before; they hadn't been visible anywhere.
- The protein bar against its track (2.77 to 1 in light) and the increased-contrast colors
  are still to come in PR 5, with the three macro colors kept apart there too.
- The swatches stay 10 pixels at large text; the names beside them carry the meaning.
- Light carbs (`#1e3a8a`) has about the same lightness as the kcal ink (`#3f3f46`). No screen
  puts them side by side; if one does, add the pair to the check.
- The carbs and fat grams are one tap away on the day summary, behind the share line; on a
  day where carbs or fat are partial they show as before, with no share line.
- The split counts only the energy in the grams. A food saved with kcal but 0 g of each macro
  (a drink with alcohol, say) is left out of it, so such a day reads as more protein, carbs,
  or fat than it was. Quick adds leave carbs and fat unset, so their days show no split.
- Whether VoiceOver on the iPhone reads "Share of energy:" and the pauses between macros is
  unverified until the user's check.
