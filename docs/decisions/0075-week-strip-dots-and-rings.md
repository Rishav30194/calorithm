# 0075. The week strip: a dot under each logged day, and a ring only where there's a target

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 32 asks for a dot under each logged day in the log's week strip, and a ring only where
the day has a target. Until 0.69.0 every day drew a ring: a gray track with nothing in it on
a day without a target, which looked the same as a day with a target and nothing eaten. No
mark said a day had been logged, so a day of 0 kcal entries or a fasting day marked complete
looked like a day forgotten.

Three choices came up while building it: what counts as logged, what a day without a target
shows where the ring was, and how big the dot can be while phase 25's first screen (today's
summary and a first meal of three at 360 by 780 pixels) still fits.

## Decision

- **Logged** follows the habit calendars (decision 0037): an entry of any kcal, or the day
  marked complete. Each day's link adds ", logged" to its name, since the dot is hidden from
  screen readers.
- **A day without a target** keeps an empty ring's room, so the week's numbers stay on one
  line. Before the first check-in, no day can have a ring, so the strip has no ring room at
  all; once any check-in exists, every week keeps it.
- **The dot** is 4 pixels in the kcal ink (decision 0065) and takes the place of the gap above
  it, so the strip grows by 4 pixels.

## Alternatives

| Option | Why not |
|---|---|
| Logged means an entry only | A fasting day marked complete would show no dot, though the habit calendars count it |
| No room where a ring would be | The day numbers would sit at two heights in a week that's partly before the first check-in |
| Decide the ring room per week | The strip changed height by about 38 pixels on a swipe back past the first check-in's week (found in the code review) |
| A 6-pixel dot | Made the phase 25 first-screen fit fail by 3 pixels |

## Consequences

- A logged day reads at a glance, and a day without a target no longer looks like an empty
  one.
- `weekSummary` returns the week with a `rings` flag, at the cost of one more read of the
  local check-ins.
- At 1x the dot sits close under the digits; on the iPhone at 3x it has about 3 points of
  room. If the iPhone check finds it cramped, it can move up only by taking space from the
  first screen.
