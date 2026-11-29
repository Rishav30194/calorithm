# 0041. Label photo reading removed; Live Text and Paste is the only way to read a label

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** 0039, and the photo fallback in 0040

## Context

Decision 0040 made Live Text and **Paste** the main way to read a nutrition label and kept
the app's own photo reading (`tesseract.js`, decision 0039) below it as a fallback. On the
iPhone the user found that **Photo of label** still missed fields, or found no label at all,
while **Paste** worked. The photo button sat right below **Paste**, so it was easy to pick by
mistake, and its first use downloaded about 4.5 MB.

## Decision

Remove photo reading: the **Photo of label** button, `labelReader.ts`, `mergeReadings`, the
`tesseract.js`, `tesseract.js-core`, and `@tesseract.js-data/eng` packages, the build step
that copied the language data, and the service worker's `label-reader` cache rule. The app
deletes that cache once at start on devices that still hold it. A photo already in the
library is read the same way as a pack: open it in Photos, Live Text, **Copy All**, **Paste**.

## Alternatives

| Option | Why not |
|---|---|
| Keep photo reading as a fallback | It failed on the user's labels, and invited the mistake of using it |
| Keep it behind a setting | Code and a 4.5 MB download kept for a path that doesn't work |

## Consequences

- One way to read a label, and it uses the iPhone's own text recognition.
- Three packages and a build plugin fewer to maintain and upgrade.
- A device without Live Text (an Android phone, or an older iPhone) can only paste text copied
  some other way, or type the values.
- Revisit if friends on Android need label reading; a vision model or a native wrapper
  (decision 0040's alternatives) would be the options then.
