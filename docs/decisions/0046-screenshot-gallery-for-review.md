# 0046. A screenshot gallery for review, not screenshot tests

- **Status:** Accepted
- **Date:** 2026-12-03
- **Supersedes:** none

## Context

Phases 23 to 29 change how every screen looks without changing what it does. The browser
tests check behavior and run axe, but nothing shows whether a screen still looks right. The
user works on macOS, CI runs on Linux, and fonts and anti-aliasing differ between them, so
the same screen renders slightly differently on each. Every UI phase changes screens on
purpose.

## Decision

`npm run screenshots` writes every screen and the main dialogs at 360 pixels, in both
themes, to a gitignored `screenshots/` folder, from synthetic history for a seed user no
test uses (`screens.user`). It's run by hand before and after a UI PR, and the sets are
compared by eye. It never runs in `check:full` or CI, and never fails a build.

## Alternatives

| Option | Why not |
|---|---|
| Playwright `toHaveScreenshot` in the browser tests | Needs separate macOS and Linux baselines, updated on every intended change across seven phases; small rendering differences cause failures that aren't bugs |
| A hosted visual review service | A paid outside service that would receive screenshots of the app |
| No visual check | UI phases would rely on memory of how each screen looked |

## Consequences

- A before-and-after look at every screen takes about a minute, with no baselines to keep.
- Nothing catches a visual regression automatically; it depends on someone looking.
- Worth revisiting once the UI phases end and screens change rarely: pixel comparisons
  would then fail only on real regressions.
