# 0042. A scanned food's g or ml chosen by hand, not guessed

- **Status:** Accepted
- **Date:** 2026-12-02
- **Supersedes:** none

## Context

A can of milk scanned on 2026-12-02 filled the food form per 100 g. The lookup (decision
0029) sets `ml` only when Open Food Facts' `product_quantity_unit` is `ml`. Of 100 products
in Open Food Facts' "milks" category, sampled the same day (mostly French and Moroccan), 66
had `ml`, 23 had `g` (for example "1000 g" for UHT milk), and 11 had no unit, mostly with
no quantity text either. The data is wrong at the source for about a third of them, and the
user brings a different product most times.

## Decision

The form for a food found on Open Food Facts shows **Measured by**: **Weight (g)** or
**Volume (ml)**, set from the unit Open Food Facts gave. Choosing changes only the serving
unit; the values stay per 100 as given. The app doesn't guess the unit.

## Alternatives

| Option | Why not |
|---|---|
| Read the `quantity` text when the unit is missing | Fixes almost none: the 11 with no unit mostly have no quantity text, and the 23 in g say g there too |
| Guess ml from categories | Wrong both ways on the sample: milk powders are tagged "beverages", a semi-skimmed milk "dehydrated beverages", yogurt and fresh cheese "milks", and about 10 have no tag beyond "milks" |
| Convert values between g and ml | Needs each food's density, which Open Food Facts doesn't give; milk is about 1.03 g per ml, oil about 0.92 |
| Leave it to typing `ml` in **Serving unit** | Works, but is easy to miss while checking a scan |

## Consequences

- A product listed in the wrong unit costs one tap, once: the saved food is reused on the
  next scan of its barcode (decision 0029).
- A wrong guess can't change kcal without the user seeing it, since nothing is guessed.
- When Open Food Facts lists a drink's values per 100 g, saving it in ml treats 100 g as
  100 ml, about 3% off for milk; accepted, as the values themselves are unchanged.
- Revisit if Open Food Facts adds a reliable liquid flag, or if a measured count shows most
  of the user's packs come out wrong.
