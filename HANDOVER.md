# Handover

Next steps, open questions, and warnings for the next session. Branch, push, PR, and CI state
aren't recorded here: the session-start hook prints them live. Phase status is in
`docs/phases.md`.

## Next

Where things stand (2026-12-05, end of session): the app is live at
`https://rishav30194.github.io/calorithm/` as **0.59.0** (tag `v0.59.0`, #136). Phases 1 to
11 and 13 to 28 are done, each with the user's iPhone check; phase 12 waits for the user's
MacroFactor subscription. The hosted project has migrations through `20261129020000`, and
`min_app_version` is 0.19.0. The README and `docs/architecture.md` match 0.54.0
(2026-12-05); update them when a phase changes what users get. Foods from a barcode scan or
a nutrition label log one serving without the amount step (decision 0031); the user is fine
with that.

0. **Now: phase 29 (polish and quality pass), PR 6 (0.60.0, strings and the screen review,
   decision 0064) built on its branch, its PR waiting for the user's approval.** One verb per
   action (a weigh-in's **Delete** is now **Remove**, the plate's **Throw it away** is
   **Discard**), the food form's four values under **Per serving** with short labels, and
   ingredient and saved-barcode rows as serving, kcal, and protein. The audit table and the
   one finding left (the check-in's own heading) are in `docs/phases.md`. After it merges and
   deploys: the user's iPhone check of 0.57.0 to 0.60.0, then a docs PR marking phase 29 done.
   PR 5 (0.59.0, installed app colors, decision 0063) deployed (#136, 2026-12-05). The bar's
   `theme-color` and a launch's first frame now take the page color in each theme, in place
   of teal; no launch images. Its iPhone check: in light and dark, does the installed app's
   status bar match the header, and does launching flash white or teal in dark mode? Reports
   on iOS 26 conflict (status bar from `theme-color` or from the page), so the check settles
   it; if it still mismatches, try `apple-mobile-web-app-status-bar-style` (needs a
   reinstall). PR 4 (0.58.0, progress and weight at large
   text, decision 0062) deployed (#134, 2026-12-05); `check:full` passed and
   `/code-review` ran (5 nits in the tests, all fixed). Its iPhone check joins 0.57.0's: **This week** and **Show each
   day** stack into day blocks, the habit grids keep seven columns (one-letter names, then no
   numbers), the ranges wrap to rows of three, and the weigh-in input takes its own row. The
   thresholds come from Chromium; if Safari's text runs wider, the iPhone check shows it.
   `e2e/text-size.spec.ts` writes the layout user's synthetic history (`writeLayoutHistory`)
   before it runs. PR 3 (0.57.0, text size, decision 0061) is deployed (#132, 2026-12-05). The plan grew to six PRs
   (2026-12-05, the user's approval): PR 3 follows the iPhone's text size (Dynamic Type)
   and holds the shared layouts at large text, with icons-only tabs when labels don't fit
   (the user's choice); PR 4 does progress and weight. Unverified until the user's iPhone
   check of 0.57.0: the size each text setting gives (likely 17 pixels at the default), the
   Accessibility sizes, and whether a home-screen app follows the setting at all; if the
   Accessibility sizes go far past 32 pixels, the thresholds may need lowering or the root a
   cap. PR 2 (0.56.0, motion, decision 0060) is deployed (#130) and passed the user's iPhone
   check (2026-12-05). PR 1 (0.55.0, #127) is deployed and passed
   the user's iPhone check (2026-12-05). The plan (five PRs, recorded in `docs/phases.md`) was approved on
   2026-12-05, with the user's choice that the installed app follows the iPhone's text size
   (Dynamic Type) in PR 3. PR 1 (0.55.0, decision 0059): the kit's `Skeleton` and
   `EmptyState` replace every **Loading…** and empty line; `check:full` passed and
   `/code-review` ran (4 of 5 findings fixed; the faint light-theme skeleton bars are left
   for the iPhone check). PR 2: entrances only (sheets rise, dialogs scale in,
   menus and toasts fade in, backdrops fade), every class behind `motion-safe:`; `check:full`
   passed and `/code-review` ran (5 of 6 findings fixed; a dialog reopened after Chrome's
   second Escape replays its entrance, accepted in decision 0060). Browser tests that measure
   a size or run axe inside a dialog must wait for `entrancesDone` (`e2e/helpers.ts`) first;
   `expectNoAxeViolations` does it itself. Next: the user's iPhone check of 0.57.0 and 0.58.0 at several text sizes (Settings,
   Display & Brightness, Text Size, and Accessibility, Larger Text) and of 0.59.0's colors in
   light and dark, then PR 6 (strings and the
   screen-by-screen review). Each PR's plan still
   waits for the user's yes. The random `ticks` failure found in PR 1 is fixed (#129: the
   claim of at least 2 gridlines holds from 3 lines up; the charts ask for 4 and 5).
   Phase 28 (check-in
   and progress visuals) is done (2026-12-05): 0.51.0 to 0.54.0 (#117, #119, #121, and
   #124, decisions 0055 to 0058), each PR checked on the user's iPhone; the weight chart's
   check (tap, drag, scrolling, VoiceOver, and the round dots in Safari) passed on
   2026-12-05. Both charts share `src/ui/chart/`: `ticks` (with a minimum step), the
   slider's `indexForKey`, `slotAt` for bars and `nearestAt` for a line, and
   `useChartReadout`. Phase 29's scope is in `docs/phases.md`: skeletons and empty states
   through the kit, motion with reduced motion respected, text size, the installed app's
   look, a strings pass, and a screen-by-screen review. Its plan waits for the user's yes
   (the memory note says every PR's plan does).
   The screenshot
   history writes no check-ins (the script saves one through the app), so the gallery's goal
   line always sits at its start; the unit tests cover a line part-way along.
   `npm run screenshots` now shoots the check-in, progress, and weight screens at 200% text
   (`*-text-200`); there the tab bar's labels overlap, left for phase 29.
   Browser tests open the day field through the button named `Day: …` before
   filling **Day**. A form that stays shown after its save runs it through
   `guardSave(save, { staysShown: true })` (decision 0052). The browser tests need
   `npm run build:local` before `npm run test:e2e` when run alone; Playwright serves the last
   build, and settings sections open through `openSettingsSection` in `e2e/helpers.ts`. A
   segmented choice's option is selected in browser tests through its `label`, since the
   radio is visually hidden and `check()` times out on it.
   Rules for every UI and UX phase: no schema change, no new stored data, and no change to a
   calculation; a phase that finds it needs one stops and asks. Keep the CoFID attribution
   statement wherever its values show. Run `npm run screenshots` before and after each UI PR.
   The session-start hook names phase 12 as current, since it picks the first phase not
   done; phase 12 stays on hold, so read this item instead.
1. **How the UI work goes** (phases 23 to 28 done; 29 left, planned in `docs/phases.md`). A dialog that holds a flow is the kit's `Sheet` (decision 0049; it
   returns focus to an `opener` passed in, since Safari doesn't focus a tapped button, and
   takes a `view` so focus moves to its title when a view change removes the focused
   control); the other dialogs still use `src/ui/Modal.tsx`, which has Chrome's
   second-Escape gap until they move. Use the kit (`src/ui/kit/`) for every button, card, row, choice, menu,
   and header, `variant="danger"` only for confirming what can't be undone, and the tokens'
   class names only; `src/ui/theme.node.test.ts` fails otherwise. Icons: copy from Lucide
   into `src/ui/kit/icons.tsx` when first needed (decision 0045). Confirm a success with
   `useToast().show(...)`; errors stay inline (decision 0047). A menu is the kit's `Menu`, a
   disclosure (decision 0048); a screen that needs its own header action uses
   `HeaderAction`, and the shell gives that route a slot (only the log has one). On the log
   screen, **Select**, **Copy a day from…**, **Foods**, and **Recipes** sit in the header's
   **Day options** menu, and each meal's **Copy from…** in its own menu (**Breakfast
   options**); browser tests open the menu first. The log screen's fit test
   (`e2e/log.spec.ts`, phase 25 criterion) uses the seeded `layout.user`; a local database
   made before 2026-12-04 needs `npm run db:reset` to have it. The kit's `SectionHeader` is
   unused since phase 25; deleting it needs the user's approval. The first-load budget is
   250 kB (decision 0044), 197.5 kB used (0.60.0); about 26 kB of unused Supabase clients (realtime,
   storage, functions) could still be dropped later. A command that edits files and then
   commits runs nothing if the commit hook blocks it, since the hook checks the whole
   command first; edit in one command, commit in the next.
2. **Also proposed: turn CI back on** (not yet approved). "Watch out for" says to restore
   the triggers in `ci.yml` and the `workflow_run` trigger in `deploy.yml` once the app is in
   maintenance, which is after the UI and UX phases. Until then every push to `main` deploys
   with no automatic check, and the local `check:full` before each PR is the only gate.
   Changes to `.github/workflows/` need the user's approval. Other open items, for the user
   to pick from: the optional iPhone check (item 5), the open questions below, and phase 12
   when the subscription arrives.
3. Phases done in recent sessions, for reference: 28 (check-in and progress visuals, done
   2026-12-05, 0.51.0 to 0.54.0, #117 to #124, decisions 0055 to 0058), 27 (forms, foods, and settings, done 2026-12-05: PR 1, 0.47.0, #106,
   decision 0051: kit form pieces and asking before leaving a changed form; PR 2, 0.48.0,
   decision 0052: settings as sections; PR 3, 0.49.0, #111, decision 0053: active or
   archived lists; PR 4, 0.50.0, #114, decision 0054: the weight screen), 26 (adding food, 0.44.0 to 0.46.0, #102
   to #104, decisions 0049 and 0050; the plate bar hides while a source panel is open, a
   change from the scope that the user's iPhone check accepted), 25 (the log screen, 0.41.0 to 0.43.0,
   #98 to #100, decision 0048), 23 (design foundation, 0.35.0 to 0.37.0, #90 to #93,
   decisions 0044 to 0046), 24 (app shell and navigation, 0.38.0 to 0.40.0, #94 to #96,
   decision 0047), 21 and 22 (drinks in ml, amounts in oz or fl oz, 0.32.0 to 0.34.0, #84 to
   #86, decisions 0042 and 0043), 20 (progress views, 0.24.0 to 0.27.0, decision 0037; the
   chosen weight range isn't remembered between visits, and the progress browser tests use
   `wednesdayFor` slots 0 to 7, clearing each window first), 17 (moving around and editing the log, 0.20.0 to 0.23.0, decision 0036),
   18 (goal weight and maintenance mode, 0.19.0, decision 0035; known limit: the switch at a
   reached goal writes the whole local profile row, as every profile save does), 19
   (higher-calorie days, 0.13.0, decision 0033), 15 (the plate and meal suggestions, 0.15.0),
   and 16 (quick add and recipes as ingredients, 0.18.0, decision 0034). Their implementation
   notes in `docs/phases.md` hold the details.
4. **Phase 13 (nutrition labels) is done** (2026-11-29, decisions 0039 to 0041). Labels
   are read with the iPhone's Live Text: **Copy All**, then **Paste** in the app (0.29.0 and
   0.30.0, #80 and #81), which passed the user's iPhone check. The app's own photo reading
   (`tesseract.js`) missed too much and was removed in 0.31.0, with its packages; the app
   deletes its old `label-reader` cache at start (`RETIRED_CACHES` in `src/ui/pwa.ts`; the
   browser test seeds the cache from `icon.svg`, where no app code runs, then loads the app).
   Once no device can hold that cache, the cleanup and its test can go. How it got there: on
   the user's 7 label photos, `tesseract.js` read about half the values in the browser;
   Apple's Vision on the Mac read 34 of 35, and Live Text's own transcript (VisionKit
   `ImageAnalyzer`, what Copy All copies) read 35 of 35 once the parser learned its
   layouts. If a label misses, get the
   copied text from the user and fix the parser with a synthetic look-alike in the tests.
   The photos stay out of the repository; `~/Downloads/labels` is blocked for this editor,
   so Finder (through `osascript`) copies them out, and their EXIF orientation must be
   applied before reading them outside the browser. Indian and EU labels aren't measured.
5. Optional iPhone check: **Export changes** in the sign-out warning. It shows only when
   signing out with changes that haven't synced (for example, log an entry offline, then
   sign out). **Export data** in settings and **Import data** passed on the user's iPhone
   (2026-11-22).
6. **Package updates run every 3 months** (decision 0038); the next is early March 2027.
   Between those, run `npm audit --omit=dev` once a month and update a shipped package at
   once if it reports one. Baseline on 2026-11-29: 0 vulnerabilities; next check early
   January 2027. On 2026-11-29, `npm outdated` listed 15 newer versions, none needed:
   `@axe-core/playwright` 4.14.1, Biome 2.6.9, `@playwright/test` 1.65.1,
   `@supabase/supabase-js` 2.119.2, Testing Library `jest-dom` 8.0.0 (a major, on its own)
   and `user-event` 14.6.13, `@types/node` 26.6.11, `@types/react` 19.3.3, Vitest and
   `@vitest/coverage-v8` 5.1.2, `barcode-detector` 3.2.5, fast-check 4.11.0, the Supabase CLI
   3.4.0, and Vite 8.4.0.
7. **Phase 12** (review against MacroFactor) stays on hold until the user has the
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

- axe's target-size rule keeps `position: fixed` elements in a grid apart from the page's
  (axe-core 4.14), so a fixed layer doesn't count as covering what's under it. The kit's
  `Menu` panel is fixed to the viewport for that reason (decision 0048); an absolute panel
  failed axe on short dates about 5 runs in 12. Keep an overlay and its panel both fixed.
- `e2e/update.spec.ts` "Later hides the prompt until a newer deployment or the next start"
  failed once in a full run (2026-12-04, desktop: the update region never appeared) and
  passed 3 of 3 on its own and in the next full runs.
- `npm run screenshots` needs local Supabase running (it writes `screens.user`'s history
  through `docker exec`) and starts its own development server on port 5199. A failed shot
  is reported and the rest still run; the PNGs in `screenshots/` are replaced each run.
- `src/index.css` carries one Biome suppression, for Tailwind's `--text-*: initial` reset,
  which Biome reads as a variable without `var()`. Tailwind's own sizes (`text-sm` and the
  rest) don't exist; use the type scale.
- Vitest turns CSS imports into empty strings, so a test that reads files is named
  `*.node.test.ts` and type-checked with Node's types (`tsconfig.node.json`).
- Vitest restores mocks after each test (`restoreMocks`), so a spy made at module level stops
  working after the first test; make spies in `beforeEach`.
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
- Local Supabase runs on ports 55320 to 55329. Start it with `npm run db:start` before
  `npm run dev`, `check:full`, or the e2e tests.
- The app and preview live under `/calorithm/`, also locally.
- First-load JavaScript is 197.5 kB of the 250 kB budget (0.60.0, 2026-12-05, decision 0044); the log,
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
  After many full runs the random days start to collide: on 2026-12-02 `e2e/log.spec.ts`
  "yesterday's food is re-logged" found 1,378 kcal already on its day. Run `npm run db:reset`
  before `gh pr create` to clear them.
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
  packages audit clean (2026-11-29), and CI audits only those.
- Package versions stay pinned until the user approves an upgrade; updates follow the
  schedule in decision 0038 (Next, item 6).
