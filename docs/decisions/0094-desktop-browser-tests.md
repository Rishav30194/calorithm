# 0094. Browser tests run on the phone project, and on desktop only for what a wide window changes

- **Status:** Accepted
- **Date:** 2026-12-14
- **Supersedes:** none

## Context

Every browser test ran in a phone project (360 pixels, touch) and a desktop project (1280
pixels, mouse), except 18 that change a shared test user and ran on desktop only. Phase 41
measured both on 2026-12-13: phone alone took 64 seconds and desktop 87, and no recorded
failure that only desktop caught was a bug. Each was a known flaky test or data left by
earlier runs. The user chose the recommended option on 2026-12-14.

## Decision

- **The phone project runs every test,** the 18 shared-user tests included.
- **The desktop project runs only tests tagged `@desktop`,** through its `grep`: the text-size
  layout sweep, since a sheet becomes a centered dialog from 640 pixels, and the tap outside
  the day menu, which takes a mouse click there. A tagged test must not change a shared user,
  since the phone project runs it too.

## Alternatives

| Option | Why not |
|---|---|
| Keep both projects for every test | About 50 more seconds a run for checks that repeat phone's, and twice the runs a flaky test can fail |
| Drop the desktop project | Nothing would check the centered sheet or a mouse click outside a menu |

## Consequences

- A full run goes from 193 runs in 150 seconds to 115 in about 102, with nothing skipped.
- A screen that changes at a wide window needs a tagged test, or nothing checks it there.
- Revisit if the app gains a layout for wide windows, or if friends use it mostly on desktop.
