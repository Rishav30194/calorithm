# 0058. The weight chart reads the nearest day, with gridlines no closer than half a unit

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 28's last chart is the weight chart on **Weight**. Decision 0057 made the intake chart
a slider over its days with labelled gridlines and a 14 rem height, and put the shared pieces
in `src/ui/chart/` for this chart. The weight chart differs in three ways: its x axis is by
date from the first point to today rather than equal slots, its values start nowhere near 0
and show in kg or lb, and it draws dots, which a drawing stretched to fit would turn into
ovals.

## Decision

- **Readout:** the same slider as the intake chart, named **Day in the chart**, with the
  day's line as its value and shown above the chart, for example "Sat 5 Dec: weighed 77 kg,
  trend 77.7 kg" or "Fri 4 Dec: no weigh-in, trend 77.8 kg". It starts on the latest
  weigh-in, so it opens on a weighed day whenever the range holds one. A tap, click, or drag
  picks the day nearest the pointer (`nearestAt` in `src/ui/chart/readout.ts`), since the
  days sit on points from edge to edge rather than in slots. The picked day shows as a rule
  in the text color across the plot and a marker on its trend point, over a halo in the
  card's color.
- **Gridlines:** up to 4, from `ticks` in the shown unit, so a chart in lb gets round pounds.
  `ticks` takes a minimum step, and the weight chart passes 0.5: weights show one decimal,
  so a 0.25 step would label 79.75 as 79.8. The labels are numbers without a unit, in a
  column beside the chart, formatted as weights are elsewhere (79.5, 80, 80.5); the readout
  carries the unit. The old top and bottom labels with units are gone.
- **Height:** 14 rem with the drawing stretched to fit, as the intake chart, and the same
  proportions in its viewBox (320 by 220). It no longer sits on a panel of the page's color;
  it sits on the trend card, as the intake chart sits on its card.
- **Dots:** each weigh-in is a zero-length segment with a round cap and a non-scaling stroke,
  which keeps its shape when the drawing stretches.

## Alternatives

| Option | Why not |
|---|---|
| `slotAt`, as the intake chart | Its equal slots' edges don't fall halfway between points that run from edge to edge, so it can pick the day beside the nearest one |
| Gridlines in kg converted to lb | Labels such as 176.4 lb read worse than round pounds |
| `<circle>` dots with a fixed aspect ratio | The chart couldn't grow with the text size as its labels do |
| Dots as HTML elements over the drawing | A second layer to keep in step with the drawing, for what one SVG path does |

## Consequences

- Both charts read the same way by touch, mouse, keyboard, and screen reader.
- The round-capped dots draw round in Playwright's WebKit as well as Chromium (checked by
  hand on 2026-12-05, since the browser tests run Chromium only); the user's iPhone check
  confirms them in Safari.
- Every day's readout line is worked out once per range, not on each move of a drag, since
  the all-time range can hold years of days. The longest line with a weigh-in and the
  longest without both hold the readout's height, since either may wrap more.
- A range of exactly 1 kg gets 2 or 3 gridlines, which is enough to read a weight to the
  half kilogram.
