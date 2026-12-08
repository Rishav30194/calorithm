# 0067. Protein is a goal: met at or past its target, with no band below

- **Status:** Accepted
- **Date:** 2026-12-07
- **Supersedes:** none

## Context

Before this, protein past its target read like kcal past its: "12.8 g over 147.6 g" in the
day summary's **Left** view, and "6 g protein over" in the amount sheet's "After this". But
the protein target is a minimum to reach, set from body weight (`proteinGPerKg` times trend
weight), not a limit. Calling more protein "over" frames reaching the goal as a slip. The
protein bars already stayed full past the target (decision 0066).

Decision 0066 gave kcal a band of up to 5% past its target that reads "On target". Protein
could have a matching band below its target.

## Decision

- **Met:** `proteinGoal` in `src/domain/targets.ts` returns met, or not met with what's left.
  It compares at the one decimal shown, and reaching the target exactly is met, so a day never
  reads "0 g protein left". Entries store protein at one decimal and the target is rounded to
  one, so the rounding only absorbs floating-point error in a day's sum; it isn't a band.
- **Words:** the day summary's **Left** view reads "Target met" beside the **Protein** label,
  with a check; the amount sheet reads "After this: … · Protein target met". Below the
  target, both keep "N left". The **Eaten** view keeps "eaten of target".
- **Check:** Lucide's `check`, in the text color, hidden from screen readers since the words
  say the same. Not teal, which marks actions only (decision 0065), and not a new green,
  which would add a success color beside red.
- **No band below:** 145 g of a 147.6 g target reads "2.6 g left".
- `leftOf` had no other callers, so it and its tests are removed; `proteinGoal`'s tests
  replace them.

## Alternatives

| Option | Why not |
|---|---|
| A band below the target, like kcal's 5% (145 of 147.6 g reads as met) | The target is already a minimum the user set; "2.6 g left" is useful and doesn't judge |
| Keep "N over" for protein | Frames reaching the goal as going past a limit |
| Show the check in the **Eaten** view too | Outside the phase's scope; "160.4 g of 147.6 g" already reads without judgement |
| The check in teal or a new green | Teal is for actions only (decision 0065); green would be a new color role paired with red |

## Consequences

- Past the protein target, the app says the goal is met and nothing about how far past it.
- A day a few tenths of a gram short reads "0.1 g left", not met. Revisit with a band if the
  user finds that fussy.
- The protein bars are unchanged: full past the target in the summary and on **Progress**.
