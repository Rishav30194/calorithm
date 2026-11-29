# 0036. Each day in the week strip measured against the check-in in effect that day

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** none

## Context

Phase 17's week strip shows each day's kcal against its target as a ring. Until now only today
was measured, against the latest check-in, because earlier days may have had other targets.
A week can span a check-in, and the past days of a week shown later are the point of the
strip. The app keeps every check-in, but not the history of the profile's higher-calorie days.

## Decision

A day's ring target is the kcal target of the latest check-in dated on or before that day,
split by the profile's higher-calorie days as they are now (decision 0033), with the floor of
that check-in and the profile. A day before the first check-in has no target, and its ring
shows only the day's total. Today's target bars use the same check-in in effect, so the bars
and the ring agree even when a check-in dated later has synced in.

## Alternatives

| Option | Why not |
|---|---|
| Every day against the latest check-in | A day before this week's check-in reads against a target it never had |
| Store each day's target when the day is logged | A new column on `days`, and days logged before it would still need a rule |
| Keep the history of the higher-calorie days setting | A table for a setting that rarely changes; the split moves kcal between days, not the week's total |

## Consequences

- A week that spans a check-in shows each side against its own target.
- After the higher-calorie days setting changes, earlier days read against the new split; the
  week's total target is unchanged, so only the day-by-day split is approximate.
- Revisit if the user wants exact past targets, for example in phase 20's progress views.
