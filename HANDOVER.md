# Handover

Next steps, open questions, and warnings for the next session. Branch, push, PR, and CI state
aren't recorded here: the session-start hook prints them live. Phase status is in
`docs/phases.md`. Lasting rules live in the docs: process in `docs/development.md`, test
conventions in `docs/testing.md`, and interface conventions in `docs/architecture.md`,
"Interface conventions".

## Next

Where things stand (2026-12-21): the app is live at
`https://rishav30194.github.io/calorithm/` as **0.92.1** (tag `v0.92.1`). The hosted
project has migrations through `20261129020000`, and `min_app_version` is 0.19.0.

- **Review phases 42 to 55 are planned** (added 2026-12-21, from the product review of
  2026-12-20 at 0.92.1; `docs/phases.md`, "Review phases"). The user starts with phase 42 (CI
  back on and the flaky tests), then phase 43 (display fixes). Each phase's open questions
  are the user's to answer before its plan is approved. Phase 12 still waits for the
  MacroFactor subscription, and the session-start hook names it as current since it's the
  first not done.
- **Cleanup phases 38 to 41 are done:** 38 (docs), 39 (code structure), 40 (tests for
  domain, data, sync, and the database; #225, #227, #228), and 41 (screen and browser tests;
  #229 to #233). The desktop browser project now runs only tests tagged `@desktop` (decision
  0094).
- **Test helpers:** `pickerProps` in `src/ui/log/testing.ts` is the pattern for a screen with
  many props: one helper with quiet defaults, so a test names only what it checks.
  `src/ui/testing.tsx` holds `stubDialogs`, `signOutControls`, and `renderShell`. Coverage of
  `src/ui/profile/parse.ts` can differ by a branch between runs, since its property tests
  draw random inputs; rerun before reading such a drop as real.
- **Docs:** the README and `docs/architecture.md` match 0.92.1 (checked 2026-12-12); update
  them when a change alters what users get.
- **Phase 42 is in progress.** PR 1 (`chore/turn-ci-back-on`) turns CI back on: it runs on
  every PR and push to `main`, and `deploy.yml` deploys only a commit that passed it
  (`workflow_run`). A manual CI run (2026-12-21) failed two layout tests that pass on macOS:
  the log screen's 360 by 780 fit test (Breakfast ended at 740, past the tab bar at 723) and
  the weight chart's one-line test. The app's font is `system-ui`, San Francisco on the
  iPhone; CI's Ubuntu draws DejaVu Sans, and a second run with Inter as its system font failed
  both the same way. The user chose (2026-12-21) to run both only on macOS:
  `needsAppleFont()` in `e2e/helpers.ts` skips them elsewhere (`docs/testing.md`). No flaky
  test failed again, so the phase has no second PR.
- **Little room at 360 pixels with a wider font:** the same two layouts wrap with DejaVu Sans
  and Inter. A phone whose system font is wider than San Francisco, such as an Android phone
  at a larger text size, may wrap them too. Not measured; worth checking before friends with
  Android phones join.
- **Packages** (decision 0038): the next routine update is early March 2027. The monthly
  `npm audit --omit=dev` is next due early January 2027; the baseline on 2026-11-29 was 0
  vulnerabilities.
- **Phase 12** (review against MacroFactor) waits for the user's subscription.
- **Optional iPhone check:** **Export changes** in the sign-out warning. It shows only when
  signing out with changes that haven't synced: log an entry offline, then sign out.
- **For the user, if not done yet:** delete the old Keychain item with
  `security delete-generic-password -s calorithm-supabase-db`.

Follow-ups, none scheduled; each needs the user's yes. The unused `SectionHeader`, the
unused Supabase clients, the "First estimate" label, the `backup.ts` comment, and
`RETIRED_CACHES` moved into phases 43 and 55.
- `SegmentedControl`'s selected segment may show no visible focus outline (its text color on
  the page). Fix it as `ChipGroup` does when a change touches it.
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

- **Flaky tests.** Each failed once or twice in a full run and passed on its own. On
  2026-12-21 (phase 42) none failed again: each browser test passed 20 runs in a row on the
  phone project, the setup unit test file passed 10 runs, and three full browser runs passed
  115 of 115. The log fit, update, and check-in failures were all on the desktop project, which
  since decision 0094 runs none of them. The log fit test also passed 3 runs with a suffix of
  six wide letters, so the random suffix doesn't explain a phone failure. If one recurs, read
  its own trace:
  - `e2e/log.spec.ts`, the log screen's 360 by 780 fit test (twice on 2026-12-12, desktop,
    Breakfast 37 pixels lower each time).
  - `e2e/weight.spec.ts`, "switch without changing stored values" (2026-11-22).
  - `e2e/update.spec.ts`, "Later hides the prompt until a newer deployment or the next start"
    (2026-12-04, desktop: the update region never appeared).
  - `e2e/checkin.spec.ts`, "saves targets that the log screen then shows" (2026-12-08,
    desktop, at UTC midnight: the page stayed on Weight after the weigh-in).
  - A unit test: `src/ui/setup/setup.test.tsx`, "needs a weight while none is saved"
    (2026-12-14, in the commit hook's `check:fast`: focus stayed on **Next** instead of the
    step heading).
- **Screenshots aren't byte-for-byte stable:** `settings-account-first-screen.png` differed in
  a 2 by 32 pixel strip between two runs of the same code, and the goal screen's select
  chevron moved 2 pixels on `main` too (2026-12-12). Compare against a run of `main` taken the
  same session, not an older one.

  Local runs keep a trace of every failure in `test-results/`. When one recurs, keep the
  trace, open it with `npx playwright show-trace`, and fix the cause from it without
  weakening what the test asserts.
- **Seed user shared across files.** `e2e/sync.spec.ts` flips the seed user's units while other
  files' seed-user tests run beside it; serial mode orders only one describe block. No test
  is known to rely on those units; a new one mustn’t (`docs/testing.md`, "Shared users").
- **Moderate audit findings:** 4 sit in `vite-plugin-pwa`'s build-time dependencies (`glob`
  and `minimatch` through `workbox-build`). npm's only fix is a breaking downgrade. Shipped
  packages audit clean (2026-11-29), and CI audits only those.
