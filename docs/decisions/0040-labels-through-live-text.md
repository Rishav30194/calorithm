# 0040. Nutrition labels read through Live Text and Paste, with photo reading as a fallback

- **Status:** Accepted; its photo fallback was removed by 0041
- **Date:** 2026-11-29
- **Supersedes:** none; builds on decisions 0030 and 0039

## Context

After round 2 (decision 0039), the app's own photo reading (`tesseract.js`) filled 18 of the
35 values that matter on the user's 7 label photos, and none of the photos completely. On the
iPhone the user found it still missed too much to be worth using, and asked for something
that works 8 or 9 times in 10.

The same photos read with Apple's Vision text recognition on the Mac (the engine behind the
iPhone's Live Text), through the app's unchanged parser, gave 34 of 35 values with none wrong
in one text order and 33 in another, and every value on all 7 photos with the two orders
merged. Rebuilding Tesseract's rows from word positions reached 25, with no photo complete.
A web app can't call Apple's text recognition; it can only receive the text Apple reads.

## Decision

Make Live Text the main way in: the label panel shows the steps (Camera, the Live Text
button, Copy All), then a **Paste** button that reads the clipboard in one tap and fills the
food form. The text also goes into the text box, so a misread can be corrected and read
again, and pasting into the box by hand still works when the browser refuses the clipboard.
The app's own photo reading stays below as the fallback that needs no Live Text.

## Alternatives

| Option | Why not |
|---|---|
| Keep improving `tesseract.js` | Each round moved the score a little; it's built for flat scans, not curved, shiny packs |
| A stronger engine in the browser (PaddleOCR on ONNX) | A 10 to 15 MB download (unverified) and days of work for an unproven gain |
| A native app wrapper (Capacitor) calling Vision | One tap, but an App Store build, a paid developer account, and native code to maintain |
| A vision AI model through a Supabase Edge Function | Reverses "no AI" and "photos never leave the phone" |

## Consequences

- Reading a label takes about 5 taps and an app switch, but uses the iPhone's own text
  recognition and works offline.
- How Live Text's Copy All orders a table's text on the iPhone isn't verified; the two orders
  tried on the Mac read 34 and 33 of 35. The user's iPhone check settles it.
- The parser decides the result now, so new label layouts (Indian and EU tables aren't
  measured) are parser work, measured on real copied text.
- Revisit with option B (native wrapper) if the taps are the problem rather than accuracy.
