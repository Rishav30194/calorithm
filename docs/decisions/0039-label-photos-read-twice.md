# 0039. Label photos read in two page modes, merged field by field

- **Status:** Superseded by 0041
- **Date:** 2026-11-29
- **Supersedes:** none

## Context

Phase 13's photo reading (`tesseract.js`, on the device) worked on the iPhone but missed
fields. The user supplied 7 real label photos (US panels; kept on the Mac, never committed).
Run through the app in Chromium, the shipped reader filled 9 of the 35 values that matter
(serving size, kcal, fat, carbs, and protein) and 5 wrong ones, such as a 179 g serving for
170 g and protein 39 for 3. A wrong value is worse than an empty one: decision 0030 leaves a
value empty rather than guess.

The misses come from page layout: in its default mode the reader merges text beside the
table into it and drops rows. Full resolution, grayscale, and contrast didn't help when tried.
A first measurement outside the browser (Node, with differently scaled images) predicted
much better results than the browser gave, so only browser runs count.

## Decision

Each photo is read twice, as one block of text (page mode 6) and as scattered text (mode 11),
and `mergeReadings` combines the two readings field by field: a value both agree on, or that
only one gives, is kept; a value they disagree on is left empty. Readings that name
different bases give nothing, and beside a per-100 basis a reading that found none is
ignored, since it may have read the serving column. The merged basis checks the values again,
so a reading that missed the serving can't pass a nutrient heavier than it, or kcal over 900
per 100 g. The photo is scaled down with the canvas's high smoothing quality. In the browser
this fills 18 of the 35 values with none wrong.

## Alternatives

| Option | Why not |
|---|---|
| One reading, as shipped | 9 right and 5 wrong on the photos |
| Parser fixes only | 9 right and 6 wrong: no gain in the browser |
| Two modes at the default smoothing | 21 right, but 2 wrong |
| A crop step before reading | A new screen; the user decides after the iPhone check whether it's worth building |
| A server or AI model | Ruled out by the user, and a static app can't hide an API key |

## Consequences

- Reading takes about twice as long: about 4 seconds a photo in Chromium on a Mac; the iPhone
  time is unmeasured.
- Half the values are still left for the user to type, so the form's check message stays
  important.
- The measurement covers 7 US panels only; Indian and EU tables aren't measured.
- Revisit with more photos, especially Indian labels, or if the iPhone wait is too long.
