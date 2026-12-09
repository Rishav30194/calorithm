# 0080. The amount steps by half a serving, 10 g or ml, or half an oz or fl oz

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 33 asks for an amount that can change in steps without the keyboard. Until 0.74.0 the
amount step, the plate's amount, and the entry dialog shared one typed field (decision 0050).
The kit's `Stepper` (decision 0073) leaves each step to the screen. A step has to suit the
unit, since 0.5 means something different in servings, grams, and ounces.

## Decision

- `AmountFields` uses the kit's `Stepper`: −, the amount, +, with the unit choice on its own
  row under it (decision 0070).
- **Steps (`src/domain/step.ts`):**
  - **servings:** 0.5;
  - **g and ml:** 10;
  - **oz and fl oz:** 0.5, about 14 g or 15 ml, close to the metric step.
- **The grid:** a step goes to the next mark on its unit's grid, not the amount plus a step.
  For example, 37 g goes to 40 g with + and to 30 g with −. An amount a float's error from a
  mark counts as on it.
- **Limits:** a step lands only on an amount that logs.
  - − is off at one step or less, since an amount of nothing isn't an entry, and where the
    amount below would come to under the 0.01 servings an entry stores. That happens in a
    serving over 2,000 g or ml.
  - + is off where the next amount would pass what an entry holds (`entryFits`, which
    includes the 1,000-servings limit and the entry's kcal and gram limits).
  - From an empty field, + goes to the first mark that logs: one step, or more in a large
    serving.
  - Text that doesn't read as an amount, such as three decimals, turns both buttons off
    until it's fixed, so a tap never replaces what was typed.
- **Button names:** each button is named for what it changes, such as "10 g more" or "Half a
  serving less" (decision 0073).
- **Layout:** the stepper's hint ("1 serving is 40 g") sits over the field and its error
  under it. Decision 0050 put both under the unit choice, to keep a side-by-side unit choice
  level with the input; since decision 0070 the unit choice has its own row, so that reason
  is gone.
- **Focus:** the field still takes focus when the amount step opens, so typing an exact
  amount stays one tap shorter.

## Alternatives

| Option | Why not |
|---|---|
| A step relative to the serving, such as a quarter of it | Uneven steps from food to food (a 1 g serving of spice against 250 ml of milk), and amounts that don't land on round numbers |
| 5 g or 25 ml steps | 5 g makes a 200 g portion 40 taps from nothing; 25 ml differs from grams for no reason a person sees |
| Amount plus a step, without the grid | 37 g goes to 47 g, then 57 g: the typed oddness never goes away |
| Leave the field without focus, so − and + come first | Typing an exact weight from a scale is the common case, and focus on the field brings the keyboard in one tap fewer |

## Consequences

- A rough amount takes taps, not the keyboard. An exact one from a scale is still typed.
- On the iPhone the keyboard still opens with the amount step, and can cover the preview
  until it's dismissed. Revisit if the user's check finds the steppers unused for that
  reason.
- A large weight is many taps from a small one (from 100 g to 300 g is 20 taps); typing stays
  the way for big changes.
- A stepped weight is on the grid only until it's saved. An entry stores servings to two
  decimals (decision 0050), so 110 g of a 30 g serving is saved as 3.67 servings and reopens
  as 110.1 g; + then goes to 120 g. Keeping the weight exact would mean storing it, a schema
  change outside this phase.
