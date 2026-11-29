# 0037. Progress averages count only logged days

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** none

## Context

Phase 20's progress views show averages: the week's kcal and protein, and over 30 days the
average difference from the target and the maintenance estimate. Most people miss logging
some days. Treating a missed day as zero eaten would make every average look like a deficit,
and the check-in already counts only days marked complete for the maintenance estimate.
Phase 20 also gives the weight chart ranges, and the scope left open whether the chart moves to
the new tab.

## Decision

An average counts only logged days: a day with at least one entry, or a day marked complete
with nothing on it (eating nothing counts as zero). An unlogged day shows as "Not logged" or a
gap, never as zero. **This week** counts today, since the week is still in progress. The
30-day intake view covers the 30 days before today, so a half-logged today doesn't pull it
down. The habits grids count rather than average, so they cover the 30 days up to and
including today, and a weigh-in this morning shows at once.
A day's targets come from the check-in in effect that day (decision 0036), and an average
target shows only when every day averaged has one, so a week that starts before the first
check-in compares intake with no target rather than with some days' target. The 30-day
differences from the target and maintenance pair each logged day with its own line and average
over the days that had one, since a paired difference doesn't mix days; when that's fewer than
all the logged days, the screen says how many ("from 3 of 20 logged days"). The weight chart
with its ranges stays on the **Weight** tab, next to the weigh-ins it draws (the user's choice,
2026-11-29); the **Progress** tab holds the week, intake, and habits views. A weight range
counts days back from today, today included (1 week is 7 days, 1 month 30, 3 months 90,
6 months 182, 1 year 365, and all starts at the first weigh-in), and opens at 3 months, the
earlier fixed window. Its average is the mean of the weigh-ins in it. Its change is the trend
on the last day minus the trend on the day before the range, when earlier weigh-ins give it
one, or else minus the trend at the range's first weigh-in, shown then only with at least 2
weigh-ins. Both are kept unrounded until the screen rounds them once in the unit it shows. The trend at the top of the screen still needs a weigh-in in the last 90 days,
whatever the range.

## Alternatives

| Option | Why not |
|---|---|
| Count every day, unlogged ones as zero | Every missed day reads as a fast and drags the average down |
| Count only days marked complete | Most logged days aren't marked; the week would often show no average |
| Hide a 30-day difference unless every logged day had the line | A first check-in inside the 30 days would hide the comparison for up to a month |
| Leave today out of **This week** | On Monday the week would show nothing until Tuesday |
| Calendar months for the ranges | A month's length would vary with the day it's opened; fixed day counts compare like with like |
| Average the trend over the range | The trend lags the weigh-ins, so the average of what the scale said is easier to check |
| Move the weight chart to **Progress** | Separates the chart from the weigh-ins it draws and the form that adds them |

## Consequences

- Averages match what the user ate on the days they logged, not how often they logged; the
  habits grid shows how often.
- A partly logged day counts in full, so a forgotten dinner lowers the average. The habits
  grid's "marked complete" count shows how many days are whole.
- Revisit if the user wants averages over complete days only, as the check-in uses.
