# 0066. Past the kcal target: no red, a band up to 5% over, and a meter that runs to the amount eaten

- **Status:** Accepted
- **Date:** 2026-12-07
- **Supersedes:** none

## Context

Before this, a day past its kcal target turned the week strip's ring and the **This week**
bar red, and the words read "N over" from the first kcal past it. In a peer-reviewed study
of diet apps (Eikey 2021, BJPsych Open), participants linked red over-budget visuals to
guilt and shame, and said "One calorie over is different than being like 400 calories
over." The redesign review (2026-12-05) found that MacroFactor and Cronometer keep their
colors neutral about adherence, and the user chose no red for food.

Without red, the over state needs another sign. Since 0.61.0 (decision 0065), the kcal
color is a near-ink gray, and the text color is only 1.34 to 1.70 to 1 against it, so a
change of shade alone can't carry the state either.

## Decision

- **Band:** `kcalBand` in `src/domain/targets.ts` puts a day in one of three states, in whole
  kcal: under (with what's left), on target (from the target up to 5% past it), or over (with
  the amount past it). The words read "N left", "On target", or "N over", in the day summary's
  **Left** view and the amount sheet's "After this".
- **Meter:** `meter` in `src/domain/week.ts` uses the same band. Under, a bar or ring fills
  the share eaten. On target, it's full. Over, it runs to the amount eaten: the target falls
  at `target / eaten` along it, a 2-pixel gap in the track's gray marks the target, and the
  part past the gap is in the text color. The gap carries the state without color.
- **Red:** no bar, ring, or line uses `danger`. `ProgressBar` loses its `danger` tone, and
  `src/ui/theme.node.test.ts` fails on a `danger` stroke or fill anywhere, or a red fill
  outside `src/ui/kit/`. Red stays for errors and destructive buttons (**Remove**,
  **Discard**, deleting a weigh-in or the account, signing out with changes not synced), the
  user's choice on 2026-12-07; phase 30's first criterion now reads that way.
- Protein bars stay as they were, full past the target; phase 30's third PR treats protein
  as a goal.

## Alternatives

| Option | Why not |
|---|---|
| Keep red, but only past the 5% band | Still red for food, which the user ruled out |
| A darker overflow alone, with no gap | The kcal and text colors are 1.34 to 1.70 to 1 apart, too close to show the state by shade |
| An overflow arc on a second, inner ring | A second ring in a 36-pixel cell crowds it, and the bar would need a different sign |
| Exact words, with only the drawings banded | A full bar beside "12 kcal over" contradicts itself |
| No band: "N over" from the first kcal | The study's "one calorie over" point; a 5% band is about one small snack on a 2,000 kcal day |
| Band the 30-day averages as well | They compare an average with the target and maintenance, where the exact difference is the point |

## Consequences

- A day at most 5% over reads and draws as on target; past that, the bar or ring shows how
  far over by its length, without red.
- The 5% band is a judgement call the review left open. Revisit it if the user finds days
  marked on target that felt over, or the reverse.
- In the dark theme, the part past the target is close to the kcal gray, so the gaps carry
  the state; the user's iPhone check decides whether that's enough at the ring's size.
- Just past the band, the part past the target is short: about 5% of the bar or ring, so a
  few pixels on the progress table's narrow bars.
- The 30-day averages keep exact words ("N over … on average").
