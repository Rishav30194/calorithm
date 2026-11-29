# Handover

Next steps, open questions, and warnings for the next session. Branch, push, PR, and CI state
aren't recorded here: the session-start hook prints them live. Phase status is in
`docs/phases.md`.

## Next

Where things stand (2026-11-29): the app is live at
`https://rishav30194.github.io/calorithm/` as **0.23.0** (tag `v0.23.0`). Phases 1 to
11 and 14 to 19 are done, each with the user's iPhone check; phase 13 is parked; phase 12 waits
for the user's MacroFactor subscription. The hosted project has migrations through
`20261129020000`, and `min_app_version` is 0.19.0. The README, `PLAN.md`, and
`docs/architecture.md` match 0.23.0 (2026-11-29); update them when a phase changes what users
get. Foods from a barcode scan or a nutrition label log one serving without the amount step
(decision 0031); the user is fine with that.

1. **Phase 20 (progress views) is in progress**: the plan of four stacked PRs is in
   `docs/phases.md`, and decision 0037 sets the averaging rules (only logged days count; an
   average target shows only when every averaged day has one). The weight chart's ranges stay
   on the **Weight** tab (the user's choice, 2026-11-29).
   - **PR 1 (0.24.0), branch `feature/phase-20-week`**: the **Progress** tab (fourth of five,
     before **Settings**, loaded on demand) and **This week**. Committed, `check:full`
     passed (first-load 191.5 kB of 200 kB), `/code-review` findings fixed. Not pushed; the
     user asks for push, PR, and merge.
   - **PR 2 (0.25.0), branch `feature/phase-20-intake`, stacked on PR 1**: **Last 30 days**,
     the intake chart against the target and maintenance. Not pushed. The browser tests'
     seed user has no check-in in its random past weeks, so the target and maintenance lines
     are checked by unit tests only; check them on the iPhone, where check-ins exist.
     `/code-review` findings fixed (8edf466): the progress browser tests now use a fixed past
     week per test and project and clear its window first (`clearDaysOf` in
     `e2e/database.ts`), so later PRs' progress tests should do the same with new slots.
   - **PR 3 (0.26.0), branch `feature/phase-20-habits`, stacked on PR 2**: **Habits**, the
     weigh-in and marked-complete calendars over the 30 days up to today. Not pushed;
     `/code-review` findings fixed (all minor; the extra weigh-in read in every
     `progressDays` call is kept on purpose, see the PR 3 notes).
   - **PR 4 (0.27.0), branch `feature/phase-20-ranges`, stacked on PR 3**: weight ranges
     (1W to All) on the **Weight** tab, with the average and the change over the range,
     replacing **Show all weigh-ins**. Not pushed; `/code-review` findings fixed (the
     change now runs from the day before the range, and stats round once on screen).
   - All four PRs are built; none is pushed. To ship: push, open, and merge them in order
     (see "How stacked PRs go"), then the user's iPhone check closes the phase. Check there:
     the target and maintenance lines on **Last 30 days** (no browser test has a check-in),
     the habit calendars, and the range buttons.
   - Charts need text alternatives; the week view uses a table, and the week strip's rings
     (`WeekStrip.tsx`) show the `aria-hidden` graphic with a named item.
   Phase 17 is done (2026-11-29, 0.20.0 to 0.23.0, #68 to #71, decision 0036), with the
   user's iPhone check passed: the week strip, swiping, the title's date field, eaten and
   left, selecting to copy, move, remove, or make a recipe, and copying a day.
   Phase 18 is done (2026-11-29, 0.19.0, decision 0035). Known limit: the switch at a reached
   goal writes the whole local profile row, as every profile save does.
2. Phases done in recent sessions, for reference: 17 (moving around and editing the log,
   0.20.0 to 0.23.0, decision 0036), 18 (goal weight and maintenance mode,
   0.19.0, decision 0035), 19 (higher-calorie days, 0.13.0, decision 0033),
   15 (the plate and meal suggestions, 0.15.0), and 16 (quick add and recipes as ingredients,
   0.18.0, decision 0034). Their implementation notes in `docs/phases.md` hold the details.
3. **Phase 13 (nutrition label photos) is parked** at the user's request. It works on the
   iPhone but needs a close photo and sometimes misses fat, carbs, protein, or the serving
   size. Plan when resumed: the user puts 5 to 10 failing photos in `~/Downloads/labels`
   (used locally only, never committed); measure each change on them and keep what helps:
   read at higher resolution and enlarge small text (the 2000-pixel downscale in
   `labelReader.ts` is the likely cause), grayscale and contrast, try two Tesseract table
   modes and keep the reading with more values, teach the parser real misreads (columns
   read separately, "g" read as "9"), show the read text beside the form with **Fix the
   text**, and maybe a crop step. Workaround meanwhile: crop to the table in Photos first.
   The first photo downloads about 4.5 MB (checked on the live site).
4. Optional iPhone check: **Export changes** in the sign-out warning. It shows only when
   signing out with changes that haven't synced (for example, log an entry offline, then
   sign out). **Export data** in settings and **Import data** passed on the user's iPhone
   (2026-11-22).
5. **Package updates are due** (checked 2026-11-29 with `npm outdated`; none installed, since
   upgrades need the user's approval): `@axe-core/playwright` 4.14.1, Biome 2.6.9,
   `@playwright/test` 1.65.1, `@supabase/supabase-js` 2.119.2, Testing Library `jest-dom`
   8.0.0 (a major) and `user-event` 14.6.13, `@types/node` 26.6.11, `@types/react` 19.3.3,
   Vitest and `@vitest/coverage-v8` 5.1.2, `barcode-detector` 3.2.5, fast-check 4.11.0, the
   Supabase CLI 3.4.0, and Vite 8.4.0. Check each release is at least 7 days old before
   proposing it, and propose `jest-dom` 8 on its own. `tesseract.js-core` shows 6.1.2 as
   "latest", which is older than the installed 7.0.0: leave it.
6. **Phase 12** (review against MacroFactor) stays on hold until the user has the
   subscription.

How the user works: macros only (kcal, protein, carbs, fat), no AI logging, no bulk food
database, Indian foods with no beef or pork. The user asks for push, PR, and merge
explicitly each time (usually "push, open the PR, and merge" in one message); the
permission check blocks a push they haven't asked for. Plans need approval before code; the
user usually picks the recommended option in a question.

How stacked PRs go (phases 16 to 19): build each PR on its own branch on top of the last,
open and merge them in order, and after each squash merge rebase the next branch with
`git rebase --onto main <last commit of the merged branch> <next branch>`; `gh pr merge
--delete-branch` also deletes the local branch, so use its commit hash. That hash must be the
one the next branch was built on: once a branch is rebased, the branch after it still sits on
its old commit, so note each branch's original tip (`git log --oneline` before starting)
and use that, or the rebase replays the earlier PRs and conflicts everywhere (happened in
phase 17). Run `npm run
db:reset` on each branch before `gh pr create`, since `check:full` compares the generated
types and the pgTAP tests with that branch's migrations. After a merge, the newest deploy run
in `gh run list` can still be the previous one; wait for the run titled with the merged PR.
A migration that only changes a constraint can't be confirmed through the public API, so rely
on the user's `migration list --remote`; a changed value or column can be read back.

How releases go: bump the version for each user-facing release (`docs/development.md`,
"Versions and tags"). A PR with a migration waits until the user applies it to the hosted
project (`docs/production.md`, step 6, VPN off; the user runs the commands Claude gives,
from the branch that holds the migration), because every push to `main` deploys at once
while CI is paused. After the user applies one, check the columns through the public API:
a missing column returns 42703 ("does not exist"), an existing one 42501 (permission
denied for anonymous requests); the URL and publishable key are in the live bundle.

The hosted test account (the user knows which) holds the user's phone entries and a few
test foods; never delete it or its data without the user's approval. If not yet done, the
user deletes the Keychain item: `security delete-generic-password -s calorithm-supabase-db`.

Pushes and fetches use `git -c credential.helper= -c 'credential.helper=!gh auth git-credential'`
(then `push` or `fetch`), because git has no stored GitHub credentials and the global git config stays untouched.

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

## Watch out for

- CI is paused (2026-11-21, the user's request, to speed up feature work): `ci.yml` runs only
  by hand, and `deploy.yml` deploys every push to `main`. `npm run check:full` before each
  PR is the only gate, so never skip it. Turn CI back on when the app moves to maintenance:
  restore the triggers in `ci.yml` and the `workflow_run` trigger in `deploy.yml`.
- `e2e/account.spec.ts` deletes `delete.me@calorithm.test`; `e2e/database.ts` puts it back
  first with `docker exec supabase_db_calorithm psql`. The container name comes from
  `project_id` in `supabase/config.toml`.

- The camera tests (`e2e/camera.spec.ts`) run on the full Chromium build
  (`channel: 'chromium'`), because Playwright's headless shell has no camera capture. CI's
  `playwright install chromium` should install both; unverified while CI is paused.
- Open Food Facts allows 15 product reads a minute per IP address; probing it by hand during
  development hits that quickly.
- `vite.config.ts` copies the label reader's English data to `tessdata/eng-VERSION/`,
  because tesseract.js 7.0.0 can't take language data directly (it uses the data as the
  language's name). Recheck this when upgrading tesseract.js.
- Local Supabase runs on ports 55320 to 55329. Start it with `npm run db:start` before
  `npm run dev`, `check:full`, or the e2e tests.
- The app and preview live under `/calorithm/`, also locally.
- First-load JavaScript is about 192 kB of the 200 kB budget (0.27.0 branch, 2026-11-29); the log,
  food, and backup screens and the built-in food list load on demand. A new screen of any
  size, and the barcode scanner, should too.
- The built-in food list is rebuilt from USDA CSV downloads that aren't committed;
  `docs/catalog.md` explains it. The build refuses ambiguous portions and changed
  descriptions. Items USDA lacks (CoFID values and labelled estimates) live in
  `scripts/catalog/other.json`; `node scripts/build-catalog.mjs --keep-usda` rebuilds them
  without the downloads. CoFID's Open Government Licence needs its attribution statement
  wherever its values show; the picker and the food editor carry it.
- Built-in items hide once copied, so a browser test that picks one first removes the seed
  user's copy (`removeBuiltInCopies` in `e2e/database.ts`) and runs in the desktop project
  only.
- The browser tests can't swipe, so `useSwipe` is covered by unit tests only; the user's
  iPhone check (2026-11-29) covered swiping, including that a swipe from the screen edge
  doesn't also move a day.
- Playwright's `filter({ hasNot })` checks an element's descendants, not the element; to
  skip the current day in the strip use `locator('a:not([aria-current])')`.
- The browser tests run a production build, so React's development double-run isn't covered.
  After changing `DataProvider`, also check `npm run dev` for console errors. Another project's service worker
  at `localhost:4173/` can take over the page; use incognito or unregister it in DevTools.
- Each picker row has a **+** button named "Add … to the plate" (phase 15), so tests find a
  row by the start of its name (`/^Oats/` or `` new RegExp(`^${name}`) ``), not a bare match.
  `e2e/log.spec.ts`'s `addFood` saves a serving of 40 bowls of 40 g (1600 g), which matters
  when a test types grams.
- The phase 3 log browser tests use a "bowl (40 g)" unit, a piece with a weight, so they
  still log in one tap; a food with a g or ml unit opens the amount step (decision 0031).
- Two browser tests fail now and then: `e2e/weight.spec.ts` "switch without changing
  stored values" and `e2e/log.spec.ts` "a day is marked complete and stays so after a
  reload" (the third, in `sync.spec.ts`, is fixed; see its note). None failed in three full runs of the suite on 2026-11-22 (402
  passed each time). Local runs now keep a trace of every failure in `test-results/`
  (`playwright.config.ts`); when one recurs, open it with `npx playwright show-trace` and fix
  the cause from it, without weakening what the test asserts. Notes on each follow.
- `e2e/weight.spec.ts` "switch without changing stored values" failed once in a full local
  run (2026-11-22) and passed on its own and in later full runs.
- `e2e/log.spec.ts` "a day is marked complete and stays so after a reload" failed once in a
  full run (2026-11-22, desktop): the bottom navigation intercepted the click while the page
  scrolled, and the checkbox didn't change. It passed 16 of 16, then 30 of 30, on its own.
- End-to-end tests that write food or log rows use unique names and random far-future days,
  because the local database keeps rows between runs and both projects share users.
- The sign-out end-to-end tests change `second.user@calorithm.test`'s profile and skip the
  phone project, as `sync.spec.ts` does for the seed user.
- `e2e/sync.spec.ts` "a change made offline reaches the server" failed now and then since
  PR #11. Its first local trace (2026-11-22) showed the cause: the test read the units before
  the first pull reached the screen, so the unit it picked was already the server's and the
  check changed nothing. It now waits for "Everything is synced" first. If it fails again,
  read the new trace.
- An editor formatter reformatted the Markdown tables in `docs/architecture.md` outside
  any edit during PR 1; check `git diff` for unrelated doc changes before committing.
- Every new table needs explicit grants in its migration: neither local (since
  `auto_expose_new_tables = false`) nor hosted Supabase grants anything by default.
  `supabase/tests/privileges.test.sql` checks the exact set for each table; add new tables
  to it.
- Local Supabase accepts a wrong publishable key; hosted refuses it with `Invalid API key`
  (checked 2026-11-21). Test key handling against hosted, not local.
- Supabase CLI 3.x commands such as `db push` and `migration list` target the local
  database unless given `--remote`, even with a project linked. The first hosted push
  (2026-11-21) went to local Docker for this reason.
- `/security-review` needs `origin/HEAD`; in a fresh setup run `git remote set-head origin main`.
- npm 11 holds back `fsevents`'s install script; it's optional and not needed.
- 4 moderate `npm audit` findings sit in `vite-plugin-pwa`'s build-time dependencies (`glob`
  and `minimatch` through `workbox-build`). npm's only fix is a breaking downgrade. Shipped
  packages audit clean, and CI audits only those.
- Package versions stay pinned until the user approves an upgrade; Next, item 5, lists the
  ones due on 2026-11-29.
