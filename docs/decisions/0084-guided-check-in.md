# 0084. The weekly check-in is a guided sheet in four steps

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Until phase 35, a due check-in showed its whole result on the Plan screen at once: the new
targets, the estimate and how it changed, the goal, and the targets by day, with **Save
check-in** at the end. Everything was there, but nothing said what to read first or what had
changed, and on a phone the **Save** sat below several screens of cards. Phase 35 asks for the
check-in to walk through its result one step at a time, with progress, **Back**, and focus
that a screen reader follows, without changing any calculation.

## Decision

- **Start:** while a check-in is ready, Plan's first card says so and has **Start check-in**.
  Under it, Plan keeps the latest check-in's date and cards, the targets in effect until the
  new one is saved, with no next date while one is due. **Save** is no longer on the screen.
- **The sheet:** **Start check-in** opens a kit `Sheet` titled "Weekly check-in", holding the
  check-in as it was when it opened, so a sync while it's open doesn't change what's read or
  saved.
- **Steps:** four for an updated week:
  1. **Your week:** the trend weight, its change over the window, the average intake and the
     complete days it counted, and the complete days in the last 7.
  2. **The new estimate:** maintenance, its change, and how it was worked out, shown in full
     rather than behind a disclosure.
  3. **The new targets by day:** kcal and protein with any safety limit, the targets by day
     with higher-calorie days, and the goal line.
  4. **Save your check-in:** the targets and the estimate again, with **Save check-in**.

  A skipped week has two: **Your week** saying why, then **Save your check-in** with the
  same targets. Every number comes from the parts Plan's cards use (`parts.tsx`), so the two
  can't differ.
- **Moving:** **Next** in the footer, **Save check-in** in its place on the last step, and
  **Back** in the sheet's header from step 2 on. Dots in the footer show the place, with a
  visually hidden "Step 2 of 4" for screen readers.
- **Focus:** each step's heading takes focus on opening and on each change of step, so
  VoiceOver reads it. **Close** gives focus back to **Start check-in**. A save takes **Start**
  away, so focus goes to the new "Last check-in" line once the screen shows it.
- **Saving:** a save that fails keeps the sheet open with the alert; **Close** and Escape
  wait while a save runs. A save closes the sheet and shows "Saved. Your targets are updated."
  as a toast.

## Alternatives

| Option | Why not |
|---|---|
| Keep the result inline, with Save at the end | What phase 35 replaces: no order, and Save far down on a phone. |
| Steps as their own screens under `#/plan` | A half-done check-in would be an address the back button lands in; a sheet is one task that's open or not. |
| Recompute the check-in on each step | A sync mid-way could change the numbers between steps, or between reading and saving. |
| Show only the ready card while due | Plan would hide the targets that apply today until the save. |
| Count dots only, with no spoken position | A screen reader user wouldn't know how many steps are left. |

## Consequences

- The check-in reads in order, and **Save** is always in the footer of its last step.
- Saving takes four taps more than before (three **Next** and **Save**), two for a skipped week.
- `CheckinState` gains `latestGoalStart`, so the latest check-in's goal line keeps its own
  start while a check-in with a changed goal is ready.
- A blocked check-in shows the latest check-in's cards under its card too, which Plan didn't
  before.
- Revisit if users skip straight to **Save**; a "Save now" on the first step would be the
  change.
