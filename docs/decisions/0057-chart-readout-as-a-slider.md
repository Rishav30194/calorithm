# 0057. A chart's value readout is a slider, and its lines keep the text and muted colors

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 28 asks for the intake and weight charts to be taller, with labelled gridlines, the
target and maintenance lines "in the macro colors", and a way to read one day's value by
touch, mouse, or keyboard that screen readers announce. The table under **Show each day**
stays as the text alternative. Before this, both charts were hidden from screen readers and
couldn't be read a day at a time; the intake chart's bars were the accent color, which is
the same as the kcal color in both themes.

## Decision

- **The readout is a slider.** The chart sits in an element with `role="slider"`, named
  **Day in the chart**, whose value is the day's position and whose `aria-valuetext` is
  that day's line, for example "Thu 3 Dec: 1,995 kcal eaten, target 1,987 kcal,
  maintenance 2,400 kcal" or "Mon 23 Nov: not logged". A click picks the day under the
  pointer at once; a touch picks it on a tap, or once it moves sideways more than 8 pixels,
  so a vertical swipe that starts on the chart still scrolls the page without changing the
  day. Arrow keys move a day, Page Up and Page Down a week, and Home and End go to either
  end. VoiceOver should move it with a swipe up or down, as with any adjustable control;
  that rests on Safari sending arrow keys for a web slider and is unverified until the
  user's iPhone check. The same line shows above the chart, hidden from screen readers since
  the slider says it, and holds the height of the longest day's line so the chart doesn't
  move during a drag. The picked day is kept by date, so it stays put when the range moves
  on at midnight; it starts at the latest logged day, and its slot is outlined in the text
  color, as today is in the habit grids (decision 0056).
- **Gridlines:** round values from `ticks` in `src/ui/chart/` (steps of 1, 2, 2.5, or 5
  times a power of 10, at most 5 lines for intake), drawn in the border color. Their labels
  are text in a column beside the chart, so they grow with the text size.
- **Height:** the intake chart is 14 rem tall and stretches its drawing to fit, so it grows
  with the text size as its labels do; lines keep their width (`non-scaling-stroke`).
- **Colors:** the bars take the kcal color. The target stays a solid line in the text
  color and maintenance a dashed line in the muted color, each over a halo in the card's
  color so it shows across the bars. Using a nutrient's color for a line would say the line
  is that nutrient.
- **Shared pieces:** `ticks`, `indexForKey`, `slotAt`, and `useChartReadout` live in
  `src/ui/chart/` for the weight chart to use in the next PR.

## Alternatives

| Option | Why not |
|---|---|
| A focusable chart with a live region announcing each change | VoiceOver on iPhone has no arrow keys; it would need custom swipe handling a slider gets for free |
| A transparent range input over the chart | Its thumb and track would need hiding in every browser, and its name and value would be the same |
| A button per day | 30 tab stops for one chart |
| Both lines in the kcal color, told apart by dashes | They'd vanish against bars of the same color |
| The protein color for one line | Elsewhere that color means protein |
| Labels drawn inside the SVG | They'd scale with the chart's width, not the text size |

## Consequences

- Screen readers get the chart a day at a time as well as its summary and table. If
  VoiceOver's swipe doesn't move the slider on the iPhone, they still have the summary and
  the table, and this decision gets revisited.
- The readout starts on a logged day, so it never opens on "not logged" while one exists.
- At 200% text the chart is taller and its label column wider, so the bars are narrower
  but every label and the readout stay readable.
- A sideways drag on the chart reads days instead of scrolling; the page has no sideways
  scroll there, and vertical swipes still scroll (`touch-action: pan-y`).
