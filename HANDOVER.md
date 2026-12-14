# Handover

Next steps, open questions, and warnings for the next session. Branch, push, PR, and CI state
aren't recorded here: the session-start hook prints them live. Phase status is in
`docs/phases.md`. Lasting rules live in the docs: process in `docs/development.md`, test
conventions in `docs/testing.md`, and interface conventions in `docs/architecture.md`,
"Interface conventions".

## Next

Where things stand (2026-12-13): the app is live at
`https://rishav30194.github.io/calorithm/` as **0.92.1** (tag `v0.92.1`). The hosted
project has migrations through `20261129020000`, and `min_app_version` is 0.19.0.

- **Cleanup phases 38 to 41:** phases 38 (docs), 39 (code structure), and 40 (tests for
  domain, data, sync, and the database; #225, #227, #228) are done. Phase 41 (screen tests and
  browser tests) is in progress, with its plan approved 2026-12-13 as three PRs. PR 1 (#229),
  PR 2a (#230), and PR 2b (#231) are merged. PR 3, the browser tests (#232), is done. PR 4
  makes the desktop project run only tests tagged `@desktop` (decision 0094), as the user
  chose on 2026-12-14; it builds on #232, so it goes after it. Phase 41 is done once both
  merge. `pickerProps` in `src/ui/log/testing.ts` is the pattern for a screen with many
  props: one helper with quiet defaults, so a test names only
  what it checks. `src/ui/testing.tsx` holds `stubDialogs`, `signOutControls`, and
  `renderShell` for the screen tests outside `src/ui/log/`, which keep their own copies.
  Retake the coverage baseline from `main` for each PR with the command in `docs/phases.md`:
  the comparison script lives only in a session's scratchpad. One whole-suite coverage run
  showed `src/ui/profile/parse.ts` one branch short of `main` and two reruns didn't, since its
  property tests draw random inputs; rerun before reading a drop in a file the PR doesn't
  touch as real. Status is in `docs/phases.md`. The README and `docs/architecture.md` match
  0.92.1 (checked 2026-12-12); update them when a change alters what users get. The
  session-start hook names phase 12 as current, since it's the first phase not done, so look
  up the first cleanup phase not done instead.
- **CI is paused** (since 2026-12-07, #146): `ci.yml` runs only by hand, and `deploy.yml`
  deploys every push to `main`. The plan was to turn it back on once phases 30 to 37 were
  deployed, and they now are, so ask the user. Turning it on reverses #146, as #142 did.
  Until then, the local `check:full` is the only gate, and `npm audit --omit=dev` doesn't run
  on its own: run it before each PR that changes `package-lock.json`.
- **Packages** (decision 0038): the next routine update is early March 2027. The monthly
  `npm audit --omit=dev` is next due early January 2027; the baseline on 2026-11-29 was 0
  vulnerabilities.
- **Phase 12** (review against MacroFactor) waits for the user's subscription.
- **Optional iPhone check:** **Export changes** in the sign-out warning. It shows only when
  signing out with changes that haven't synced: log an entry offline, then sign out.
- **For the user, if not done yet:** delete the old Keychain item with
  `security delete-generic-password -s calorithm-supabase-db`.

Follow-ups, none scheduled; each needs the user's yes:
- `SectionHeader` in the kit has been unused by screens since phase 25; only the kit's tests
  use it. Deleting it needs approval.
- About 26 kB of Supabase clients the app never uses (realtime, storage, functions) could
  leave the first load. The figure is from phase 29; measure before acting.
- `SegmentedControl`'s selected segment may show no visible focus outline (its text color on
  the page). Fix it as `ChipGroup` does when a change touches it.
- An adaptive first check-in reads "First estimate" while its text says it came from intake,
  on Plan's card and the guided check-in's step 2.
- `src/domain/backup.ts`'s comment still says the check-in screen shows the backup reminder;
  it moved to Settings (decision 0085). Fix it with the next change there that has a test.
- `RETIRED_CACHES` in `src/ui/pwa.ts`, and its browser test, can go once no device can still
  hold the old `label-reader` cache.
- Unit test coverage prints a parse error for `src/data/openFoodFacts/fixtures/README.md`,
  since the coverage include `src/data/**` takes in a Markdown file. It's harmless: the file
  is left out. Excluding it needs a config change.
- The picker's search could carry into a new food's name.
- Progress doesn't remember the chosen weight range between visits.

## Open questions

- Does a browser retry a failed dynamic import (the built-in food list) without a page
  reload? The picker's **Try again** resets the hook either way; check on the iPhone by
  searching offline before the list is cached, then online.
- Does Supabase's free plan include downloadable backups? The user checks in the dashboard.
- Exact rate limit of Supabase's built-in email sending. Matters only before friends join.
- Open Food Facts asks apps to name themselves in the User-Agent, which browsers can't set;
  the app sends `X-User-Agent` instead (decision 0029), which their API accepts from any
  origin but their docs don't mention. Their docs also ask apps to fill in a usage form;
  that's the user's call.
- How well Open Food Facts covers Indian brands isn't measured: the user's first real scans
  worked (2026-11-22), but no count of misses exists. If misses pile up, consider a note in
  the picker or another source.
- How well labels from India and the EU parse isn't measured. If a label misses, get the
  copied text from the user and fix the parser with a synthetic look-alike in the tests.

## Watch out for

- **Flaky browser tests.** Each failed once or twice in a full run and passed on its own:
  - `e2e/log.spec.ts`, the log screen's 360 by 780 fit test (twice on 2026-12-12, desktop,
    Breakfast 37 pixels lower each time; 20 runs on its own then passed). Likely cause,
    unconfirmed: a name's random suffix in wide letters wraps a row's amount onto a second
    line. The trace has no images, only DOM snapshots.
  - `e2e/weight.spec.ts`, "switch without changing stored values" (2026-11-22).
  - `npm run screenshots` isn't byte-for-byte stable: `settings-account-first-screen.png`
    differed in a 2 by 32 pixel strip between two runs of the same code, and the goal
    screen's select chevron moved 2 pixels on `main` too (2026-12-12). Compare against a run
    of `main` taken the same session, not an older one.
  - `e2e/update.spec.ts`, "Later hides the prompt until a newer deployment or the next start"
    (2026-12-04, desktop: the update region never appeared).
  - `e2e/checkin.spec.ts`, "saves targets that the log screen then shows" (2026-12-08,
    desktop, at UTC midnight: the page stayed on Weight after the weigh-in).

  Local runs keep a trace of every failure in `test-results/`. When one recurs, keep the
  trace, open it with `npx playwright show-trace`, and fix the cause from it without
  weakening what the test asserts.
- **Seed user shared across files.** `e2e/sync.spec.ts` flips the seed user's units while other
  files' seed-user tests run beside it; serial mode orders only one describe block. No test
  is known to rely on those units; a new one mustn’t (`docs/testing.md`, "Shared users").
- **Moderate audit findings:** 4 sit in `vite-plugin-pwa`'s build-time dependencies (`glob`
  and `minimatch` through `workbox-build`). npm's only fix is a breaking downgrade. Shipped
  packages audit clean (2026-11-29), and CI audits only those.
