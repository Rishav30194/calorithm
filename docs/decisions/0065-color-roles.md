# 0065. Teal marks actions only, and data is drawn in ink

- **Status:** Accepted
- **Date:** 2026-12-07
- **Supersedes:** none

## Context

Before this, teal (`--accent`) marked two things: actions (buttons, links, selection, today,
the selected tab) and data (the kcal bars and week ring, the habit squares, the goal line,
and the weight trend). `--kcal` had the same value as `--accent` in both themes. A teal bar
next to a teal button reads as something to tap, and a screen can't say "this is the
action" when half its data is the same color. Apple's guidance is to use one color for
interactive elements and not for anything else. The light theme's teal kcal also reached
only 2.1 to 1 against the bar track (`--border`), below the 3 to 1 a meaningful graphic
needs.

Phase 30 (planned 2026-12-05) asks for colors that each mean one thing. The user chose teal
for actions only, with kcal in a neutral ink.

## Decision

- **Teal is for actions:** buttons, selection, links, today, and the selected tab. No bar,
  ring, line, or data square is teal.
- **kcal is a near-ink neutral:** `--kcal` is `#3f3f46` in light and `#d4d4d8` in dark. The
  week ring and the intake and day bars use it.
- **Data that isn't kcal uses the existing ink tokens:** a done habit square is `text` with
  `bg` digits; the weight trend and its legend are `text`; the goal line's fill is `muted`,
  so its ink marker stays visible on it.
- **Tests keep it so:** `src/ui/theme.node.test.ts` fails if `--kcal` equals `--accent`, if
  `--kcal` falls under 3 to 1 against the track, if any screen uses `stroke-accent` or
  `fill-accent`, or if `bg-accent` or `border-accent` appears outside `src/ui/kit/`.
- The kit's `ProgressBar` loses its unused `accent` tone.

## Alternatives

| Option | Why not |
|---|---|
| Keep kcal teal and change the action color | Teal is the brand color on every button, link, and the installed app's icon |
| A new hue for kcal, such as orange | Orange and red read as a warning on food; protein, carbs, and fat already take three hues |
| A new `--data` token for the habit squares, goal line, and trend | `text` and `muted` already pass contrast in both themes; another token adds nothing yet |
| Habit squares and the goal line in `kcal` | They don't show kcal; using the token would make its name lie |

## Consequences

- Teal on any screen means "you can tap this", and the tests stop new data from taking it.
- The habit grids are heavier in light: done days are near-black squares. The user's iPhone
  check decides whether that's too strong.
- The weigh-in dots (`muted`) and the trend line (`text`) differ by 2.29 to 1 in light and
  2.33 to 1 in dark, so their shapes tell them apart more than their colors do. The
  screenshots show them apart in both themes.
- Two picked-day marks moved so they stay visible against ink: the weight chart's rule is
  `muted` rather than `text`, so it doesn't compete with the trend, and the intake chart's
  outline runs over a halo in the card's color, as its target and maintenance lines do.
- Red still marks kcal over target in the week ring and the progress table; phase 30's
  second PR replaces it (decision 0066). Until then, an over-target ring differs from an
  under-target one mainly by hue (1.61 to 1 in light, 1.87 to 1 in dark), which red-blind
  readers can't see; each day's link names its kcal and target for screen readers, and
  the day opens with one tap.
- Protein, danger, and carbs reach only 2.5 to 2.8 to 1 against the bar track (light, and
  dark for protein and danger); that was so before this change, and phase 30's fifth PR
  (dark mode and contrast) takes it up.
- Revisit if the user's iPhone check finds the ink data too heavy, or the trend hard to tell
  from the weigh-ins.
