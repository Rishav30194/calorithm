# 0043. Ounces and US fluid ounces, converted only within weight or volume

- **Status:** Accepted
- **Date:** 2026-12-02
- **Supersedes:** none

## Context

Phase 22 lets an amount be typed in ounces as well as grams, and in fluid ounces as well as
ml. Two fluid ounces exist: the US one (29.5735295625 ml) and the UK one (28.4130625 ml),
about 4% apart. The avoirdupois ounce (28.349523125 g) is the same in both. Packs and
recipes the user meets in fluid ounces are mostly American. Entries store servings, so the
unit only changes what's typed and shown.

## Decision

`fl oz` is the US fluid ounce, and `oz` the avoirdupois ounce, both exact by definition in
`src/domain/portion.ts`. A food served in `oz` or `fl oz` (also `ounce`, `ounces`, `floz`,
`fluid ounce`, and `fluid ounces`, with any periods or spacing) counts as measured by weight
or volume, as does a bracketed one such as `cup (8 fl oz)`. An amount converts only within its own
dimension: g and oz, or ml and fl oz. The amount step starts on the unit that matches the
**Units** setting, and no per-food choice is stored.

## Alternatives

| Option | Why not |
|---|---|
| The UK fluid ounce | Less common on the packs and recipes the user meets; 4% off for a US one |
| Offer both fluid ounces | A choice most people can't make from the pack, for a 4% difference |
| Convert between weight and volume | Needs each food's density, which no source the app uses gives |
| Remember the last unit per food | A stored setting, synced, for a choice the **Units** setting already makes |

## Consequences

- A UK pack in fluid ounces reads about 4% high in ml; the user can enter its ml instead.
- An amount in ounces shows two decimals, so steps are about 0.28 g or 0.3 ml.
- A serving saved as `1 oz` keeps 28.35 g, since servings' weights round to two decimals.
- On the scanned food's form (decision 0042), switching **Measured by** from `1 oz` gives
  `28.35 ml`: the serving keeps its size in g or ml, read as the same volume, as the switch
  between g and ml already does.
- Revisit if the user meets UK fluid ounces often.
