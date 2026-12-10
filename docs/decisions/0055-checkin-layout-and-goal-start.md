# 0055. Check-in: the targets as the main card, and a goal line from where the goal began

- **Status:** Accepted; its export reminder moved to Settings in 0085
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 28 asks for the check-in to read at a glance: the daily targets as the main card, the
maintenance estimate with its change as a small up or down label, the goal as a line from
start to goal weight with the trend marked, how the estimate was made behind a disclosure,
and the export reminder as a quiet card. Before this, the screen led with the estimate, put
the targets last as a plain list, and gave the goal as sentences only.

The app stores no start weight for a goal. Each check-in stores its goal weight
(`target_weight_kg`) and trend weight, so a start can be found from the check-ins already
saved. UI phases add no stored data and change no calculation, so where the line starts was
the user's call; on 2026-12-05 the user chose option A.

## Decision

- **Targets first:** the daily kcal and protein targets sit in one card, at title size, side
  by side while both fit and one under the other at large text sizes. The floor and rate-cap
  notes stay in that card, since they explain the targets.
- **Estimate:** the estimate as the screen's big number, then a small label with an arrow:
  "Up 45 kcal from 2,500 kcal", "Down …", "Unchanged from …", or "First estimate". Up or
  down isn't good or bad, so the label keeps the text color. How it was worked out moves into
  a **How this was worked out** disclosure (the kit's new `Disclosure`), closed at first.
- **Goal start (option A):** `goalStart` in `src/domain/goal.ts` takes the shown check-in and
  the saved ones, and returns the trend at the earliest check-in in the latest unbroken run
  heading for the shown check-in's goal weight (mode `toward_goal`, weights compared in whole
  hundredths as stored). A check-in with another goal weight, with none, or one that had
  reached the goal or was keeping a weight ends the run, so changing the goal weight, or
  heading for the same weight again after reaching it, starts the line again from that week.
  `checkinState` gives it for the shown check-in: a ready one, which isn't saved yet, or else
  the latest.
- **Goal line:** toward a goal, a line from the start to the goal, filled in the accent color
  up to the trend, with the trend marked (a text-colored dot ringed in the page color) and
  labelled above. Once the goal is reached, or while keeping or returning to a weight, the
  line shows the band (its middle 60%, solid accent on the divider track, so it reaches 3 to
  1) with the trend marked, and no start. The line is hidden from screen readers; the text
  under it says the same, and toward a goal adds "Started from a trend weight of … at the …
  check-in."
- **Export reminder:** a surface card with caption text and a quiet accent link, still a
  named `aside` (**Your data**).

## Alternatives

| Option | Why not |
|---|---|
| B: no start, a line from the trend to the goal | Shows only what's left, not the progress made. |
| C: the first weigh-in ever as the start | Wrong once the goal weight has changed. |
| Storing a start weight when the goal is set | New stored data and a schema change, outside the UI phases' rules. |
| A colored label (green down, amber up) | Whether a change is good depends on the goal, and color alone would say it. |

## Consequences

- No schema or stored-data change, and no change to an existing calculation; `goalStart`
  is a new pure function with example and property tests.
- With one check-in on the goal so far, the start is that check-in's trend, so the marker
  sits at the start until the next check-in.
- A goal weight changed and then changed back starts a new run from the change back.
- Only check-ins this version can read count. A newer version's check-in that this one
  can't read doesn't end a run, so an older client could show a start from before a change
  made there. Check-ins are read this way everywhere else too (`readableCheckins`).
- The line's position is unit-free; its labels follow the chosen unit.
