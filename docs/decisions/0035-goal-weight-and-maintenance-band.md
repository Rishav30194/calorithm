# 0035. Goal weight and a maintenance band, chosen at each check-in

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** none

## Context

Phase 18 adds a goal weight to losing and gaining, and a "keep my weight" mode that holds the
trend near a target weight. Until now the profile held only a goal rate, and **Maintain** was a
rate of 0 with nothing to pull the trend back when it drifted. The check-in already applies a
1% rate cap and a calorie floor (decision 0021); the new rules have to sit in front of those,
not replace them. The band is plus or minus 1.5% of the target weight (the user's choice,
2026-11-22); its minimum width, the rate back to it, and when a goal counts as reached are
settled here.

## Decision

The profile stores one more value, `target_weight_kg`, nullable. With a goal rate, it's the
goal weight; with a rate of 0, it's the weight to keep. Each check-in reads the trend weight
and picks a mode (`src/domain/goal.ts`):

| Profile | Trend weight | Mode | Rate requested |
|---|---|---|---|
| No target weight | Any | none | The profile's rate, as before |
| Losing or gaining | Not yet at the goal | `toward_goal` | The profile's rate |
| Losing or gaining | At or past the goal | `goal_reached` | 0 |
| Rate 0 | Inside the band | `maintaining` | 0 |
| Rate 0 | Outside the band | `returning` | 0.25% of trend weight a week, toward the band |

- The band is the target weight plus or minus the larger of 1.5% of it and 1 kg, in whole
  hundredths of a kilogram.
- The rate back to the band is 0.25% of trend weight a week, rounded down to whole hundredths
  (0.17 kg a week at 70 kg). It's well under the 1% cap, which still applies, as does
  the floor.
- A goal is reached at the first check-in whose trend weight is at or past it. That check-in
  requests a rate of 0 and switches the profile to a rate of 0 at the goal weight, so the next
  check-in holds the band around it.
- A skipped week copies the mode with everything else. Only an updated check-in switches the
  profile at a reached goal.
- The projected date is worked out when shown, from the trend weight and the applied rate, and
  only in `toward_goal`.

Every goal needs a target weight once the form asks for one; a null target is only a profile
saved before this, so the app never clears one. The profile's column is listed in
`addedColumns`, as for higher-calorie days (decision 0033): an older app never sends it, so it
can't clear it. The check-ins' columns aren't: for a check-in, null means no goal mode, not
"not set on this device", so the app always sends both. An older app's check-in leaves them
out, and if it rewrites a check-in another device saved for the same date, the server would
keep that device's mode beside the older app's rate. So once 0.19.0 is live on every device,
a second release raises `min_app_version` to 0.19.0, as phase 16 did.

## Alternatives

| Option | Why not |
|---|---|
| A goal mode column on `profile` as well | The rate's sign already says lose, gain, or keep; a second field could disagree with it |
| A band of exactly 1.5%, with no minimum | Under 67 kg the band is narrower than a normal week's water swing, so the rate would flip on noise |
| A return rate that scales with the distance outside the band | Harder to explain in the check-in; a fixed slow rate is predictable and close to maintenance |
| Treat the goal as reached once the trend is inside its band | Stops a loss up to 1.5% short of the goal the user picked |
| One release, with the check-ins' columns in `addedColumns` | A rewritten check-in could keep another device's goal mode beside its own rate, which the database refuses for good |

## Consequences

- The check-in explains every week with one mode, and the database can check that the rate
  matches it.
- An older app that changes the goal rate leaves the target weight in place, so a rate set
  there reads as heading for that weight. With one user on one app version this is accepted;
  revisit before friends join.
- A goal weight on the wrong side of the trend (losing toward a higher weight) reads as
  already reached, since a check-in can't tell it from a goal just passed. The profile form
  refuses one when saving.
- A trend that sits just outside the band moves back at a slow rate, so it can take a few
  weeks to return; revisit if the user finds it too slow.
