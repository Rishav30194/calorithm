# Phases

The build order from `PLAN.md`, with each phase's scope, acceptance criteria, and status. A
phase is done when every acceptance criterion is met, `npm run check:full` passes, and its PRs
are merged.

When a phase finishes, fill in its **Implementation notes**: what was built, what changed from
the plan and why, and anything the next phase must know. Keep each note to a few bullets; the
PRs hold the detail.

The session-start hook reads the **Status** lines, so keep the format: `Not started`,
`In progress`, or `Done (YYYY-MM-DD)`.

## Phase 1 — Foundations

**Status:** Done (2026-11-20)

**Goal:** an empty app that signs in, with every check and gate working.

**Scope:**
- `git init`, the first commit on `main`, then `chore/scaffold`.
- Vite, React, TypeScript (strict settings from `CLAUDE.md`), Tailwind v4, `vite-plugin-pwa`,
  Biome, Vitest, fast-check, `fake-indexeddb`, Playwright, and `@axe-core/playwright`, plus
  Dexie, Zod, `date-fns`, and `@supabase/supabase-js`. Dependencies need the user's approval
  before install.
- `.nvmrc` and `.env.example`.
- All `package.json` scripts from `CLAUDE.md`, "Commands".
- Local Supabase. Migrations for `profile`, `app_config`, the shared trigger functions (set
  `updated_at`, skip updates with an older `client_updated_at`), and row-level security.
  pgTAP tests for both tables and both triggers.
- `npm run db:types` and the generated-types check.
- Sign-in, sign-out, and an empty signed-in shell with bottom tabs and hash routes.
- `src/strings.ts`, theme tokens for light and dark, and the `Intl` formatting helpers.
- GitHub Actions running `check:full` on every PR.
- Decision record template in use.

**Acceptance criteria:**
- [x] `npm run check:full` passes locally and in CI.
- [x] Signing in with the seeded synthetic user shows the empty shell; a wrong password shows
  an error.
- [x] pgTAP proves one user can't read or write another's `profile` row.
- [x] axe reports no violations on the sign-in screen and the shell.
- [x] The production build installs as a PWA in Chrome. (Checked by `e2e/pwa.spec.ts`, and installed
  by hand in Chrome on macOS on 2026-11-20.)

**Implementation notes:**
- Dependencies pinned to exact versions at least 7 days old; `overrides` pins `playwright-core`
  to match `@playwright/test`, because `@axe-core/playwright` takes it as a peer.
- TypeScript 7.0.2 (decision 0011) and the publishable key (decision 0012).
- Local work needs no `.env` file: `scripts/with-local-env.mjs` reads `supabase status`.
- Local Supabase uses ports 55320 to 55329, so it runs beside other local Supabase projects.
- The `/calorithm/` base path applies in dev and preview too, after the preview server served
  `index.html` for every asset under a build-only base path.
- `profile.id` equals `user_id`, so two devices creating a profile offline write one row.
- Biome's Markdown formatter is off, so the docs keep their hand-written tables.
- First-load JavaScript: 129.8 kB gzipped of the 200 kB budget.
- Merged in PR #1 on 2026-11-20 (merge commit 12ecde4).
- Another project's service worker on `localhost:4173` showed its own app at first. Chrome
  scopes service workers by origin and path, so a worker at another app's root path controls
  `/calorithm/` too. Incognito, or unregistering that worker, avoids it.
- On wide desktop windows the screen content sits at the left while the tab bar is centered.
  Cosmetic; the layout targets phones first.

## Phase 2 — Local database and sync

**Status:** Done (2026-11-20)

**Goal:** any table can be written offline and reaches Supabase reliably.

**Scope:**
- Dexie database named per user, with `outbox` and `sync_state`.
- Repository pattern: row write and outbox entry in one transaction.
- Push, pull with overlap and keyset paging, conflict rule, soft deletes, backoff, failed
  entries, and the full resync for devices offline more than 90 days.
- `schema_version` on every row, `min_app_version` check, and the **Update** screen.
- Sign-out syncs, warns about unsent changes, then deletes the local database.
  `navigator.storage.persist()` on start.
- A sync status indicator (last synced, pending count, failures).

**Acceptance criteria:**
- [x] Every sync case in `docs/testing.md`, "Sync", has a passing test.
- [x] A Playwright test writes offline, goes online, and finds the row in Supabase. (A second
  device reads it back from Supabase: `e2e/sync.spec.ts`.)
- [x] Two browser contexts as the same user see each other's changes.
- [x] After sign-out, IndexedDB holds no database for that user. (`e2e/session.spec.ts`,
  also with a second tab open.)

**Plan** (approved 2026-11-20): three PRs.

1. **Engine:** Dexie database, synced-table registry, repository and outbox (one row per
   pending change, collapsed on repeat edits), push with error classes and backoff, pull with
   keyset paging and the one-minute overlap, the full resync rule, an in-memory fake server,
   and unit tests for sync cases 2 to 12, 16, and 18.
2. **Live wiring:** the Supabase adapter with integration tests against local Supabase (new
   `test:integration` script in `check:full`), the sync schedule, the `min_app_version` check
   and **Update** screen (`workbox-window` 7.4.1 becomes a direct dependency), the sync status
   badge and Settings panel with **Discard** for failed changes, and a **Units** setting as the
   first real synced write. Case 13.
3. **Session:** sign-out that syncs, warns, and offers a JSON export of unsent changes;
   separate databases per user; `storage.persist()`; Playwright tests for offline writes, two
   windows, and sign-out. Cases 1, 14, 15, and 17.

Cases 4 and 12 use a made-up table until phase 3 adds parent and child tables and a second
schema version. The server job that removes rows deleted over 90 days ago moves to phase 7.

**Implementation notes:**
- PR 1 (engine), merged in PR #2 on 2026-11-20: `src/data/db.ts`, `tables.ts`, `repository.ts`, and `src/data/sync/` (push,
  pull, `syncOnce`, and the in-memory `FakeRemote`). Sync cases 2 to 12, 16, and 18 have unit
  tests; each guard was checked by breaking it on purpose and watching its test fail.
- A full resync pulls before removing anything, instead of clearing tables first (decision
  0015).
- The outbox holds one entry per row, with a `rev` counter so a push never clears an edit made
  while it was in flight.
- Code review before the PR found 7 real sync gaps, all fixed with tests: rows the server
  skipped as older are fetched back, unreadable rows are retried by id, full pulls never
  delete rows they couldn't read, auth errors don't back off, pulls run during backoff, a
  clock jumping back can't stall sync, and failed changes can be discarded
  (`src/data/sync/discard.ts`).
- PR 2 (live wiring): the Supabase adapter with 12 integration tests against local Supabase,
  the engine schedule, the minimum-version check and **Update** screen (case 13), the sync
  badge and Settings panel with **Discard**, and the **Units** setting. Browser tests already
  cover case 1 (an offline change syncing once back online) and two windows seeing each
  other's change, both planned for PR 3.
- Integration tests confirmed on real Postgres that an upsert skipped as older is missing
  from the returned rows, which push depends on. The library's own read retries are off
  (decision 0016).
- First-load JavaScript is 169.3 kB of the 200 kB budget, up from 129.8 kB. Phase 3 may need
  to load screens on demand.

## Phase 3 — Foods, recipes, and the daily log

**Status:** Done (2026-11-21)

**Goal:** logging a day's food takes seconds.

**Scope:**
- Migrations and pgTAP tests for `foods`, `recipes`, `recipe_items`, `log_entries`, and `days`.
- Food and recipe editors, archiving, recipe totals.
- Today's log by meal, with one-tap re-logging from today, yesterday, and most used.
- Copy a meal from an earlier day. Mark a day complete.
- Daily kcal and protein totals.

**Acceptance criteria:**
- [x] Logging a saved food takes at most two taps from the log screen. (`e2e/log.spec.ts`)
- [x] Editing a food doesn't change any past log entry (unit and end-to-end tests).
- [x] A log made at 00:30 lands on that calendar day. (End-to-end, in the `Asia/Kolkata`
  time zone with a fixed clock.)
- [x] Constraints reject negative kcal, zero servings, and similar values (pgTAP).
- [x] axe passes on every new screen.

**Plan** (approved 2026-11-20): four PRs.

1. **Schema:** migrations and pgTAP tests for the five tables, generated types, table specs in
   push order, Dexie schema version 2 with an upgrade test, and sync case 4 on the real
   `recipes` and `recipe_items` tables.
2. **Calculations and storage:** `src/domain/nutrition.ts` with property tests, repository
   functions, and a `days` id derived from the user and date. From the PR 1 review:
   - Repositories round servings and serving size to two decimals, protein to one, and kcal
     to a whole number before writing, so the server never rejects a stored value.
   - Push holds a log entry or recipe item while its food or recipe has a failed change.
     Without this, the child fails on the foreign key and stays failed after the parent is
     fixed. Sent once the parent syncs or is discarded.
   - From the PR 1 security review: a `days` id computed only from the user ID and date can
     be computed by anyone who learns the user ID, who could then claim that id first and
     block the day's sync. Since `id` is the table's only primary key, the derivation needs a
     per-user secret, or the design changes to rely on the `(user_id, date)` unique key.
3. **Foods and recipes screens**, loaded on demand.
4. **The log screen:** meals, quick re-log, copy a meal, day complete, totals, and the
   end-to-end journeys.

**Implementation notes:**
- References between tables include `user_id`, as foreign keys on `(id, user_id)`. Postgres
  checks foreign keys without row-level security, so a key on `id` alone would let a row
  point at another user's food or recipe.
- Log entries copy the food or recipe's `name`, `kcal`, and `protein_g` (for the servings
  logged) when written, so later edits never change a past day.
- `meal` is one of `breakfast`, `lunch`, `dinner`, or `snacks`; a food is logged by servings.
- The foreign keys have no `on delete` action, so phase 7's job that removes rows deleted
  over 90 days ago must skip foods and recipes that live rows still reference, or remove
  those first.
- `days` and `log_entries` accept future dates on purpose, for logging ahead.
- PR 2: `src/domain/nutrition.ts` rounds at the storage boundary (kcal whole, protein one
  decimal, servings two) and scales a recipe's exact totals before rounding once.
  Repositories are `src/data/foods.ts` and `src/data/log.ts`. Day ids follow decision 0018,
  and a row that fails on the foreign key while its parent has a failed change stays
  queued (decision 0019).
- Log entries store their unrounded per-serving values (`kcal_per_serving`,
  `protein_g_per_serving`), so changing servings rescales exactly, and `logged_at`, which
  orders a meal. Copies of a meal are logged a millisecond apart to keep their order.
- Recipe items have no stored order and come back in id order; the recipe screen sorts them.
- PR 3: food and recipe screens live under the log tab at `#/log/foods` and `#/log/recipes`
  (`src/ui/routes.ts`), and load on demand from `src/ui/food/screens.tsx` as a separate
  chunk. Screens read through `src/data/foodHooks.ts`, which returns view objects, never
  rows. `ScreenErrorBoundary` catches live-query errors and offers **Try again**. Forms
  parse with Zod in `src/ui/food/forms.ts` and accept a decimal comma.
- PR 4: the log screen (`src/ui/log/`) shows today at `#/log` and other days at
  `#/log/day/YYYY-MM-DD`, loaded on demand. `useToday` reads the local day and moves on at
  midnight and when the app returns to the foreground. The picker's Today, Yesterday, and
  Most used rows (last 60 days, top 10) log the servings last logged in one tap; search logs
  one serving. `src/domain/dates.ts` does calendar arithmetic in UTC so daylight saving
  never skips a day.

## Phase 4 — Weight and the trend chart

**Status:** Done (2026-11-21)

**Goal:** daily weigh-ins with a trend line you can trust.

**Scope:**
- `weights` migration and pgTAP tests.
- Weigh-in entry, one per day, in kg or lb.
- `src/domain/trend.ts` with example and property tests.
- SVG chart of weigh-ins and the trend, with an accessible text summary.

**Acceptance criteria:**
- [x] Trend matches hand-computed values for the test histories. (`src/domain/trend.test.ts`)
- [x] Property tests: the trend stays between the lowest and highest weigh-in, and missing days
  carry it forward. (`src/domain/trend.test.ts`)
- [x] A second weigh-in on the same day replaces the first. (`src/data/weights.test.ts`, and
  the database test in `supabase/tests/weights.test.sql`)
- [x] Units switch without changing stored values. (`src/domain/weight.test.ts` and
  `e2e/weight.spec.ts`)

**Plan** (approved 2026-11-21): three PRs, merged as #11 to #13.

1. **Schema:** `weights` migration and pgTAP tests, generated types, `weightsSpec` last in
   push order, and Dexie schema version 3 with an upgrade test.
2. **Calculations and storage:** `src/domain/trend.ts` (an exponential moving average, 10% a
   weigh-in, carried forward over missing days) with example and property tests, kg and lb
   conversion with a round-trip property test, and the weigh-in repository and hooks.
3. **The weight screen**, loaded on demand: weigh-in entry for any day in the profile's
   units, recent weigh-ins to edit or delete, an SVG chart of the last 90 days, a text
   summary, and the end-to-end journeys with axe.

**Implementation notes:**
- PR 1: a weigh-in's id is a UUID v5 of the user and date in its own namespace, checked by
  the database (decision 0020), so a second weigh-in that day, from any device, replaces the
  first. `weight_kg` is `numeric(5,2)` between 20 and 400; `weightsSpec` rejects values
  outside that range before they're sent.
- PR 2: `trend()` in `src/domain/trend.ts` returns one point per day from the first weigh-in
  (or the range start, if later) to the range end, with the trend unrounded; weigh-ins before
  the range still count. It walks every day from the first weigh-in ever, which is cheap for
  years of data; start from the last weigh-in before the range if the chart ever lags. Unit conversion lives in `src/domain/weight.ts`, not `format.ts`,
  and uses the exact pound (0.45359237 kg); `formatWeight` now uses it too. A pound value
  entered with one decimal shows back unchanged (property test). `src/data/weights.ts`
  rounds to two decimals and refuses values outside 20 to 400 kg, and dates before 2000 or
  not real, with a typed result;
  `src/data/weightHooks.ts` reads and writes for the screen.
- PR 3: the weight screen (`src/ui/weight/`) loads on demand at `#/weight`. It shows the
  trend and its change over 7 days, a weigh-in form for today or an earlier day, a chart of
  the last 90 days, and a table of those weigh-ins with their trend (**Show all weigh-ins**
  lists older ones); a row opens an edit dialog with **Delete**. The chart's axis starts at
  the first point in the window. Without a weigh-in in the window, the screen shows no trend,
  since one carried from months ago isn't current. The form's day follows today until a day
  is picked, typed text clears when the unit changes, and the screen waits for the profile's
  unit (`useWeightUnit`) before showing the form. An unchanged pound edit saves nothing, since
  one decimal in pounds doesn't always convert back to the stored kilograms. The SVG
  is hidden from screen readers; a visually hidden summary names its dates and the lowest and
  highest weigh-in, and the table holds the values. `trendChange` in `src/domain/trend.ts`
  gives the 7-day change. The plan's hidden data table became the visible weigh-ins table.
- The browser tests sign in as two synthetic users added to `supabase/seed.sql`:
  `weight.user`, whose units never change, and `units.user`, for the desktop-only units test.
  The seed user can't be used, because `sync.spec.ts` flips its units in parallel. Each test
  fixes the clock to a random past day and waits for the outbox to empty before it ends.

## Phase 5 — Targets and the weekly check-in

**Status:** Done (2026-11-21)

**Goal:** the app sets your targets from your own data each week.

**Scope:**
- `checkins` migration and pgTAP tests.
- `src/domain/maintenance.ts` and `src/domain/targets.ts`, including safety limits.
- Profile screen: height, birth date, sex, activity, goal rate, protein g per kg, calorie floor.
- Progress bars on the log screen.
- Weekly check-in screen: the estimate, how it changed, targets, and any limit applied.

**Acceptance criteria:**
- [x] Every property listed in `docs/testing.md`, "Calculations", has a passing test.
  (`src/domain/trend.test.ts`, `maintenance.test.ts`, and `targets.test.ts`)
- [x] Synthetic 12-week histories give estimates within 50 kcal of their known maintenance.
  (`src/domain/checkin.test.ts`)
- [x] No input produces a target below the calorie floor or a rate above the cap.
  (`src/domain/targets.test.ts`, and the database test in `supabase/tests/checkins.test.sql`)
- [x] A week with fewer than 4 complete days leaves targets unchanged and says why.
  (`src/domain/maintenance.test.ts`, `src/ui/checkin/checkin.test.tsx`, and `e2e/checkin.spec.ts`)

**Plan** (approved 2026-11-21): four PRs, merged as #17 to #20.

1. **Schema:** `checkins` migration and pgTAP tests, generated types, `checkinsSpec` last in
   push order, Dexie schema version 4 with an upgrade test, and decision 0021.
2. **Calculations:** `src/domain/maintenance.ts` (the Mifflin-St Jeor formula, the adaptive
   estimate, blending, and skip reasons) and `src/domain/targets.ts` (rate cap, calorie floor,
   protein), with every property in `docs/testing.md`, "Calculations", and 12-week synthetic
   histories.
3. **Profile screen** on the settings tab: height, birth date, sex, activity, goal rate,
   protein g per kg, and calorie floor.
4. **The check-in screen**, loaded on demand, and progress bars on the log screen, with the
   end-to-end journeys and axe.

Check-in rules: decision 0021.

**Implementation notes:**
- PR 1: a check-in's id is a UUID v5 of the user and date in its own namespace (`checkinId`),
  checked by the database, so two devices running the same check-in write one row. Each row
  stores the result and the inputs used: status (`updated` or `skipped`), method (`formula` or
  `adaptive`), the previous, raw, and new estimates, the targets, trend weight and change, the
  window and its complete days, average intake, requested and applied goal rate, protein
  setting, calorie floor, and which limits applied. Only `too_few_complete_days` is a stored
  skip reason: missing weigh-ins or profile fields block a check-in instead. A skipped week
  copies the previous estimate, targets, and settings; the first check-in is never skipped.
  The database enforces the 150 kcal step, the floor, the 1% rate cap, and which fields each
  method and status carry, with wide ranges the calculation clamps to (decision 0021).
  `checkinsSpec` mirrors every one of those rules and the columns' precision, so a bad row
  fails before it's queued.
- PR 2: `src/domain/maintenance.ts` (`estimateMaintenance`), `targets.ts`, and `checkin.ts`
  (`isCheckinDue` and `runCheckin`, which returns the fields to store, or why the check-in is
  blocked). The adaptive window ends yesterday, since today's log isn't finished, and spans
  up to 28 days from the trend the day before it; the trend weight includes today's weigh-in,
  so a new user gets targets on day one. The rate cap rounds down to whole hundredths, so the
  applied rate never exceeds the database's 1% check. Results are clamped to the `checkins`
  ranges, and a property test runs a check-in and the next one, 7 to 21 days later, against
  every range and rule of the table. A repeated date in the days passed in counts once, the
  last entry winning.
  The 12-week histories (noise-free, ±0.8 kg daily noise, and under-logged incomplete days)
  end within 2 kcal without noise and within 22 kcal with it. The early windows read low
  during weight loss while the trend catches up from its first weigh-in, then recover.
- PR 3: the profile form (`src/ui/profile/`) loads on demand at the top of the settings
  screen. Metric shows height in centimeters; imperial in whole feet and inches. The goal is
  **Lose**, **Maintain**, or **Gain** plus an amount a week, since a phone's decimal keypad has
  no minus key, and protein is a list of 1.6 to 2.2. `profileErrors` in
  `src/domain/profile.ts` holds the profile table's checks, used by the form and by
  `saveProfileSettings`. The form saves only the fields that differ from what it showed, and
  the save merges them onto the stored row: an older open form can't undo another device's
  change, imperial rounding can't rewrite a stored height or rate, and a value this version
  doesn't know survives. Birth dates stop at yesterday, because the database checks them
  against the server's UTC date, which can be a day behind the device. A device without the
  profile fetches the server's copy before showing the form (`loadProfile`), and offline it
  says so with a retry: a form started from defaults would overwrite the server's profile on
  save, which a 360-pixel screenshot caught and an end-to-end test now covers. The browser
  tests use a new synthetic seed user, `profile.user`, desktop only for writes.
- PR 4: the check-in screen (`src/ui/checkin/`) loads on demand at `#/checkin`. When a
  check-in is due it shows the result to save: the estimate, how it changed and how it was
  made, the targets, and any limit applied; or, for a skipped week, why the targets stay the
  same. A blocked check-in links to the weight or settings screen. Otherwise it shows the
  latest check-in and the next date. `src/data/checkins.ts` gathers the inputs from Dexie
  (weigh-ins, each day's logged kcal and completion for the last 35 days, the profile, and
  the latest check-in) and maps `CheckinFields` to the row; a property test runs real
  check-ins through `checkinsSpec`. Today's log shows kcal and protein bars against the
  latest check-in's targets, under the day total, or a link to the check-in before the first.
  Other days show the day total only, since their targets may have differed. Counts in the
  check-in's text are formatted with `Intl`, and a capped rate shows two decimals rounded
  down, so it never reads above 1%.
  The browser tests use a new synthetic seed user, `checkin.user`; since check-ins can't be
  deleted, each test fixes the clock 7 days past the latest stored check-in.

## Phase 6 — Export, import, account deletion, and updates

**Status:** Done (2026-11-21)

**Goal:** you own your data and can leave with it.

**Scope:**
- Versioned JSON export with a Zod schema, and import that validates before writing.
- Export reminder on the check-in screen after 30 days.
- Delete account: password confirmation, an Edge Function or database function that removes
  every owned row and the auth user, then local data.
- **Update available** prompt.

**Acceptance criteria:**
- [x] Export then import into a fresh account reproduces every row (round-trip test).
  (`src/data/backup/backup.test.ts` and `e2e/backup.spec.ts`)
- [x] A malformed or newer-version file is rejected with a clear message and writes nothing.
  (`src/data/backup/format.test.ts`, `src/ui/backup/backup.test.tsx`, and `e2e/backup.spec.ts`)
- [x] pgTAP proves account deletion leaves no rows for that user.
  (`supabase/tests/delete_account.test.sql`, and `e2e/account.spec.ts` end to end)
- [x] A new deployment shows the update prompt without reloading on its own.
  (`e2e/update.spec.ts`)

**Plan** (approved 2026-11-21): four PRs, merged as #22 to #25, then this status change.

**Implementation notes:**
- PR 1: `src/data/backup/`. `buildExport` writes every live row of every table, unsent
  changes included, under a header with the format, version 1, export time, app version, and
  the exporting account. `importData` checks the whole file first (`parseExport`): row shapes
  through the table specs, the database's `CHECK` ranges the specs don't repeat, one row per
  date for days, weigh-ins, and check-ins, and references inside the file. It then writes, in
  one Dexie transaction, each row newer than this device's copy, keeping the file's edit time.
  Another account gets new ids: version 5 UUIDs of the account and old id, so a second import
  merges (decision 0022).
- PR 2: **Your data** on the settings screen (`src/ui/backup/`, loaded on demand) exports the
  file and records the local day in a new local-only Dexie table, `meta` (schema version 5).
  Import checks the file, asks with its export date and item count, then reports how many
  items it added or updated and how many were already current, or why it refused the file. A
  file over 75 MB is refused unread. The check-in screen's reminder (`exportReminder`) counts
  30 days from this device's last export, or from its oldest live log entry or weigh-in when
  it never exported. A synthetic seed user, `import.user`, receives imports in the browser
  tests.
- PR 3: `public.delete_account()` (migration `20261121080000`), a `security definer`
  function that deletes the caller's auth user, so every user table's cascade removes the
  rows. It needs a password sign-in in the last 5 minutes in the JWT's `amr` claim, checked
  against local Supabase Auth, including that a refreshed token keeps the sign-in time
  (decision 0023). **Delete account** on the settings screen asks for the password, signs in
  again with it, calls the function, then removes this device's data and session as
  sign-out does. pgTAP covers the refusals and proves no rows are left in any table; the
  end-to-end test deletes `delete.me@calorithm.test` and puts it back first through `psql` in
  the local database container (`e2e/database.ts`).
- PR 4: the **Update available** banner above every screen, signed in or not, with
  **Update** and **Later**. `usePwaUpdate()` checks hourly and on returning to the
  foreground, reads the waiting worker directly (the plugin misses updates another tab
  found), and turns off the plugin's reload on takeover. The end-to-end test serves its own
  copy of the build (`e2e/deployment.ts`), changes `sw.js` as a deployment would, and shows
  the banner in two tabs; the tab that selects **Update** reloads and the other doesn't.
  Further tests: **Later** hides only the version put off, and **Update** works offline
  once the new version has downloaded.
  Chromium refuses a worker update whose script Playwright intercepts, hence the server.

## Phase 7 — Production

**Status:** Done (2026-11-21)

**Goal:** the app runs on your phone against the hosted database.

**Scope:**
- The user creates the hosted Supabase project, turns off sign-ups, and sets the GitHub
  Actions secrets.
- The user applies migrations to the hosted project, turns on **Secure password change** in
  its Auth settings (decision 0023 relies on it), and deletes a throwaway account to check
  that `delete_account()` works there as it does locally.
- Deploy workflow to GitHub Pages.
- Keep-awake workflow, twice a week so one failed run still leaves a request inside the week.

**Acceptance criteria:**
- [x] The live app installs on the phone and opens offline. (The user installed it on an
  iPhone and opened it in airplane mode, 2026-11-21.)
- [x] An entry made on the phone appears on a laptop, and the reverse. (The phone's log
  entries, food, and weigh-in reached a laptop browser, and a laptop food reached the
  phone, 2026-11-21.)
- [x] A new deployment shows the update prompt on the phone. (Deploying 0.2.0 showed
  **Update** and **Later** on the installed app, and **Update** loaded it, 2026-11-21.)
- [x] The keep-awake workflow has run successfully once. (Run on 2026-11-22 UTC, reading
  `app_config` from the hosted project.)
- [x] Export from the live app downloads a valid file. (`calorithm-export-2026-11-21.json`
  with the export header and every row, checked 2026-11-21.)

**Plan** (approved 2026-11-21): one PR with the deploy and keep-awake workflows and
`docs/production.md`, then the user's setup and the checks in that document. The repository
is made public, because GitHub Pages on the Free plan serves only public repositories.

**Implementation notes:**
- PR #27: `deploy.yml` publishes to Pages after CI passes on `main`, only for the commit
  still at its head, and stops early on a missing or wrong Supabase secret.
  `keep-awake.yml` reads `app_config` on Mondays and Thursdays. Decision 0024 records making
  the repository public.
- PR #28: the hosted project grants nothing on new tables, unlike local Supabase at the time,
  so migration `20261121090000` grants each table's privileges explicitly, and local runs
  with `auto_expose_new_tables = false` to match. The hook now blocks every hosted database
  change, which CLI 3.x names with `--remote`.
- Hosted setup, 2026-11-21: the user created the project, turned off sign-ups, turned on
  **Secure password change**, and set the secrets. Claude applied the first 14 migrations with the user's one-off approval, and the
  user applied the grants migration. Deleting a throwaway account through the live app
  removed it, and its sign-in then failed.
- Releases are tagged: `v0.1.0` marks the first live version, and from 0.2.0 the deploy
  workflow tags each deployed version (`docs/development.md`, "Versions and tags").

## Phase 8 — Carbs and fat

**Status:** Done (2026-11-22)

**Goal:** every food, recipe, and log entry carries kcal, protein, carbs, and fat.

**Scope:**
- Carbs and fat per serving on foods, one decimal place, like protein. Log entries copy them
  at log time, as they copy kcal and protein. Recipe totals add them up from the
  ingredients.
- Schema change in two releases (`docs/architecture.md`, "Schema versions"): add the columns
  as nullable and accept rows without them, then make them required once no client sends the
  old shape. Existing foods show "not set" for carbs and fat until edited.
- The log shows the day's carbs and fat beside kcal and protein, and each entry shows all
  four.
- The export format gets a new version that includes carbs and fat; import still accepts
  version 1 files.
- Optional daily carbs and fat targets, decided at the phase's start (see the open
  question).

**Acceptance criteria:**
- [x] A food saved with carbs and fat shows them on the food, in a recipe's totals, and in
  the log, rounded to one decimal place. (`e2e/foods.spec.ts`, `src/ui/log/log.test.tsx`,
  and the live app on 0.3.0, 2026-11-21)
- [x] Editing a food's carbs or fat doesn't change entries already logged.
  (`src/data/log.test.ts`)
- [x] A device on the previous version keeps syncing while the new columns exist (the first
  release accepts both shapes). (`supabase/tests/carbs_fat.test.sql` accepts rows without
  them, and the push and integration tests prove a version 1 entry keeps stored values;
  not watched on a real device running 0.2.0.)
- [x] Export then import reproduces carbs and fat; a version 1 file still imports.
  (`src/data/backup/backup.test.ts` restores every row of foods and log entries exactly;
  `src/data/backup/format.test.ts` imports rows from before carbs and fat; the export
  format stays version 1, see the implementation notes)
- [x] pgTAP covers the new columns' ranges, and fast-check covers the new totals.
  (`supabase/tests/carbs_fat.test.sql` and `src/domain/nutrition.test.ts`)

**Decided** (2026-11-21): no carbs or fat targets, only totals. Kcal and protein stay the
targets the weekly check-in sets.

**Plan** (approved 2026-11-21): three PRs. PR 1: nullable columns, sync, and Dexie version 6
(decision 0025: the columns stay nullable, and the second release raises `min_app_version`
instead of adding `NOT NULL`). PR 2: totals, the food form, recipes, and the log, then
version 0.3.0; it must also carry carbs and fat through copy and repeat in `src/data/log.ts`,
which build entries from kcal and protein only. PR 3: export format version 2.

**Implementation notes:**
- PR #33: nullable `carbs_g` and `fat_g` on foods, and those plus per-serving copies on log
  entries; schema version 2 with `addedColumns`; Dexie version 6. Push never sends an added
  column as null and splits upserts by column set, because postgrest-js sends one column
  list per request and null for a column a row lacks (decision 0025).
- PR #34 (0.3.0): the form requires carbs and fat; every nutrient line reads "kcal ·
  protein · carbs · fat" through `src/ui/macros.ts`. A day's totals add the known values
  and say when some are missing; a recipe's carbs or fat are not set if any ingredient's
  are, since a logged recipe is one entry. Logged totals are checked locally for precision
  only, like protein.
- PR 3 (0.3.1): the planned export format version 2 was dropped (review of PR 3). Rows carry
  their own `schema_version`, so 0.2.0 already refuses a file with carbs and fat as
  `newer_version`, and a format bump would only have stopped 0.3.0 importing a newer app's
  file. The format stays version 1. Import now refuses carbs or fat on log entries that the
  database's ranges would refuse.
- Release 2: migration `20261122030000` raises `min_app_version` to 0.3.0, after the user
  confirmed their phone and laptop run 0.5.0 (2026-11-22).

## Phase 9 — Recent and frequent foods

**Status:** Done (2026-11-21)

**Goal:** the foods you eat most are one tap away.

**Already built:** the log picker lists **Today**, **Yesterday**, and **Most used**
(`mostUsed` in `src/domain/nutrition.ts`).

**Scope:**
- A **Recent** list: the last distinct foods and recipes logged, newest first, across every
  meal.
- Ranking for **Most used** that weighs recent use over old use, so last month's habit
  outranks last year's.
- Search results in the picker ranked by the same score, then by name.
- Pure ranking functions in `src/domain/`, written test first.

**Acceptance criteria:**
- [x] A food logged yesterday appears at the top of **Recent**. (`recentPicks` tests in
  `src/domain/nutrition.test.ts`, and `e2e/log.spec.ts` on the day after a logged food)
- [x] A food logged daily this month outranks one logged often a year ago in **Most used**.
  (`src/domain/nutrition.test.ts`)
- [x] Typing in the picker search puts frequent matches above rare ones.
  (`src/ui/log/log.test.tsx`)
- [x] Example and fast-check tests cover the ranking; archived foods never appear.
  (`src/domain/nutrition.test.ts`, and `quickPicks` in `src/data/log.test.ts`)

**Plan** (approved 2026-11-21): one PR, version 0.4.0, no migration. **Recent** replaces
**Today** and **Yesterday** in the picker, since it holds both and **Copy from…** re-logs a
whole meal. A log counts 1 on its day, halving every 30 days; **Most used** and the picker's
list rank by that score, over the last 180 days (decision 0026; the plan said 365, cut after
timing it).

**Implementation notes:**
- One PR (0.4.0). `useScores`, `mostUsed`, and `recentPicks` in `src/domain/nutrition.ts`;
  `quickPicks` returns **Recent**, **Most used**, and the scores, which the picker's search
  list sorts by. The window is 180 days, not the planned 365: timing a year of synthetic
  entries gave about 30 ms per refresh on a laptop, and older logs weigh under 1.6%
  (decision 0026).

## Phase 10 — Built-in Indian and gym foods

**Status:** Done (2026-11-22)

**Goal:** common Indian home foods and gym staples are there to pick, without typing their
numbers.

**Scope:**
- A curated list of about 150 to 250 foods, shipped with the app as a small file loaded on
  demand, not stored per user in the database. Picking one copies it into your own foods,
  so editing, sync, export, and logging work as they do today.
- Coverage: staples (rice, roti, chapati, paratha, poha, upma, idli, dosa, dal varieties,
  rajma, chole, sambar, curd, milk, ghee), gym foods (chicken breast, eggs and egg whites,
  paneer, soya chunks, whey protein, oats, peanut butter, Greek yogurt, fish), and common
  fruit, vegetables, nuts, and snacks.
- Each item lists kcal, protein, carbs, and fat per serving, with an Indian household
  serving where one exists (1 katori, 1 roti) and grams.
- Each item cites its source. USDA FoodData Central is public domain and comes first; the
  Indian Food Composition Tables (IFCT 2017) are used only if NIN's terms allow it, which is
  unverified.
- A decision record covers the source, how values were chosen, and how the list is
  updated.

**Acceptance criteria:**
- [x] Searching "paneer", "dal", or "roti" in the picker shows built-in items before you
  have created any food. (`src/data/catalog/search.test.ts`, `src/ui/log/log.test.tsx`, and
  `e2e/log.spec.ts`)
- [x] Picking a built-in item adds it to your foods with all four numbers and its source.
  (`logCatalogFood` in `src/data/log.test.ts`, and `e2e/log.spec.ts`)
- [x] The list loads on demand and leaves first-load JavaScript within its 200 kB budget.
  (Its own 38 kB chunk, precached for offline use; first load 185.0 kB.)
- [x] A test checks every item: four numbers present, energy consistent with protein,
  carbs, and fat, and a source on each. (`src/data/catalog/foods.test.ts`; the energy check
  is "not above 4/4/9 by more than 10%, nor below 45% of it", see the plan.)

**Open question:** whether NIN permits reuse of IFCT 2017 values. Until answered, use
USDA values only.

**Plan** (approved 2026-11-22): USDA FoodData Central only (decision 0027). PR 1: the
curated list, its build script, and tests. PR 2: the picker shows built-in matches and
copies a picked one into your foods, with a nullable `catalog_id` column on foods (a
migration), version 0.5.0. The energy check is "not above 4/4/9 by more than 10%, nor below
45% of it", not "within 10%": USDA's food-specific factors put fruit and vegetables below
the general formula.

**Implementation notes:**
- PR #37: 192 foods from USDA FoodData Central (SR Legacy and FNDDS 2021-2023), built by
  `scripts/build-catalog.mjs` from `scripts/catalog/items.json`; `docs/catalog.md` lists the
  gaps (jaggery, poha, khichdi, and others) and approximations (paneer's carbs).
- PR 2 (0.5.0): the picker searches the list by English and Hindi names once you type, and
  a tap copies the item into your foods and logs one serving. Foods gained a nullable
  `catalog_id` (migration `20261122020000`, schema version 3, Dexie version 7), so a copy
  names its source and the item isn't offered again; push never sends it as null. The
  picker now keeps its search box for someone with no foods yet.

## Phase 11 — Barcode scanning

**Status:** Done (2026-11-22)

**Goal:** scan a packaged food's barcode to add it.

**Scope:**
- A **Scan barcode** button in the picker opens the camera. iPhone Safari doesn't support
  the browser's built-in barcode API, so scanning uses a WebAssembly decoder (for example
  ZXing), loaded only when the scanner opens. Adding it needs the user's approval, with its
  bundle cost.
- A scanned code is looked up first in your own foods, then in Open Food Facts. A found
  product opens the food form filled in, for you to check and save. Not found, or offline,
  opens an empty form with the barcode filled in.
- Foods get an optional barcode field, so a second scan finds your saved food without the
  network.
- Open Food Facts data is under the ODbL: the form and the food show "© Open Food Facts
  contributors" with a link. A decision record covers the license and the privacy of
  sending barcodes to Open Food Facts.

**Acceptance criteria:**
- [x] Scanning a known product on the iPhone fills in its name and four numbers.
- [x] A second scan of a saved product works offline.
- [x] An unknown barcode, a denied camera, and no network each show a clear message and a
  way to enter the food by hand.
- [x] The scanner loads on demand and leaves first-load JavaScript within budget.
- [x] End-to-end tests cover the lookup with a recorded Open Food Facts response, not the
  live service.

**Open questions:**
- Open Food Facts asks each request to name the app and a contact address. Which contact
  should it use? It must not be a personal email unless the user approves.
- How well Open Food Facts covers Indian brands is unknown; check it with real packages at
  the phase's start.

**Plan** (2026-11-22; the user approved both marked points the same day):
- Library: `barcode-detector` 3.2.3 (MIT, 2026-10-19; 3.2.4 was under 7 days old), a
  polyfill of the browser's `BarcodeDetector` on `zxing-wasm`. Its reader WebAssembly is
  about 947 kB uncompressed, loaded only when the scanner opens, and self-hosted instead of
  fetched from its default CDN; confirm the setting in the installed version's types.
  Approved as a new dependency.
- Lookup: Open Food Facts (ODbL), sending only the barcode; attribution "© Open Food Facts
  contributors" wherever its data shows. If a contact is needed, the project's GitHub
  address, never the user's email (approved). Browsers can't set User-Agent, and Open Food
  Facts' docs don't cover browser apps; its API allows an `X-User-Agent` header from any
  origin (checked 2026-11-22), so PR 2 sends the app name and contact there. Unverified as
  their recommended practice.
- PR 1 (0.6.0, one migration): nullable `barcode` on foods (schema version 4, in
  `addedColumns`, Dexie index), an optional **Barcode** field on the food form, and lookup
  of your own foods by barcode, test first.
- PR 2 (0.7.0): **Scan barcode** and **Enter barcode** in the picker; your foods first, then
  Open Food Facts filling the food form; messages for unknown codes, no network, and a
  denied camera; browser tests with a recorded Open Food Facts response; decision 0029.
  Real scanning is checked on the user's iPhone.

**Implementation notes:**
- PR 1 (0.6.0, migration `20261122040000_foods_barcode`): `src/domain/barcode.ts` checks
  the GS1 check digit and stores one form per product (decision 0028): EAN-8, EAN-13, or
  GTIN-14 digits, with a 12-digit UPC-A code as its EAN-13 form, a 14-digit code's leading
  zero dropped, and a zero-padded EAN-8 code as its 8 digits. The database checks only the
  digit pattern. UPC-E (8 digits, check digit on the expanded code)
  isn't read; PR 2 expands it when the scanner reports that format.
- The barcode is nullable and in `addedColumns` (schema version 4), so sync never clears
  it (decision 0025): the form refuses to empty a saved barcode, and an edit without one
  keeps it. Not unique; `findFoodsByBarcode` parses the code it's given and returns active
  foods by name, then archived ones.
- 0.5.0 and earlier drop columns they don't know from pulled rows (as 0.5.0 did
  `catalog_id`), so Dexie version 8 clears the foods pull cursor, and the next pull reads
  every food again without counting as a resync.
- Open Food Facts limits product reads to 15 a minute per IP address. Its v2 API is
  deprecated, and v3.5 and v3.6 replace `nutriments` with a shape that mixes label values
  and estimates, so PR 2 pins v3.4 (decision 0029).
- PR 2 (0.7.0): **Scan barcode** and **Enter barcode** in the picker (`BarcodePanel`). The
  camera and decoder (`BarcodeCamera`, `detector.ts`) load on demand: a 15 kB chunk plus
  the 947 kB WebAssembly, which the service worker precaches (the user approved adding
  `wasm` to `globPatterns`). First-load JavaScript is 186.4 kB. UPC-E scans are expanded to
  UPC-A. `lookupBarcode` checks your foods, then Open Food Facts; a found product fills
  `FoodForm` (split out of `FoodEditor`) per 100 g, and **Save and log** saves the food with
  `catalog_id = 'openfoodfacts'` and logs one serving. A saved archived food is restored
  when logged from a scan.
- The browser tests replay recorded Open Food Facts responses
  (`src/data/openFoodFacts/fixtures`). `e2e/camera.spec.ts` feeds Chromium's fake camera a
  generated EAN-13 video, so the real decoder runs; it needs the full Chromium build
  (`channel: 'chromium'`), because Playwright's headless shell has no camera capture.
- The second-scan-offline criterion is covered for a typed code in the browser tests. On
  2026-11-22 the user checked 0.7.0 on the iPhone: scanning real packs filled the form, a
  saved pack scanned offline, and a denied camera offered typing the code.

## Phase 12 — Review against MacroFactor

**Status:** Not started

**Goal:** a ranked list of improvements, learned from a month of MacroFactor.

**Scope:**
- Starts after phases 8 to 11. The user buys one month of MacroFactor; Claude reviews its
  screens through what the user shares or through Claude in Chrome, whichever MacroFactor
  allows.
- A written comparison, screen by screen: food search and logging, recipes, the weekly
  check-in, weight trend, and settings. For each: what MacroFactor does better, what this app
  does better, and the cost to close the gap.
- Calorithm stays its own design: the review takes ideas, not MacroFactor's food data, text,
  or visual design.
- The output is new phases in this file, each planned and approved before any code.

**Acceptance criteria:**
- [ ] The comparison covers every screen listed in the scope.
- [ ] Each proposed improvement has a size and a reason, and the user has ranked them.
- [ ] The approved improvements are written up as phases here.

**Implementation notes:**
- First pass, 2026-11-22, from MacroFactor's own "Getting Started" video (transcript and
  about 30 screenshots; no subscription yet). The user chose what to build: phases 15 to 20.
  Left out: AI logging, micronutrients, a branded food database, Apple Health, body photos
  and measurements, coaching modules, and carbs and fat targets (kcal and protein stay the
  only targets, decision 0025). The hands-on month stays open, to revisit once these ship.

## Phase 13 — Nutrition label

**Status:** Done (2026-11-29): Live Text and **Paste** read labels (0.29.0 and 0.30.0, #80
and #81), and the user's iPhone check passed; photo reading was removed in 0.31.0 (decision
0041).

**Goal:** fill the food form from a pack's nutrition facts label, when there's no barcode or
Open Food Facts doesn't know it.

Phase 12 waits for the user's MacroFactor subscription, so this phase runs first.

**Scope:**
- A pure parser in `src/domain/` reads label text into a serving (per 100 g, per 100 ml, or
  the label's serving) and kcal, protein, carbs, and fat. It handles the US "Nutrition
  Facts" panel, EU and UK "Nutrition information" tables, and Indian FSSAI "Nutritional
  information" tables; converts kJ to kcal; takes total carbohydrate and total fat, never
  their sub-lines (sugars, saturated); and prefers the per-100 column when there are two.
  A value it can't read is left empty, never guessed.
- Two ways in, both opening the food form filled in, for you to check and save:
  - **Paste label text:** the iPhone's Live Text copies a label's text from the camera or a
    photo. No download, and works offline.
  - **Photo of label:** on-device text recognition (`tesseract.js` 7.0.0, Apache-2.0),
    loaded only on first use and self-hosted. Photos never leave the phone. Approved by the
    user on 2026-11-22; its download size is measured in PR 2.
- Entry points: **Read nutrition label** in the picker, and **Read the label** on the
  barcode flow's not-found and unreachable form, which keeps the barcode.
- No AI and no server: the user wants none, and a static app can't hide an API key.

**Acceptance criteria:**
- [x] Parser tests cover the three label formats with synthetic text, including kJ only,
  two columns, and noisy text recognition output, plus property tests.
- [x] Pasted label text fills the form, and a value the parser can't read stays empty.
- [x] A photo of a real label on the iPhone fills the four numbers, or leaves unread ones
  empty for the user to type. Met through Live Text and **Paste** (decision 0040), checked by
  the user on the iPhone 2026-11-29.
- [x] Text recognition loads on demand and leaves first-load JavaScript within budget. (The
  in-app recognition was removed in 0.31.0, decision 0041; Live Text reads the label now.)
- [x] End-to-end tests cover paste, and a photo built from a generated label image. (The
  photo test went with photo reading in 0.31.0; the tests cover typed text and **Paste**.)

**Plan:**
- PR 1 (0.8.0): the parser, test first; **Read nutrition label** with **Paste label text**
  in the picker and on the barcode form; decision 0030 (parsing rules and leaving values
  empty rather than guessing).
- PR 2 (0.9.0): **Photo of label** with `tesseract.js`, self-hosted, cached after first
  use; browser tests with a generated label image; the user checks real labels on the
  iPhone.

**Round 2 plan (2026-11-29):** measured on 7 of the user's label photos (US panels, kept
on the Mac and never committed), run through the app in Chromium, scoring serving size, kcal,
fat, carbs, and protein (35 values). The shipped reader filled 9 right and 5 wrong. A first
measurement in Node predicted far better and proved wrong, so only browser runs count. The
user chose parser fixes plus reading in two modes (option B); one PR, since the parser fixes
alone gained nothing in the browser:
- PR 3 (0.28.0): parser fixes, two page modes merged field by field, the serving cap
  checked again after merging, and high smoothing when scaling the photo (18 right, 0
  wrong); decision 0039.
- Then the user's iPhone check, which also decides whether a crop step is worth building.

**Round 3 (2026-11-29):** on the iPhone, 0.28.0 still missed too much (and a photo from the
library read nothing; not yet seen). The user asked for 8 or 9 times in 10. Apple's Vision
text recognition on the Mac (the engine behind Live Text) read the same 7 photos into 34 of
35 values through the app's parser, every value with two text orders merged; Tesseract with
rows rebuilt from word positions reached 25. The user chose Live Text and Paste (decision
0040):
- PR 4 (0.29.0): the label panel shows the Live Text steps and a **Paste** button first,
  with photo reading kept below as the fallback.
- Then the user's iPhone check: whether Copy All's text reads fully.

**Implementation notes:**
- PR 1 (0.8.0): `parseNutritionLabel` (`src/domain/label.ts`, decision 0030) reads a row
  only when the nutrient's name comes before its first number, starting at the table (a
  "Nutrition information" title or the per-100 header), so a claim such as "High protein
  20g" above it is skipped. It takes the column the header's "per 100 g" names among its
  "per …" columns (not a "Serving size 100 g" line), joins a name with values that text
  recognition put on the next lines, reads kcal beside kJ and falls back to kJ ÷ 4.184,
  fixes a letter O beside digits (not in "1oz"), and treats a comma as a decimal mark except
  in energy values such as 1,569 or 1.569. It leaves empty a "<" amount, a row missing the
  chosen column, and values no food can have (over 100 g, or 900 kcal, per 100 g).
- **Read nutrition label** in the picker opens `LabelPanel`: paste, **Read label**, then
  `FoodForm` filled for naming and checking, with a message naming any values left empty.
  **Read the label** on the barcode flow's not-found and unreachable form keeps the barcode
  and anything already typed, and values read from the label replace only what they cover.
  `TextField` takes `rows` for a text area.
- PR 2 (0.9.0): **Photo of label** in `LabelPanel` takes a photo or a picture from the
  library (`accept="image/*"`), and `labelReader.ts` reads it on the device with
  `tesseract.js` 7.0.0 (LSTM only, the SIMD core) and `@tesseract.js-data/eng` 1.0.0
  ("best int" English). The photo is scaled to at most 2000 pixels first. The recognized
  text goes into the text box, so a misread can be corrected and read again.
- Everything loads on first use from the app: the worker (111 kB), the SIMD core (3.9 MB,
  1.46 MB gzipped), and the English data (2.95 MB, already gzipped), about 4.4 MB to
  download if GitHub Pages compresses scripts (unverified). They stay out of the precache
  and a `CacheFirst` rule (`label-reader`) keeps them after first use. First-load
  JavaScript is 187.2 kB.
- tesseract.js 7.0.0 starts the engine with a passed-in language's data as its name, so
  language data can't be handed over directly. A plugin in `vite.config.ts` (approved by the
  user) copies it to `tessdata/eng-1.0.0/eng.traineddata.gz` in the build and serves it in
  `npm run dev`; the path carries the package version so the cache refreshes on a change.
- A browser without WebAssembly SIMD can't start the core; the panel then says the photo
  couldn't be read and offers pasting.
- `tesseract.js-core` 7.0.0 is pinned as a direct dependency, because the app loads its
  core file by path and it must match the worker. Closing the panel aborts a read in
  progress and stops the worker; the text box and photo button wait while a photo is read.
- The browser test draws a label on a canvas and runs real recognition on it in both
  projects, and checks no request leaves the machine.
- PR 3 (0.28.0), parser: the serving weight is read from the first line naming a size ("Serving
  size", "Serv. size", or a misread such as "aid size") and the line after it, in brackets
  even when a slash follows ("(28g/about 1/4 cup)"), in grams spelled out ("(35 grams)"), or
  right after "size". "rotein" counts as protein, and "Sat. Fat" never as total fat. For a
  one-column label, a nutrient named mid-line ("0% DV), Protein 5g") is read from the parts
  between commas, brackets, and bullets, only with a gram unit. The table ends at a
  "Calories per gram" line. A value larger than the serving was already refused; with the
  serving now read, "7g" misread as "70" stays empty. After `/code-review`: serving lines
  are tried before other "size" lines (a "Family size" claim), the next line counts only
  when it starts with a bracket or number (after a border read as "|"), a fat qualifier left
  at a line's end ("Trans", "Saturated") joins the next line, the table ends at a misread
  footer ("per qram") or the 9, 4, 4 line, cut mid-line if needed, and a nutrient's own row
  wins over a mid-line mention.
- PR 3 (0.28.0), reading (decision 0039): `labelReader.ts` reads the photo in page mode 6
  (one block) and then 11 (scattered text) with one worker, progress running across both,
  and returns both texts. `mergeReadings` in `src/domain/label.ts` keeps a value both
  readings agree on or only one gives, leaves one they disagree on empty, and checks the
  nutrients against the merged serving again (a reading that missed the serving let protein
  "39" through). The canvas scales the photo with `imageSmoothingQuality = 'high'`: at the
  default, two modes filled 21 right but 2 wrong. When neither reading finds a value, the
  text box gets the longer text. In Chromium on a Mac a photo takes about 4 seconds.
  After `/code-review`: readings that name different bases give nothing, a reading with no
  basis is ignored beside one per 100 g (it may have read the serving column), kcal is
  capped per 100 g after merging, and the parser and the merge share `gramsMaxFor` and
  `kcalMaxFor`. Still 18 right and 0 wrong on the photos.
- PR 4 (0.29.0), Live Text (decision 0040): the label panel opens on "Copy the label with
  Live Text" (Camera, the Live Text button, Copy All, then Paste) and a **Paste** button that
  reads the clipboard (`navigator.clipboard.readText`, which Safari confirms with its own
  Paste prompt) and fills the form in one tap; the text also goes into the text box. A
  refused read says to press and hold the box and paste; an empty clipboard says to copy
  first. The text box and **Read label** follow, then **Photo of label**, now a secondary
  button whose hint says it misses more values. The browser test grants Chromium clipboard
  access and pastes synthetic text laid out as Live Text copies a US panel. After
  `/code-review`: while a paste waits on Safari's prompt, every other way in is held (as
  during a photo read), each action clears the last one's message, and the fallback
  wording works with a mouse too.
- PR 5 (0.30.0): on the iPhone, pasting still missed on every photo. Live Text's own
  transcript on the Mac (VisionKit `ImageAnalyzer`, what Copy All copies) read 29 of 35
  values through the parser, with 1 wrong: it copies rows before the title, a value on the
  line before "Calories", and values as a column after the names. The parser now joins only
  value lines onto a row (so "2000 calories a day…" isn't), reads rows before the title as a
  fallback with an explicit gram amount, and gives a "Calories" line with no number the bare
  number on the line before it, or else the table's only lone number. Live Text's transcript
  then reads 35 of 35; the photo path reads 19 right and 0 wrong in the browser. After
  `/code-review`: rows before the title come from the lines as copied (never joined), only
  once a serving size is read, only as a name followed by values with a gram amount, and
  never with "less than" and the like (a daily-value footnote); value lines may use whole-word
  units ("22 grams") and a "% DV" tag; the line before an empty "Calories" counts only as a
  bare number or "Amount per serving" with one (not "Servings Per Container 12"); and the
  lone number must sit between "Calories" and "% Daily Value". Both layouts joined the
  property test. A joined row still takes every value line after it, as two-column tables
  need (pre-existing).
- PR 6 (0.31.0, decision 0041): the user's iPhone check passed with **Paste**, while
  **Photo of label** still missed fields, so photo reading is removed: the button,
  `labelReader.ts`, `mergeReadings`, the three `tesseract.js` packages, the `vite.config.ts`
  plugin that copied the language data, and the `label-reader` cache rule. `usePwaUpdate`
  deletes that cache at start on devices that hold it (a browser test checks). The first step
  also names Photos, for a label already photographed.

## Phase 14 — Logging by weight, and built-in groceries everywhere

**Status:** Done (2026-11-22): deployed in 0.12.0, and the user's iPhone check of logging by weight passed

**Goal:** log what you actually ate by weight, and find everyday groceries and spices
wherever you pick a food.

**Scope:**
- **Log by weight.** A food whose serving has a weight (a "100 g" serving, or a unit such as
  "tsp (3 g)") can be logged and edited in grams or ml: 70 g of a 100 g serving is 0.7
  servings. The entry dialog gets **Amount (g)** linked to **Servings** and a live preview
  of kcal, protein, carbs, and fat before saving. Foods measured by weight (a serving in
  g or ml) open an amount step when picked, prefilled with one serving; count foods (1 roti,
  1 egg) still log in one tap. Log entries copy the food's serving size and unit when
  logged, so a later edit of the food never changes what an old entry's grams mean.
- **Built-in foods wherever you pick a food.** The recipe ingredient picker searches the
  built-in list as the meal picker does (picking copies the item into your foods), and the
  **Foods** screen gets **Add from built-in foods**. Search matches the start of words, so
  "hing" no longer finds "jhinga" (prawns).
- **Missing groceries.** Garam masala and chaat masala are added as estimates from their
  usual spices' USDA values, labelled as estimates. For hing, ajwain, kalonji, curry
  leaves, amchur, and black salt, Claude finds an openly licensed source and reports it to
  the user before adding any.

**Acceptance criteria:**
- [x] Logging 70 g of a 100 g food stores 0.7 servings and 70% of each value.
- [x] The entry dialog converts between grams and servings both ways, previews the four
  values before saving, and shows no grams for foods without a weight.
- [x] A weighed food asks for its amount when picked; a count food still logs in one tap.
- [x] Onion, tomato, and the spices can be added to a recipe without saving them first.
- [x] Garam masala (from CoFID, approved instead of an estimate) and chaat masala (marked
  as an estimate) are in the list; any single spice added has a recorded source the user
  approved.

**Plan** (approved by the user 2026-11-22, with the amount step for weighed foods only):
- PR 1 (0.10.0, one migration): `src/domain/portion.ts` (weight per serving, grams to
  servings), test first; nullable `serving_size` and `serving_unit` on `log_entries`
  (schema version 3, in `addedColumns`); the entry dialog's amount and preview; the
  picker's amount step for weighed foods. Decision 0031: the extra tap for weighed foods,
  against phase 3's two-tap criterion.
- PR 2 (0.11.0): built-in foods in the recipe ingredient picker and on the **Foods**
  screen; word-start search.
- PR 3 (0.12.0): garam masala and chaat masala estimates; single spices after the user
  approves their source.

**Implementation notes:**
- PR 1 (0.10.0, migration `20261122050000_log_entries_serving`): `src/domain/portion.ts`
  gives a serving's weight from a g, ml, kg, or l unit or a bracketed weight ("tsp (3 g)"),
  and converts amounts to servings (two decimals) and back (one decimal). Log entries copy
  the food's `serving_size` and `serving_unit` (nullable, set together, schema version 3,
  in `addedColumns`); recipes and older entries have none. `LoggedEntry` exposes `portion`
  and `perServing`. Dexie version 9 sets them null on stored entries and clears the
  `log_entries` pull cursor, since older versions dropped the columns from pulled rows.
- `AmountFields` keeps **Amount (g)** and **Servings** in step and previews the four values;
  the entry dialog and the picker's amount step use it. Recent picks of a weighed food
  open the step with the servings last logged. `logCatalogFood` takes servings.
- The phase 3 browser tests now use a "bowl (40 g)" unit, a piece with a weight, so they
  still log in one tap.
- PR 2 (0.11.0): `copyCatalogFood` (`src/data/foods.ts`) returns the copy made before,
  restores an archived one, or creates one; logging a built-in item uses it too. The
  recipe ingredient picker (`FoodPicker`) and the **Foods** screen (`CatalogList`'s new
  `extra` and `onSearch`) show `BuiltInMatches` under the search, loading the list on the
  first search. A pick in the recipe picker adds the copy as an ingredient; on the **Foods**
  screen it opens the copy in the editor. Both show the search even with no foods of your
  own. `searchCatalog` matches word starts (after any character that isn't a letter or
  digit): "chili powder" finds "Red chili powder", "hing" no longer finds "jhinga".
- The recipe picker remembers each copy until the foods query has it, so a new ingredient is
  named and counted at once. Like the meal picker, it restores an archived copy when its
  built-in item is picked; the **Foods** screen counts archived copies as added, so "Show
  archived" never lists an item twice. "No match" shows only when neither your foods nor
  the loaded built-in list match.
- PR 3 (0.12.0, decision 0032): garam masala comes from CoFID 2021 (food 13-829), which has
  literature values, rather than an estimate, with the user's approval of CoFID (Open
  Government Licence v3.0) on 2026-11-22. Curry leaves also come from CoFID (13-821); black
  salt takes USDA table salt's values; amchur, ajwain, kalonji, and chaat masala are named
  "(estimate)", from USDA values as `scripts/catalog/other.json` records. Hing is left out,
  as CoFID lacks its energy and carbs. `build-catalog.mjs --keep-usda` rebuilds without the
  USDA downloads. The picker's source line credits CoFID with the licence's statement.

## Phase 15 — A plate, and smarter suggestions

**Status:** Done (2026-11-22): deployed in 0.15.0, and the user's iPhone check passed

**Goal:** log a whole meal in one go, with the foods you usually eat for it on top.

From the first MacroFactor pass (2026-11-22, phase 12's implementation notes). Kcal and
protein stay the only targets (decision 0025); carbs and fat show as totals throughout
phases 15 to 20.

**Scope:**
- **A plate.** Each row in the log picker gets an add button that puts the food or recipe on
  a plate without leaving the list; a tap on the row still logs it at once, as now. The plate
  shows each item with its amount (editable in servings, or in grams for a weighed food), the
  plate's total kcal and protein, and **Log all**, which writes every entry and its outbox
  entry in one Dexie transaction. Items can be removed. The plate lives only while the
  picker is open; closing it with items asks first.
- **Usual for this meal.** The picker, opened from a meal, lists the foods you most often log
  in that meal over the last 60 days, above **Recent**. Calorithm logs by meal rather than by
  the hour, so it ranks by meal, not by time of day. A pure function in `src/domain/`.
- **Grouped search.** Results come in three groups, in this order: foods and recipes you've
  logged before, your other foods and recipes, then built-in foods. Each group keeps the
  current ranking (most used, then name).

**Acceptance criteria:**
- [x] Three foods put on the plate, one changed to 150 g, log as three entries in that meal
  with the right values, in one transaction (a failed write logs none). (`logPlate` in
  `src/data/log.test.ts`, the picker tests, and `e2e/log.spec.ts`)
- [x] Closing the picker with a non-empty plate asks before discarding it.
  (`src/ui/log/log.test.tsx`, and `e2e/log.spec.ts` with axe)
- [x] The meal list ranks by count in that meal, ties by name; property tests cover it.
  (`src/domain/nutrition.test.ts`, `usualForMeal`)
- [x] Search groups appear in order, and a food never shows in two groups.
  (`src/ui/log/log.test.tsx`; the groups split one list by use score, and built-in items
  you've copied show only as yours)
- [x] Browser tests with axe cover the plate at 360 pixels in both themes.
  (`e2e/log.spec.ts`, phone and desktop projects)

**Plan** (2026-11-22, the user's "start phase 15"): two PRs.

1. **Meal suggestions and grouped search** (0.14.0): `usualForMeal` in
   `src/domain/nutrition.ts`, `QuickPicks.byMeal`, the **Usually for …** list above
   **Recent**, and search results grouped as **Logged before** (a use score in the last 180
   days) and **Your other foods and recipes**, with built-in foods after.
2. **The plate** (0.15.0): an add button on each row, the plate with editable amounts and
   totals, **Log all** in one transaction with `entryFits` checked, and a confirmation before
   closing with items on it.

**Implementation notes:**
- PR 1: the **Usually for …** list reads `QuickPicks.byMeal` (the last 60 days of each
  meal, up to 10); search splits your foods by use score into **Logged before** and **Your
  other foods and recipes**; with no search, **All foods and recipes** stays one list.
- PR 2: `logPlate` (`src/data/log.ts`) reads and checks every item with `entryFits` before
  writing any, copies built-in items only then, and logs each a millisecond apart so the meal
  keeps the plate's order. Each picker row has an add button named "Add … to the plate".
- Changed from the plan: while the plate has items, tapping a row adds it to the plate rather
  than logging it alone, since logging closes the picker and would drop the plate. After a
  scan or a label logs a new food, the picker returns to the list when a plate is waiting.
- The plate changes amounts in grams for any serving with a weight (a "bowl (40 g)" too), as
  the entry dialog does; it lists grams only for foods measured by weight.
- Picker tests match row buttons by the start of their name (`/^Oats/`), since each row's add
  button also contains the food's name.
- After `/code-review`: a built-in item you already copied is logged with your copy's values;
  a failed **Log all** names the item that stopped it; the plate can't change while it's
  being logged; Close asks from any view; a meal's list breaks ties by the current name.

## Phase 16 — Quick add, and recipes logged as ingredients

**Status:** Done (2026-11-23): deployed in 0.18.0, and the user's iPhone check passed

**Goal:** log a one-off meal by its numbers, and adjust a recipe's ingredients for one
meal without editing the recipe.

**Scope:**
- **Quick add.** A picker panel with a name, kcal, protein, and optional carbs and fat logs
  an entry with no food or recipe behind it. It never shows in search or suggestions; it can
  be edited and copied like any entry.
- **Schema change in two releases** (`docs/architecture.md`, "Schema versions"): a migration
  replaces `log_entries_one_source` so an entry may have neither source (still never both),
  with pgTAP tests. Clients before this release drop such rows from the day view
  (`toEntry`), so their totals would be short: the second release raises `min_app_version`
  once every device runs the first.
- **Log as ingredients.** A recipe in the picker offers **Log as ingredients**: its
  ingredients go on the plate (phase 15), scaled to the servings chosen, to edit before
  logging.

**Acceptance criteria:**
- [x] A quick add of 450 kcal and 30 g protein counts in the day and meal totals, syncs, and
  survives export and import. (`logQuickAdd` and the quick add browser test; export and
  import in `src/data/backup/format.test.ts`)
- [x] The database refuses an entry with both a food and a recipe, and accepts one with
  neither (pgTAP). (`supabase/tests/log_entries_without_source.test.sql`)
- [x] A quick add never appears in search, **Recent**, or the meal list.
  (`src/domain/nutrition.test.ts`, `src/data/log.test.ts`, and `e2e/log.spec.ts`)
- [x] Half a recipe of 4 servings logged as ingredients puts each ingredient on the plate at
  one eighth of its recipe amount. (`ingredientServings` in `src/domain/nutrition.test.ts`,
  and the plate tests in `src/ui/log/log.test.tsx`)

**Plan** (2026-11-22, the user's "start phase 16"): three PRs.

1. **Recipes as ingredients** (0.16.0, no migration): `ingredientServings` in
   `src/domain/nutrition.ts`, `RecipeView.ingredients`, and **Use the ingredients instead**
   on a recipe's amount form on the plate.
2. **Entries without a food or recipe** (0.17.0): a migration replacing
   `log_entries_one_source` with "never both", pgTAP tests, and entries without a source read,
   shown, edited, copied, exported, and imported. The user applies the migration first.
3. **Quick add** (0.18.0): the picker panel, and a migration raising `min_app_version` to
   0.17.0, which the user applies once 0.17.0 is live, since older versions hide such entries.

**Implementation notes:**
- PR 1: a recipe goes on the plate like any row; **Change** on it offers **Use the
  ingredients instead**, which swaps it for its foods scaled to the servings typed. This
  replaces the plan's separate **Log as ingredients** action in the picker: the plate is
  where amounts change, so the swap lives there. An ingredient never drops below 0.01
  servings.
- PR 2: migration `20261122070000_log_entries_without_source.sql` replaces
  `log_entries_one_source` with `log_entries_at_most_one_source`; `Entry.source` is nullable,
  and such entries count in totals, show, change servings, copy, export, and import, but are
  never suggested. `log_entries.test.sql`'s "neither is rejected" case now expects it to be
  accepted, since the rule changed on purpose.
- PR 3: **Quick add** in the picker (`QuickAddPanel`, `parseQuickAdd`, `logQuickAdd`) logs
  one serving with its own name and values, in a food serving's ranges; carbs and fat may be
  left empty. Migration `20261122080000_min_app_version_0_17_0.sql` raises the minimum.

## Phase 17 — Moving around and editing the log

**Status:** Done (2026-11-29): deployed in 0.20.0 to 0.23.0 (#68 to #71), and the user's
iPhone check passed

**Goal:** get to any day fast, see what's left, and fix several entries at once.

**Scope:**
- **Week strip.** The log screen shows the current week, Monday to Sunday, with each day's kcal
  against its target as a small ring; a tap opens that day. Swiping left or right moves a
  day. The date title still opens any day.
- **Eaten and left.** A toggle on the target bars switches kcal and protein between eaten and
  left (target minus eaten, shown as "over" past the target). The choice is remembered on the
  device.
- **Select entries.** A **Select** action on the log turns entries into checkboxes, with a
  toolbar: **Copy to…** (a day and meal), **Move to…** (a day and meal), **Remove**, and
  **Make a recipe** (food entries only, each at its logged servings; recipe and quick-add
  entries can't be ingredients, and the button says why).
- **Copy a day.** Copies every meal of a day to another day, like copying a meal.

**Acceptance criteria:**
- [x] The strip marks today, and its rings match the day totals. (`src/ui/log/log.test.tsx`
  and `e2e/log.spec.ts`)
- [x] Moving three entries to tomorrow's dinner keeps their values and order, in one
  transaction. (`src/data/log.test.ts` and `e2e/log.spec.ts`)
- [x] **Make a recipe** from two food entries creates a recipe of those foods and servings.
  (`src/data/log.test.ts` and `e2e/log.spec.ts`)
- [x] Copying a day copies each meal into the same meal on the other day.
  (`src/data/log.test.ts` and `e2e/log.spec.ts`)
- [x] Swiping never fires while a dialog is open, and every action works without swiping.
  (`src/ui/log/log.test.tsx`; the browser tests reach every action without swiping)

**Plan** (approved 2026-11-29 with "start phase 17"): four PRs, stacked. Rules: decision 0036.

1. **Week strip and moving between days** (0.20.0): `weekStart` in `src/domain/dates.ts`
   and `src/domain/week.ts` (the check-in in effect on a day, and a ring's share) with
   property tests; `weekSummary` in `src/data/` (each day's kcal and its own kcal target);
   the strip with rings and today marked, a swipe on the day that moves a day and never fires
   while a dialog is open, and the date title opening a date field. Browser tests with axe.
2. **Eaten and left** (0.21.0): a toggle on the target bars, remembered in the device's
   storage, with "over" past the target.
3. **Select entries** (0.22.0): **Select** turns entries into checkboxes, with **Copy to…**,
   **Move to…** (one transaction, values and order kept), and **Remove**.
4. **Make a recipe and copy a day** (0.23.0): a recipe from selected food entries at their
   servings, with the reason recipe and quick-add entries can't join; and copying every meal
   of a day into the same meals of another day.

**Implementation notes:**
- PR 1: `weekSummary` in `src/data/checkins.ts` gives each day of the week its kcal and its
  kcal target from `checkinInEffect`, split by the profile's higher-calorie days now
  (decision 0036); a day before the first check-in has no target and an empty ring. The
  strip (`src/ui/log/WeekStrip.tsx`) is seven links, each named by its visible weekday and
  day, then the kcal against the target and "today" as screen-reader text, since axe
  requires a name to contain the visible text. The ring fills to the share eaten and turns
  the danger color past the target. `useSwipe` counts only touch swipes of at least 60
  pixels and twice as wide as tall, on a `touch-pan-y` area so the page still scrolls, and
  is off while any dialog or the day field is open, and for a swipe that starts on a form
  field or within 24 pixels of a screen edge (the browser's own back gesture there is
  unverified on a device). The area keeps pinch-zoom (`touch-pinch-zoom`). The previous and
  next day links and the strip do the same without swiping. The title is a button that opens
  a date field with **Show**. Days before 2000-01-01 show in the strip but aren't links. Unit
  tests cover the swipe; the browser tests can't swipe.
- PR 2: **Eaten** and **Left** on today's target bars, as two radio buttons. Left shows
  "N left of target", or "N over target" past it (`leftOf` in `src/domain/targets.ts`,
  whole kcal and protein's one decimal). The choice is a device setting in `localStorage`
  (`targetViewIn` in `src/data/storage.ts`), read as eaten when missing or blocked; another
  open tab picks it up on its next day. The selected option is filled and bold, not only a
  colored border. Today's bars now take the check-in in effect today (`weekPlan` with a
  day), the same as its ring, rather than the newest check-in of any date.
- PR 3: **Select** shows on a day with entries and turns them into checkboxes, hiding **Add**
  and **Copy from…**. The toolbar has **Copy to…**, **Move to…**, and **Remove**, which asks
  once more. `copyEntriesTo`, `moveEntriesTo`, and `removeEntries` in `src/data/log.ts` each
  run in one Dexie transaction and do nothing when any selected entry is gone, such as
  removed on another device, and the screen says so. Copies and moves land after what's in
  the meal, in the order the log showed them (day, meal, then as logged), with new
  `logged_at` times a millisecond apart. A move keeps the row's id and values; a copy gets
  new ids, and like copying a meal leaves out a row past the database's limits.
  The dialog starts at the day shown and the first selected entry's meal, and refuses a move
  into the meal every entry is in already. The count and the actions use only the selected
  entries still on the day, so one a sync removed or moved away is left out, and swiping is
  off while selecting. A copy that leaves out a row past the limits says nothing: every entry
  is checked against them when logged, so only a row stored before those checks could be.
- PR 4: **Make a recipe** in the selection toolbar is off, with the reason as its
  description, while any selected entry is a recipe or a quick add. `recipeFromEntries`
  makes the recipe from the food entries at their logged servings, the same food added up
  (refused past 1,000 servings), in one transaction with the entries left as they are, and
  the screen then opens the new recipe in the editor. The dialog asks only for the name and
  servings (`parseRecipeName`, the recipe editor's checks). **Copy a day from…** copies every
  meal of the chosen day into the same meals of the day shown (`copyDayTo`, `copyMealTo` for
  each meal in one transaction), with the same rules as copying a meal: not from a later
  day, nor from the day itself. Both copy previews count the rows the copy writes
  (`copyableCount`), so a row stored past the limits isn't promised. A recipe holds foods,
  not values, so it totals each food as it is now, and the dialog says so; a selected entry
  whose food was deleted refuses the recipe with its own message (`food_gone`).

## Phase 18 — Goal weight and maintenance mode

**Status:** Done (2026-11-29): deployed in 0.19.0 (#64 to #66), the user's iPhone check
passed, and `min_app_version` is 0.19.0

**Goal:** aim at a weight, see when you'll reach it, then hold it there.

**Scope:**
- **Goal weight.** Losing or gaining takes a goal weight. The profile form shows, as you
  change the rate, the daily kcal it gives (from the latest maintenance estimate) and the
  projected date the trend reaches the goal weight. The check-in shows the projected date
  too.
- **Maintenance mode.** "Keep my weight" holds the trend inside a band around a target
  weight (by default the trend weight when chosen). Inside the band the rate is 0. When the
  trend leaves the band, the check-in sets a slow rate back toward it and says so; once back
  inside, the rate returns to 0. The band is plus or minus 1.5% of the target weight (the
  user's choice, 2026-11-22); the minimum width and the slow rate are settled at the phase's
  start in a decision record (proposal: at least 1 kg, and 0.25% of trend weight a week).
- **Reaching the goal.** When the trend reaches the goal weight, the check-in switches to
  maintenance mode at that weight and says so; you can change it in the profile.
- **Schema change:** `target_weight_kg` on `profile` (nullable, 20 to 400) and the check-in's
  mode on `checkins`, with pgTAP tests, shipped in two releases as the architecture requires.
- All calculations in `src/domain/` with property tests, including every safety limit that
  already applies (the 1% rate cap and the calorie floor).

**Acceptance criteria:**
- [x] A synthetic history drifting 2 kg above the band gets a loss rate back toward it, then
  0 once inside, and the check-in explains each step. (`src/domain/checkin.test.ts` and
  `src/ui/checkin/checkin.test.tsx`)
- [x] Inside the band, the targets equal maintenance (and the floor still applies).
  (`src/domain/checkin.test.ts`)
- [x] The projected date moves when the rate changes, and is absent while maintaining.
  (`src/domain/goal.test.ts` and `src/ui/profile/profile.test.tsx`)
- [x] Reaching the goal weight switches to maintenance mode at that weight.
  (`src/domain/checkin.test.ts` and `src/data/checkins.test.ts`)
- [x] A device on the release before keeps syncing the profile without losing the goal
  weight. (`target_weight_kg` is in `addedColumns`, `src/data/tables.test.ts`, and
  `src/data/profile.test.ts`)

**Plan** (approved 2026-11-29): three PRs, stacked, then a minimum version release. Rules: decision 0035.

1. **Calculation:** decision 0035 and `src/domain/goal.ts` (the band, the mode, the rate back
   to the band, and the projected date) with property tests; `runCheckin` picks the mode and
   the rate it requests before the rate cap and the floor apply, and a skipped week copies
   the mode.
2. **Schema:** `profile.target_weight_kg` (20 to 400), and `checkins.goal_mode` and
   `checkins.target_weight_kg`, all nullable and in `addedColumns`, with pgTAP tests,
   generated types, a Dexie version that reads the profile and check-ins again, export and
   import, and a test that a saved check-in keeps its goal mode. Merged only after the user applies the migration to the hosted project.
3. **Screens:** the profile form (a goal weight for **Lose** and **Gain**, **Keep my weight**
   with a target weight that starts at the trend weight, and the daily kcal and projected
   date as the rate changes), and the check-in (the mode, the band, the projected date, and
   switching the profile when an updated check-in reaches the goal). Version 0.19.0.
4. **Minimum version:** once 0.19.0 is live on every device, a migration raises
   `min_app_version` to 0.19.0, so an older app can't rewrite a check-in without its goal mode.

**Implementation notes:**
- PR 1: `planGoal` in `src/domain/goal.ts` picks the mode and the rate to request from the
  trend weight, the profile's rate, and its target weight; `runCheckin` passes that rate to
  `targets()`, so the cap and floor apply after it, and stores the mode and the target weight
  (both null without a target weight). `projectedGoalDate` multiplies before dividing, so a
  whole number of days stays exact. A goal weight on the wrong side of the trend reads as
  reached, so the profile form refuses one.
- PR 2: migrations `20261129010000_profile_target_weight` and
  `20261129010001_checkins_goal_mode`. The database checks the mode's rate: 0 for
  `maintaining` and `goal_reached`, and otherwise nonzero and toward the target weight;
  `checkinsSpec` mirrors it. The profile spec is version 3, with `target_weight_kg` in
  `addedColumns`; the check-ins spec is version 2, and its columns aren't in `addedColumns`,
  since null there means no goal mode, so push always sends them. Once 0.19.0 is live on
  every device, a release raises `min_app_version` to 0.19.0 (decision 0035). Dexie version 11 sets them to null on stored
  rows and pulls both tables again from the start. `saveProfileSettings` writes a target
  weight but never clears one, and the profile form doesn't edit it until PR 3.
- PR 3: the profile form has a goal weight for **Lose** and **Gain** and a weight to keep for
  **Keep my weight**, saved together with the rate whenever either changes. Keeping a weight
  starts at today's trend weight (`goalBasis` in `src/data/checkins.ts`), also for a profile
  saved before phase 18, and going back to the saved direction restores its saved weight. A
  weight shown as saved or as the trend saves its exact value, since pounds round to a tenth.
  A goal on the wrong side of the trend is refused (`goalAhead`). The preview
  (`goalPreview`) uses the latest estimate, today's trend, and the profile's floor or a valid
  one typed in the form. When the floor raises the target, the projected date and the rate
  shown come from the rate the target gives (`effectiveRate`). The check-in's **Goal**
  section explains each mode; a skipped week shows none, since it carries last week's mode and
  trend. Saving an updated `goal_reached` check-in switches the profile to a rate of 0 at the
  goal in the same transaction, only while the profile still holds that goal. Like every
  profile save, the switch writes the whole local row, so a change made on another device and
  not yet pulled can be overwritten.
- Step 4: migration `20261129020000_min_app_version_0_19_0`, applied by the user once they
  confirmed every device ran 0.19.0 (2026-11-29). An older app now stops syncing and asks
  for the update.

## Phase 19 — Higher-calorie days

**Status:** Done (2026-11-22): deployed in 0.13.0, and the user's iPhone check passed

**Goal:** eat more on the days you choose, with the same weekly total.

**Scope:**
- The profile picks which weekdays get more kcal and how many more (a whole number). The other
  days get less, so the week's total stays seven times the daily target. Protein stays the
  same every day.
- The log screen, the week strip (phase 17), and the check-in show each day's own kcal
  target; the check-in shows the week's targets day by day.
- The calorie floor applies to every day: when a lower day would go below it, the app shows
  how much extra it can give the higher days, and limits the setting to that.
- **Schema change:** the chosen days and the extra amount on `profile`, with pgTAP tests. Both
  are nullable (not set) and listed in `addedColumns`, so older apps never clear them and one
  release is enough. The split is computed in `src/domain/`, so the database stores the
  choice, not each day's target (decision 0033).

**Acceptance criteria:**
- [x] For any choice of days and amount, the seven day targets add up to seven times the
  weekly daily target, within rounding to whole kcal (property test). (`src/domain/calorieDays.test.ts`)
- [x] No day goes below the calorie floor (property test). (`src/domain/calorieDays.test.ts`)
- [x] With no days chosen, every day's target equals today's single target.
  (`src/domain/calorieDays.test.ts`, and `src/ui/checkin/checkin.test.tsx` shows no week)

**Plan** (approved 2026-11-22): three PRs.

1. **Calculation:** decision 0033, `weekdayOf` in `src/domain/dates.ts`, and
   `src/domain/calorieDays.ts` with property tests.
2. **Schema:** `higher_kcal_days` (0 to 126: any weekdays but all seven) and
   `higher_kcal_extra` (0 to 5000 kcal), nullable and set together, on `profile`, pgTAP tests, generated types, profile schema version 2 with
   `addedColumns`, and export and import. Merged only after the user applies the migration to
   the hosted project.
3. **Screens:** the profile form (day checkboxes, the extra, and a week preview), today's own
   target on the log screen, and the week's targets on the check-in. Version 0.13.0.

**Implementation notes:**
- Each day's kcal target is worked out when shown (`dayTargets`, `weekPlan` in
  `src/data/checkins.ts`, and `useTargets(date)`), from the latest check-in's target and the
  higher of its floor and the profile's, the same floor the profile form checks. Check-ins
  and the maintenance estimate are unchanged. When the floor trims the extra, the log's
  target bars and the check-in say so.
- The columns are nullable (not set) rather than defaulting to 0, like carbs and fat
  (decision 0025), so a device that never had them can't clear another's setting; Dexie
  version 10 reads the profile again from the start, since older versions dropped the
  columns from the profile they pulled. No days chosen saves as `0` and `0`.
- The profile form refuses an extra above what the floor allows at the latest target, and
  says the most it can be. A later check-in that lowers the target trims the extra for that
  week, and the check-in says so; the saved setting stays.
- `src/data/limits.integration.test.ts` checks both ranges against the database.

## Phase 20 — Progress views

**Status:** Done (2026-11-29): deployed in 0.24.0 to 0.27.0 (#74 to #77), and the user's
iPhone check passed

**Goal:** see the week, the month, and your logging habits at a glance.

**Scope:**
- **This week.** Each day's kcal and protein against its targets, Monday to Sunday, with the
  week's average.
- **Intake against targets and maintenance.** The last 30 days of kcal as bars, with the
  target and the maintenance estimate as lines, and the average difference from each.
- **Habits.** The last 30 days as two grids: days with a weigh-in, and days marked
  complete, with "n of 7 this week" for each.
- **Weight ranges.** The weight chart gets 1 week, 1 month, 3 months, 6 months, 1 year, and
  all, replacing the 90-day switch, with the average and the change over the range.
- They live on a new **Progress** tab, the fifth (decided 2026-11-22: five tabs fit at 360
  pixels with 44-pixel targets, and the views need a screen of their own). Loaded on demand,
  within the bundle budget.

**Acceptance criteria:**
- [x] Every number on these views comes from a tested function in `src/domain/`.
- [x] Empty, partial, and full histories each show sensibly (no division by zero, no empty
  chart without a message).
- [x] Charts have text alternatives, and axe passes in both themes at 360 pixels.

**Plan (2026-11-29):** four stacked PRs, one view each, every number from
`src/domain/progress.ts` (decision 0037: averages count only logged days). The weight chart with
its ranges stays on the **Weight** tab (the user's choice); **Progress** holds the other three.
1. The **Progress** tab, loaded on demand, and **This week** (0.24.0).
2. Intake against targets and maintenance, over the 30 days before today (0.25.0).
3. Habits: the weigh-in and marked-complete grids (0.26.0).
4. Weight ranges on the Weight tab (0.27.0).

**Implementation notes:**
- PR 1: `progressDays` in `src/data/checkins.ts` gives every day in a range its kcal and
  protein, whether it's logged (an entry, or marked complete), and its kcal and protein
  targets from the check-in in effect (decision 0036); `weekSummary` now reads through it.
  `averageIntake` in `src/domain/progress.ts` averages the logged days up to today, and their
  targets only when every one of them has a target. A day logged ahead counts once it's today;
  until then the summary reads "Nothing logged up to today yet." The screen shows loading
  until the live query's week matches today's, so a Monday rollover never shows last week.
  **This week** (`src/ui/progress/WeekProgress.tsx`) is a table, Monday to Sunday, so the
  table is its own text alternative; each amount has an `aria-hidden` bar, red only for kcal
  past the target. A past day with nothing logged reads "Not logged"; a day ahead shows only
  its targets. **Progress** is the fourth of five tabs, before **Settings**.
- PR 2: `progressDays` also gives each day the maintenance estimate of the check-in in
  effect. `intakeSummary` in `src/domain/progress.ts` averages the logged days before today
  and each day's difference from its own target and maintenance, over the days that had one
  (a paired difference, so days without the line are left out rather than hiding it, and
  the screen adds "from N of M logged days" when they're fewer);
  `intakeScaleTop` rounds the highest value shown up to the next 500 kcal, at least 500.
  **Last 30 days** (`src/ui/progress/IntakeView.tsx`) shows the summary, then the 30 days
  before today as bars, with the target as a solid stepped line and maintenance as a dashed
  one (`src/ui/progress/intakeChart.ts`, unit tested), broken where a day has none. An
  unlogged day is a gap, not a bar of 0. The chart is `aria-hidden`; a screen-reader summary
  names the range and points to **Show each day**, a table of every day's eaten, target, and
  maintenance. With nothing logged, the section shows only a message, no chart. Before the
  first check-in it says the comparison shows after one; with a check-in but no logged day
  under one (for example, a first check-in today), that the comparison starts from it. The
  browser tests give each test a fixed past week, apart per project, and clear its 35 days on
  the local server first (`clearDaysOf` in `e2e/database.ts`).
- PR 3: `progressDays` also gives each day `complete` and `weighedIn` (a weigh-in not
  removed). `calendarWeeks` in `src/domain/progress.ts` lays a range out Monday to Sunday with
  empty cells outside it, and `habitCounts` counts each habit from Monday of today's week to
  today ("n of 7 this week") and over the whole range, never past today. **Habits**
  (`src/ui/progress/HabitsView.tsx`) shows the 30 days up to and including today (decision
  0037) as two tables of weeks: weigh-ins, and days marked complete. A done day is a filled
  square and the rest are outlined, so the grid doesn't rest on color; each cell's
  screen-reader text names the day, whether it was done, and today. `clearDaysOf` also
  clears weigh-ins now. Every `progressDays` call reads the weigh-ins, though only the
  habits use them, so a weigh-in reruns all three of the screen's queries; kept for one
  shape of day, since each read is a small indexed range.
- PR 4: `src/domain/weightRange.ts` has the ranges (1 week, 1 month, 3 months, 6 months,
  1 year, and all, as 7 to 365 days back from today and the first weigh-in for all),
  `rangeStart`, and `rangeStats`: the mean of the weigh-ins in the range, and the trend on the
  last day minus the trend going into the range (the day before it), or minus the trend at the
  first weigh-in in it when the history starts inside, then null with fewer than 2; both
  unrounded, so the screen rounds once. A weigh-in saved for a day before the range widens it
  to the shortest range that shows it. On the
  **Weight** tab, six radio buttons (shown as 1W to All, read out as "1 week" to "All
  weigh-ins") replace **Show all weigh-ins**; the chart and table follow the range, which
  opens at 3 months each visit (not stored). The trend at the top still needs a weigh-in in
  the last 90 days (`RECENT_DAYS`). A range with no weigh-in says so and shows no chart.
  All four PRs done; the user's iPhone check passed (2026-11-29).

## Phase 21 — Scanned drinks in ml

**Status:** Done (2026-12-02): deployed in 0.32.0 (#84), and the user's iPhone check passed

**Goal:** a drink found by barcode can be saved in ml with one tap.

**Scope:**
- The barcode lookup (`src/data/openFoodFacts/lookup.ts`) sets `ml` when Open Food Facts'
  `product_quantity_unit` is `ml`, and `g` otherwise. A can of milk scanned on 2026-12-02
  came out in g.
- The data, not the app, is the cause. Of 100 products in Open Food Facts' "milks" category
  (sampled 2026-12-02, mostly French and Moroccan), 66 had `ml`, 23 had `g` (for example
  "1000 g" for UHT milk), and 11 had no unit, mostly with no quantity text either. Reading
  the quantity text would fix almost none.
- Guessing from categories was tried on the same sample and refused: milk powders are tagged
  "beverages", a semi-skimmed milk "dehydrated beverages", yogurt and fresh cheese "milks",
  and about 10 had no tag beyond "milks". A wrong guess changes kcal without the user
  noticing.
- So the scanned food's form gets a **g or ml** choice beside the serving, set from Open Food
  Facts. Choosing changes only the unit; the values stay per 100 as Open Food Facts gives
  them (decision 0029). No conversion between weight and volume.
- A saved food is reused on the next scan of its barcode (decision 0029), so each product is
  corrected at most once.
- No schema change: `serving_unit` already accepts `ml`.

**Acceptance criteria:**
- [x] A food found on Open Food Facts shows the choice, set to the unit it gave; choosing ml
  saves the food with `ml` and the same values (component and browser tests).
- [x] Typing another unit, such as `cup`, leaves neither option chosen; choosing one again
  replaces it.
- [x] A form not filled from Open Food Facts (the food editor, an unknown barcode, a pasted
  label) shows no choice.
- [x] The choice has a name, 44-pixel targets, and passes axe in both themes at 360 pixels.

**Plan** (approved 2026-12-02, after the code was first written; see the note below): one
PR, decision 0042.
1. `src/strings.ts`: **Measured by**, its hint, **Weight (g)**, and **Volume (ml)**.
2. `src/ui/food/FoodForm.tsx`: an optional `unitChoice` that shows the two options and writes
   `g` or `ml` into **Serving unit**; `src/ui/log/BarcodePanel.tsx` sets it only for a food
   found on Open Food Facts.
3. Tests: component tests in `src/ui/log/barcode.test.tsx`, `src/ui/food/food.test.tsx`, and
   `src/ui/log/label.test.tsx`; a browser test in `e2e/barcode.spec.ts`, with the existing
   axe test covering both themes at 360 pixels.
4. Risks: none to stored data, as no schema, sync, or calculation changes. Version 0.32.0.

**Implementation notes:**
- `FoodForm` takes `unitChoice`, which `BarcodePanel` sets only for a food found on Open
  Food Facts: a **Measured by** group with **Weight (g)** and **Volume (ml)**, under a hint
  that only the unit changes. Choosing writes `g` or `ml` into **Serving unit**; a typed unit
  other than those leaves neither chosen. Tests: `src/ui/log/barcode.test.tsx` and
  `e2e/barcode.spec.ts` (saves in ml, entry shows **Amount (ml)**, 44-pixel targets; the
  existing axe test covers both themes at 360 pixels). Version 0.32.0.
- From `/code-review`: the lookup now reads `ml`, `cl`, `dl`, and `l` in any letter case as
  ml (it took only an exact `ml`), and the choice shows as chosen for any spelling
  `src/domain/portion.ts` reads as a weight or volume, such as `grams` or `litre`.
- Built before its plan was written down; the plan, decision 0042, and the in-app check
  followed at the user's request the same day.

## Phase 22 — Choosing the unit for an amount

**Status:** Done (2026-12-02): deployed in 0.33.0 and 0.34.0 (#85 and #86), and the user's
iPhone check passed

**Goal:** enter an amount in g or oz for a food measured by weight, and in ml or fl oz for
one measured by volume.

**Scope:**
- The amount step and the entry dialog get a unit choice in the food's own dimension: `g`
  or `oz` for weight, `ml` or `fl oz` for volume. It starts on the **Units** setting
  (metric or imperial).
- Conversions live in `src/domain/portion.ts`: 1 oz = 28.349523125 g, 1 US fl oz =
  29.5735295625 ml (decision 0043: the US fluid ounce).
- Never convert between weight and volume: that needs each food's density, which no source
  the app uses gives (milk is about 1.03 g per ml, oil about 0.92).
- Entries still store servings, so no schema change and no migration. The serving unit on a
  food may also be `oz` or `fl oz`.

**Acceptance criteria:**
- [x] For any amount, converting to the other unit and back returns it within the stored
  rounding (property test in `src/domain/portion.test.ts`).
- [x] A food measured by weight never offers ml or fl oz, and one measured by volume never
  offers g or oz.
- [x] Logging 8 fl oz of a 100 ml food stores the same servings as logging 236.6 ml.
- [x] A count food (1 roti) shows no unit choice.
- [x] The unit choice has a label, 44-pixel targets, and passes axe in both themes at 360
  pixels.

**Plan** (approved 2026-12-02): two PRs, one after the other.
1. **Conversions** (0.33.0): `oz` and `fl oz` (and `ounce`, `ounces`, `fl. oz`, `floz`) in
   `src/domain/portion.ts`'s units, so a food served in them opens the amount step;
   `amountUnitsFor`, `amountInUnit`, and `servingsForAmountIn`, refusing a unit from the
   other dimension; property tests first; decision 0043.
2. **The choice on screen** (0.34.0): `src/ui/log/AmountFields.tsx` gets a two-option choice
   beside **Amount**, starting on the **Units** setting, passed in by `LogPicker` and
   `EntryDialog`; component and browser tests; checked in the running app in both themes.
- Risks: no schema change, since entries store servings. Ounces show one decimal, steps of
  about 2.8 g.

**Implementation notes:**
- PR 1: a food served in `oz` or `fl oz` opens the amount step, in g or ml until PR 2
  adds the choice. Weights round to two decimals, so `1 oz` is 28.35 g.
- PR 1, from `/code-review`: ounce spellings are read with periods dropped and spaces
  collapsed (`fl.oz`, `oz.`, `fluid ounces`), and in brackets (`cup (8 fl oz)`). On the
  scanned food's form, **Measured by** keeps the serving's size in g or ml when switching
  from another unit (`1 oz` becomes `28.35 ml`, not `1 ml`); `FoodForm` takes `locale` for
  that. Until PR 2, 0.33.0 shows an ounce food's amount in g or ml.
- PR 2: `AmountFields` shows a **Unit** choice from `amountUnitsFor` above **Amount**, in
  the amount step, the plate, and the entry dialog, starting on `useUnits()` (the **Units**
  setting, metric until the profile is read); a count food shows none. Switching keeps the
  servings and shows the amount again in the new unit; the hint under **Servings** follows
  the unit. Tests: `src/ui/log/log.test.tsx` and `e2e/barcode.spec.ts` (fl
  oz in both themes, 44-pixel targets, axe). Checked in the running app in the dark theme
  only; the light theme by axe. Version 0.34.0.
- PR 2, from `/code-review`: ounces show two decimals (`decimalsOf` in
  `src/domain/portion.ts`), so a 1 g serving isn't 0 oz, and the hint uses `portionInUnit`
  (two decimals in any unit). Switching the unit converts a typed amount itself
  (`convertAmount`), not the rounded servings, so 5 oz becomes 141.7 g; with no amount, the
  field clears and an error moves to the servings. The day screen reads the **Units** setting
  once and passes it to the picker, so the profile is read before the picker opens.

## UI and UX phases (23 to 29)

Phases 23 to 29 bring the interface to production quality without adding features: the same
screens, data, and actions, made clearer, faster to use, and consistent. They come from an
audit on 2026-12-03 of every screen at 360 pixels in both themes (synthetic data, local
build 0.34.0), with MacroFactor's "Getting Started" video as a reference for patterns, never
for its visual design or text.

What the audit found, across screens:
- **No shared components.** Each screen styles its own buttons, cards, and lists; the
  primary button's class list is repeated 26 times. Sizes, spacing, and headings drift
  between screens.
- **Flat hierarchy.** Most text is the same size and weight. The numbers that matter (kcal
  left, protein, trend weight, the targets) don't stand out from labels and hints.
- **Text where controls belong.** "Previous day" and "Next day" as word buttons, text-only
  tabs, and **Add** plus **Copy from…** repeated under all four meals.
- **Long, unbroken pages.** Settings is one form about 2,800 pixels tall; the weigh-ins
  table grows by one row a day with no end.
- **Wrong or missing titles.** The foods, recipes, and food editor screens are titled
  "Log", with a "Back to…" text link instead of a header.
- **Dense rows.** Each entry row lists servings, kcal, protein, carbs, and fat, which wraps
  to two or three lines at 360 pixels.

Rules for every phase here:
- No schema change, no new stored data, and no change to a calculation. A phase that finds
  it needs one stops and asks.
- First-load JavaScript is 191.8 kB of the 250 kB budget (raised from 200 kB for these
  phases, decision 0044). Each PR reports its size change; anything new and large loads on
  demand. Raising the budget again needs the user's approval.
- New dependencies need the user's approval, as always (CLAUDE.md).
- Every screen keeps its loading, empty, error, and loaded states, passes axe in both
  themes at 360 pixels, and keeps 44-pixel targets and 16-pixel input text.
- Every changed screen is checked in the running app in both themes, and each phase ends
  with the user's iPhone check.
- Existing browser tests find elements by role and name. A renamed control updates its
  tests in the same PR; a test is never weakened to pass.

## Phase 23 — Design foundation

**Status:** Done (2026-12-03): deployed in 0.35.0 to 0.37.0 (#90 to #93), and the user's
iPhone check passed

**Goal:** one set of tokens and components that every later phase builds with.

**Scope:**
- **Tokens** in `src/index.css`, light and dark: a type scale (display, title, heading,
  body, caption, small) with tabular figures for numbers; radii for controls and cards; a
  raised surface level for cards; `--divider` for separators and `--control` for the
  edges of inputs and buttons at 3 to 1 or more (today's `--border` measures 2.3 to 2.6
  to 1, under WCAG's 3 to 1 for control edges, which axe doesn't check); and colors for
  kcal, protein, carbs, and fat that keep 3 to 1 contrast as graphics and 4.5 to 1 as text
  in both themes.
- **Components** in `src/ui/kit/`, only those today's screens use: `Button` (primary,
  secondary, quiet, danger), `IconButton` (always named), `Card`, `SectionHeader`,
  `ListRow`, `SegmentedControl`, `ProgressBar`, and `Stat` (a number with its label and
  unit). `Toast`, `Menu`, `Sheet`, `EmptyState`, and `Skeleton` are built in phases 24,
  25, 26, and 29, where first used (decided 2026-12-03).
- **Icons:** about 15 SVG icons copied from Lucide into one file with its ISC licence
  notice, with no package added (decision 0045).
- Move every existing button, card, and segmented choice onto the kit, with the same names
  and behavior. Layouts change only where a component replaces hand-written markup.
- **A visual check:** `npm run screenshots` writes every screen and the main dialogs at 360
  pixels in both themes to `screenshots/` (gitignored), from synthetic history for
  `screens.user`, for review before and after each UI PR. It never runs in a build or CI
  (decision 0046).

**Acceptance criteria:**
- [x] No screen sets a color, radius, or font size outside the tokens; a test checks it.
  (`src/ui/theme.node.test.ts`)
- [x] A test checks every text token at 4.5 to 1 and every graphic token at 3 to 1 on both
  surfaces in both themes.
- [x] Every kit component has unit tests for its states, accessible name, and 44-pixel
  target, and axe passes in both themes on every screen that uses it (the browser tests).
- [x] All existing tests pass unchanged, apart from renamed controls.
- [x] First-load JavaScript stays under 250 kB. (192.2 kB at 0.37.0)
- [x] The screenshot script runs against a local development server with synthetic data
  only.

**Plan** (approved 2026-12-03): four PRs, one after the other.
1. **Screenshot gallery** (no version change): `scripts/screenshots.mjs`, its synthetic
   history in `scripts/screenshots-history.sql`, the `screens.user` seed user, the
   `npm run screenshots` script, and decisions 0045 and 0046. Then a "before" set.
2. **Tokens and the contrast test** (0.35.0): the tokens above, a Vitest test that reads
   `src/index.css` and checks the contrast pairs, and a test that fails on a type size
   outside the scale in `src/ui`. Visible change: control edges and the new sizes.
3. **Kit** (0.36.0): the components and icons, each with unit tests; the log screen, the
   picker, and the dialogs move onto them.
4. **The other screens** (0.37.0): weight, check-in, progress, settings, foods, recipes, and
   backup move onto the kit; a test fails on `bg-accent` or a hand-written button class
   outside `src/ui/kit/`. Then an "after" set, and both themes checked in the running app.
- Each PR reports its bundle change; the kit and icons should add about 4 to 7 kB
  (estimate).

**Implementation notes:**
- PR 1: the gallery writes the history through `docker exec` and psql each run, so the six
  weeks always end today, then saves that day's check-in through the app on its own
  development server (port 5199). Whole pages are shot by growing the window to the page's
  height, so the fixed tab bar sits at the end. 25 shots per theme, about a minute.
- PR 2 (0.35.0): tokens in `src/index.css`: `control` (3 to 1 edges for buttons, inputs,
  and toggles), `divider` (row and bar separators, lighter than before), `border` kept for
  container outlines, colors for kcal, protein (violet, so it isn't read as the danger
  red), carbs, and fat; a type scale (`display`, `title`, `heading`, `body`, `caption`,
  `small`) that replaces Tailwind's sizes, which no longer exist; radii `rounded-control`
  and `rounded-card`; and tabular digits on the whole page. The raised surface level is
  left for the kit, which uses it first. Radii are enforced now, not in PR 4, since the
  same pass sorted every control from every card.
- PR 2: `src/ui/theme.node.test.ts` checks the contrast pairs and the class names (no
  palette colors, colors or sizes in brackets, old sizes, or old radii). Vitest turns CSS
  imports into empty strings, so the test reads files with Node: `*.node.test.ts` is
  excluded from `tsconfig.app.json` and checked by `tsconfig.node.json` (approved by the
  user). Biome flags Tailwind's `--text-*: initial` reset as a variable without `var()`;
  one suppression with its reason covers it. Visible changes: darker control edges in
  light, brighter in dark, lighter dividers, and the trend and estimate numbers at 1.75
  rem. The gallery's entries now have distinct times, so two runs give identical images.
- PR 3 (0.36.0): `src/ui/kit/` holds `Button` and `ButtonLink` (variants primary,
  secondary, and quiet; tones default, accent, and danger; `compact` for narrower padding;
  a `className` for layout only), `IconButton`, `Card`, `SectionHeader`, `ListRow`,
  `SegmentedControl`, `ProgressBar`, and `icons.tsx` with both licence notices. A `danger`
  variant (solid red) confirms what can't be undone: removing entries, and deleting the
  account, which was outlined in red before. Only the
  plus icon is in it so far: icons are added when a screen first uses one, not all 15 up
  front. `Stat` moves to PR 4, where the weight and check-in screens first use it. 27 unit
  tests in `src/ui/kit/kit.test.tsx`.
- PR 3: the log screen, the picker and its panels, the log dialogs, `Modal`,
  `SignOutDialog`, `DeleteAccountDialog`, `EditWeighIn`, and `FoodPicker` use the kit. A
  script in the session scratchpad converted the buttons with the standard look; the rest
  were done by hand. Visible changes: the protein bar is violet and the calories bar teal
  (the nutrient tokens); dialogs sit on a new `raised` surface, lighter than the page in
  dark; the picker's **+** is an icon; the "Back to…" links have the quiet button's padding
  with a negative margin, so their text stays aligned. The day title in the log header
  stays a plain button, since the quiet look would drop its bold weight; phase 25 redesigns
  that header. Form fields stay as they are; no field component is in this phase.
- PR 4 (0.37.0): weight, check-in, progress, settings, profile, backup, foods, recipes, the
  shell, `SyncPanel`, `UpdateBanner`, and `ScreenErrorBoundary` use the kit. `Stat` shows
  the trend and the maintenance estimate; `SegmentedControl` labels take markup, so the
  weight ranges show "1W" and announce "1 week"; `Card` can be a `dl`; `ProgressBar` gains
  a `danger` tone and a `thin` size, which the progress week table uses (kcal teal, red past
  its target, protein violet). A second block in `src/ui/theme.node.test.ts` fails on a
  hand-written filled or outlined button, segmented choice, or card outside `src/ui/kit/`.
  The screenshots before and after are identical on every screen but the progress week
  bars, apart from caret and anti-aliasing noise; the profile's save link drops from
  semibold to medium. Still outside the kit, on purpose: form fields, the weigh-ins table's
  date buttons, the log header's day title, habit cells, and chart legends.

## Phase 24 — App shell and navigation

**Status:** Done (2026-12-03): deployed in 0.38.0 to 0.40.0 (#94 to #96), and the user's
iPhone check passed

**Goal:** know where you are and get anywhere in one tap.

**Scope:**
- **Tab bar:** an icon above each label, a clear active state, and the iPhone's safe areas
  respected at the bottom when installed.
- **Screen header:** one header component with the screen title, a back chevron on inner
  screens, and a slot for one action or an overflow menu. Foods, recipes, and the food
  and recipe editors get their own titles ("Foods", "New food") in place of "Log" and the
  "Back to…" links.
- **Feedback:** saves, copies, and removals confirm with a toast (the kit's `Toast`, built
  here) instead of inline text that shifts the page. Errors that need a retry stay inline, next to what failed.
- Each tab keeps its scroll position when you leave and come back.
- The sync badge and update banner use the kit and sit where they don't cover content.

**Acceptance criteria:**
- [x] Every screen has a title that names it, and every inner screen has a back control.
  (`src/ui/Shell.test.tsx`)
- [x] The tab bar's icons have no separate names; the tab's label names it.
- [x] Installed on the iPhone, nothing sits under the home indicator or the status bar.
  (the user's iPhone check, 2026-12-03)
- [x] Toasts are announced to screen readers (`role="status"`) and never hold the only
  way to undo or retry.

**Plan** (approved 2026-12-03): three PRs, one after the other.
1. **Header and tab bar** (0.38.0): a `ScreenHeader` kit component (back chevron on inner
   screens, the title as the page's `h1`, one action slot); the shell names each screen
   (Log, Foods, Recipes, New food, Edit food, New recipe, Edit recipe); **Add food** and
   **Add recipe** move to the header's action; the inner screens' own headings and
   "Back to…" links go, and the chevron keeps their names. Tab bar icons from Lucide
   (utensils, scale, calendar-check, chart-line, settings), hidden from screen readers,
   and a clearer active state. The sync badge moves to its own row under the header.
2. **Toasts** (0.39.0): a kit `Toast` in an always-present `role="status"` region above
   the tab bar, gone after about 4 seconds. Weight, profile, and check-in saves use it
   instead of the inline "Saved."; so do copying, moving, and removing entries, copying a
   meal or a day, and making a recipe. Errors stay inline; no undo or retry in a toast;
   backup results stay inline (decision 0047).
3. **Scroll and finish** (0.40.0): each tab keeps its scroll position for the session and
   inner screens open at the top, retrying for about a second while content loads; the
   update banner on the kit, pushing content down; screenshots before and after, and the
   user's iPhone check of safe areas when installed.
- Tests first: `ScreenHeader`, `Toast` (announced, timed, replaced), the shell's titles
  per route, and scroll restoring. Browser tests keep their names: the back controls keep
  the links' names and toasts keep the "Saved." text.
- Bundle: about 1 to 2 kB more (estimate).

**Implementation notes:**
- PR 1 (0.38.0): `ScreenHeader` in the kit, and `headerFor` in `src/ui/Shell.tsx` names
  each route; **Add food** and **Add recipe** sit in the header, as compact primary links.
  The lists and editors lost their own headings, "Back to…" links, and `backHref` props;
  the not-found editor screen shows only its message, since the header's back leads out
  (two "Back to foods" links otherwise). Tab icons copied from Lucide: utensils, weight
  (Lucide's `scale` is a balance, which reads as justice), calendar-check, chart-line, and
  settings, plus chevron-left; the current tab's icon sits in a `bg-surface` pill, so it's
  marked by more than color. The sync badge is the header's second row. Browser tests: 11
  heading checks move from level 2 to level 1 (Foods, Recipes, Edit food); names of links
  are unchanged. Header rows are at least 44 pixels, so the top-level headers grew a little.
  First-load JavaScript 193.1 kB.
- PR 2 (0.39.0): `ToastProvider` and `useToast` in `src/ui/kit/Toast.tsx`, inside the
  shell's `<main>`, so the browser tests' `getByRole('main').getByRole('status')` still
  find "Saved.". Outside a provider `show` does nothing, so screens tested alone render;
  the weight, profile, and check-in unit tests wrap their renders in the provider. The
  check-in test that cleared a stale "Saved." on a new due date now checks that a failed
  save's message clears instead, since the saved message times out by itself. Log toasts:
  copied, moved, and removed counts (`strings.log.done`), and "Recipe made."; copying a
  meal or a day toasts only when it copied something (0 means the source was emptied,
  which the dialog explains). The browser tests check the copy and move toasts. The
  gallery adds a `weight-saved-toast` shot. Decision 0047. First-load JavaScript 193.4 kB.
- PR 3 (0.40.0): `useScrollMemory` in `src/ui/scrollMemory.ts`, called by the shell. The
  five tabs' own screens (today's log among them) get back the position they were left
  at, for the session; Foods, the editors, and the log on another day open at the top.
  Positions are saved on each scroll event, since by the time a new screen renders the
  browser may have clamped the old position; restoring runs before paint and retries every
  50 ms for up to a second while content loads, stopping when the reader touches, wheels,
  or types. From `/code-review`: positions the browser clamps during a restore aren't saved
  (leaving early kept a too-low spot), and the restore runs on a new key or top-screen flag
  only, not on a new route object. Unit tests fake the page's height; a browser test scrolls the log, visits
  Weight, comes back, and opens Foods (it waits for the sync badge to go, since that row
  changes the page's height). The update banner already used the kit (phase 23) and sits in
  the page's flow above the shell, so it pushes content down; it needed no change. First-load
  JavaScript 193.6 kB.

## Phase 25 — The log screen

**Status:** Done (2026-12-04): deployed in 0.41.0 to 0.43.0 (#98 to #100), and the user's
iPhone check passed

**Goal:** see the day at a glance and add to any meal with one tap.

**Scope:**
- **Day header:** chevron buttons around the date (the date still opens the day picker),
  and the week strip below it.
- **Summary card:** one card in place of the day total line, the separate **Select**
  button, and the target bars. kcal eaten or left as the large number, protein as the
  second, carbs and fat as a quieter line; the eaten and left switch stays.
- **Meal sections:** each meal a card whose header holds the name, its kcal and protein,
  and a **+** button ("Add to Breakfast"). **Copy from…** moves to the meal's overflow menu
  (the kit's `Menu`, built here).
  An empty meal is one line, not a paragraph and two buttons.
- **Entry rows:** name, amount, and kcal on one line, protein under it. The amount shows in
  the food's own unit where it has one ("3 pieces", "80 g") instead of "servings". Carbs
  and fat move to the entry dialog.
- **Day actions:** **Select**, **Copy a day from…**, **Foods**, and **Recipes** go into the
  day's overflow menu. **I logged everything I ate this day** becomes a card at the end of
  the day with its hint.

**Acceptance criteria:**
- [x] At 360 by 780 pixels, today's summary and the first meal with three entries fit
  without scrolling.
- [x] Every action reachable today is still reachable, by a named control, and works
  without swiping.
- [x] The amount in a row matches the entry dialog's amount for every unit kind (count,
  weight, volume, and quick add), checked by unit tests.
- [x] The existing log, selection, copy, and plate browser tests pass with updated names.

**Plan** (approved 2026-12-04): three PRs, one after the other.
1. **Day header, day menu, and completion card** (0.41.0): the date between **Previous
   day** and **Next day** chevron links (names kept; the date still opens the picker); a kit
   `Menu` holding **Select**, **Copy a day from…**, **Foods**, and **Recipes**; **I logged
   everything I ate this day** as a card at the end with its hint. Decision 0048: the menu
   is a disclosure (a named button with `aria-expanded` showing ordinary buttons and links,
   closed by Escape, a tap outside, or a choice, focus back to the button), not an ARIA
   `menu` (which promises arrow-key handling) or the `popover` API (no jsdom support, and
   Safari has no anchor positioning).
2. **Summary card** (0.42.0): one card in place of the day total line, the **Select**
   button, and the target bars: kcal eaten or left as the large number, protein second,
   each with its bar; carbs and fat quieter; the **Eaten** and **Left** switch stays. Days
   without targets show the totals and the check-in link, no bars.
3. **Meal cards and entry rows** (0.43.0): each meal a card whose header holds the name, kcal
   and protein, a **+** (still named "Add to Breakfast"), and a small menu with **Copy
   from…** (still named "Copy from… into Breakfast"); an empty meal is one line. Rows: name,
   amount, and kcal on one line, protein under; carbs and fat only in the entry dialog.
- Amounts (decided by the user, 2026-12-03): weight and volume foods as **80 g** or **250
  ml** (oz or fl oz with the **Units** setting); count foods as **3 × piece**, **1 × bowl**,
  or **2 × medium**, and **2 × 2 slice** when a serving is more than one, since the unit is
  free text and a guessed plural can be wrong; quick adds and entries from before phase 14
  keep "1 serving". `LoggedEntry` needs the serving's size and unit passed through from the
  row (no schema change); the wording is a tested function in `src/domain/` (examples and
  properties).
- Tests first: `Menu`, the amount function, the summary card's states, and the meal header.
  Browser tests open a menu before using a control that moved into it, with names unchanged:
  **Select** (2 tests), **Copy a day from…** (1), the **Foods** and **Recipes** links (14),
  and **Copy from…** (2). A browser test measures the acceptance criterion: at 360 by 780,
  today's summary and a first meal with three entries fit without scrolling.
- Bundle: about 1 to 2 kB more (estimate). Swiping between days stays as it is.

**Implementation notes:**
- PR 1 (0.41.0): `Menu`, `MenuButton`, and `MenuLink` in `src/ui/kit/Menu.tsx` (decision
  0048), opened by an ellipsis button named **Day options**. The menu sits in the log's
  header, not the date row: the shell gives the log route an empty action slot, and
  `HeaderAction` (in `ScreenHeader.tsx`) portals the menu into it; outside a provider, as in
  unit tests, it renders in place. **Select** shows only on a day with entries and not while
  selecting; **Copy a day from…** not while selecting; **Foods** and **Recipes** always.
  The "Foods and recipes" navigation under the day is gone. **Previous day** and **Next
  day** are 44-pixel chevron links (`IconLink`, kit) with those names. The completion box
  and its hint are a card after Snacks. Icons copied from Lucide: chevron-right and
  ellipsis. Browser tests open **Day options** before **Select** (2), **Copy a day from…**
  (1), and the **Foods** and **Recipes** links (the `openList`, `openFoods`, and scroll
  helpers); the copy-a-day test runs axe with the menu open. The gallery adds
  `log-day-menu`. While open, a clear layer covers the page: axe's target-size rule failed
  the date button the panel partly covered, and a tap outside would also have acted on what
  was under it. From `/code-review`: the layer closes the menu on its click, not on
  pointerdown, since a touch tap's click comes last and would reach what was under the
  removed layer; the ellipsis sits above the layer, so tapping it closes the menu instead
  of reopening it (a browser test taps with the phone project's touchscreen, and failed on
  the first version); `useSwipe` ignores pointer events from outside its element, which
  the header portal's events are; the scroll-memory test scrolls back to 300 after opening
  the menu, so it still proves Foods opens at the top. The panel is fixed to the viewport
  under its button and follows it on a scroll (closing on a scroll instead broke the
  selection tests, where tapping the button first scrolls it into view): axe keeps fixed elements in their own grid, so
  with an absolute panel it failed the date button on short dates (about 5 runs in 12 on
  the phone project) though the layer covers it whole. First-load JavaScript 193.8 kB.
- PR 2 (0.42.0): `DaySummary` in `src/ui/log/DaySummary.tsx` replaces the day total line,
  the partial carbs and fat note under it, and `TargetProgress` (deleted with the user's
  approval; its tests moved to `src/ui/log/summary.test.tsx`). One card named "Day total":
  a caption row with the **Eaten** and **Left** switch, kcal as the kit's `Stat` ("1,165
  kcal", "847 kcal left", or "120 kcal over") over "Target 2,012 kcal" and its bar, a
  Protein row with the bar's old text ("74.2 g of 139.8 g") and its bar, then carbs and
  fat as a caption, and the partial and trimmed notes. Before the first check-in it shows
  the totals and the pointer to Check-in, without bars; past days, and today while targets
  load, show the totals only. `strings.targets.title` went with the old region. Browser
  tests read the "Day total" region instead of the day total line's parent (7 checks) and
  the check-in test reads "Target …" and "… left" in it. From `/code-review`: the browser
  checks match the large number whole (`expectDayKcal`), since "0 kcal" also matched "820
  kcal"; carbs and fat share one formatter with the full macro line (`carbsAndFatText` in
  `src/ui/macros.ts`); the "Day total" caption is hidden from screen readers, since the
  region already has that name. First-load JavaScript 193.8 kB.
- PR 3 (0.43.0): each meal is a kit `Card` named by the meal, with a `CardHeader` (kit, new):
  the name, then its kcal and protein or "Nothing logged yet." under it, a **Breakfast
  options** menu holding **Copy from…** (named "Copy from… into Breakfast" through
  `MenuButton`'s new `label`), and a round **+** named "Add to Breakfast". An empty meal is
  that header alone. Rows: the name with its amount after it in the caption style, kcal at
  the end of the line, protein under them; carbs and fat only in the entry dialog. The
  accessible name keeps the parts apart with hidden commas ("Oats, 80 g, 300 kcal, 10.4 g
  protein"). `entryAmount` in `src/domain/portion.ts` decides the amount: a unit that is
  itself a weight or volume ("g", "ml", "kg") shows the entry dialog's starting amount in the
  **Units** setting's unit ("80 g", "2.82 oz"); any other unit is a count with its brackets
  dropped ("2 × medium" for "medium (118 g)", "2 × 2 slice" when a serving is more than one
  piece); recipes, quick adds, and entries from before phase 14 keep "1 serving".
  `LoggedEntry` carries the stored `serving` for it. For a built-in piece with its weight in
  brackets the row counts it as the user chose, while the entry dialog also offers grams and
  starts on them; the dialog's **Servings** field matches the row. `strings.log.add` and
  `entryDetail` went with the old layout; `SectionHeader` is now unused. To fit the
  acceptance criterion, the log screen's gaps are 12 pixels (20 elsewhere), the date row and
  week strip 4 pixels apart, and entry rows 48 pixels high at least (56 before). A browser
  test measures it with `layout.user` (seeded, with one check-in on 2000-01-01, so today
  shows its target bars): breakfast's three entries end above the tab bar. The gallery's
  log at 360 by 780 ends its breakfast at about 710 of 723. From `/code-review`: the `Menu`
  button sits above the page only while open, since closed at `z-20` it drew over the tab
  bar; the panel opens above its button where it would run off the screen (decision 0048
  amended); the count's size rule lives in `entryAmount`; the row's hidden commas come from
  `strings.ts`. Kept as approved: rows no longer say which entry has carbs or fat not set;
  the day's partial note still does.

## Phase 26 — Adding food

**Status:** Done (2026-12-04): deployed in 0.44.0 to 0.46.0 (#102 to #104), and the user's
iPhone check passed

**Goal:** find, size, and log a food in as few taps as today or fewer, with less on screen.

**Scope:**
- **Picker as a sheet** (the kit's `Sheet`, built here, which later replaces `Modal`):
  full height on phones, with the search field at the top and the
  four sources (scan, enter barcode, nutrition label, quick add) as one row of compact
  icon buttons under it.
- **Rows:** every suggestion (usual, recent, most used, results) shows kcal and protein,
  not only the servings. The **+** that adds to the plate stays.
- **Plate:** a bar fixed to the bottom of the sheet with the count and total; tapping it
  opens the plate. **Log all** stays one tap from any point in the picker.
- **Amount step and entry dialog:** the amount as the main field, the unit choice as a
  segmented control beside it, and a live preview of kcal and protein for that amount
  plus what's left today after it.
- **Sources note:** the built-in foods attribution (USDA, CoFID, Open Food Facts) moves
  behind a **Sources** link at the end of the results, keeping the licence wording intact.
- Barcode, label, and quick add panels use the same sheet layout and kit fields.

**Acceptance criteria:**
- [x] Logging a recent food still takes two taps from the log screen (open, then the food).
- [x] The CoFID attribution statement still appears wherever its values show (licence).
- [x] Search, the plate, the amount step, and the three sources pass their existing browser
  tests with updated names, and axe in both themes.
- [x] Focus moves into the sheet when it opens and returns to the **+** that opened it.
- Scope change, kept after the user's iPhone check: the plate bar, and with it **Log all**,
  hides while a source panel is open, since its buttons would drop what's typed there.

**Plan** (approved 2026-12-04): three PRs, one after the other.
1. **Kit `Sheet` and the picker in it** (0.44.0): a native `<dialog>` opened with
   `showModal()`, full height on phones and a centred `max-w-sm` panel from 640 pixels
   (decision 0049), with a header (back chevron, title, **Close**), a body that scrolls, and
   a footer slot for PR 2. Search at the top; the four sources under it as one row of icon
   buttons with short captions ("Scan", "Enter", "Label", "Quick add"), names unchanged.
   **Back to search** moves from each panel into the sheet's header. The attribution moves
   behind a **Sources** disclosure after the built-in results, its wording unchanged; the
   Open Government Licence v3.0 allows "including or linking to" the attribution statement
   (checked on SPDX's copy of the licence, 2026-12-04). Only the picker uses the sheet;
   `Modal` stays for the other dialogs.
2. **Rows and the plate bar** (0.45.0): every row shows its amount, kcal, and protein on one
   line, the amount worded by `entryAmount` (phase 25); the **+** stays. A bar fixed to the
   sheet's bottom shows the plate's count and total, opens the plate, and holds **Log all**.
3. **The amount step and the entry dialog** (0.46.0), decision 0050: one amount field, with
   the unit choice (servings, g, and oz, or servings, ml, and fl oz) as a segmented control
   beside it, replacing the two linked fields (chosen by the user, 2026-12-04); a hint keeps
   "1 serving is 40 g". A live preview of kcal and protein for the amount, and on today with
   targets what's left after it; the entry dialog first adds back the entry's own amount.
- Tests first: `Sheet` (modal, Escape and **Close**, footer, back, focus return), the row
  text, the plate bar, the unit switch, and "left after". A browser test checks focus moves
  into the sheet and back to the **+**.
- Bundle: about 2 to 3 kB more over the three PRs (estimate).

**Implementation notes:**
- PR 1 (0.44.0): `Sheet` and `SheetBack` in `src/ui/kit/Sheet.tsx`; `TileButton` (an icon
  over a caption, named in full, the caption inside the name for WCAG 2.5.3) in
  `src/ui/kit/Button.tsx`; icons copied from Lucide: scan-barcode, keyboard,
  clipboard-paste, and zap. The sheet's title stays "Add to Dinner" in every view, so the
  browser tests' locators hold; each view keeps its own heading. The sheet returns focus to
  its opener itself: React's effect cleanup runs after the dialog has left the page, so the
  browser's own return doesn't happen, and the new browser test failed in both projects
  without it. The log screen's axe test now also searches "roti" and opens **Sources** in
  both themes. From `/code-review`: the log screen passes the meal's **+** to the sheet as
  `opener`, since Safari doesn't focus a button on a tap (not checkable in the Chromium
  browser tests; part of the iPhone check); the sheet opens again if the browser closes it
  while it's on the page (Chrome's second Escape with no tap between, which headless
  Chromium doesn't reproduce, so the browser test closes the dialog directly and fails
  without the fix) and is `open:flex` so a closed one stays hidden; the question before
  dropping a full plate sits in the sheet's footer, so it shows wherever the list was
  scrolled; **Sources** has a chevron that turns when open, and a built-in food's amount
  step shows it too. Not covered yet: the plate shows built-in values without **Sources**;
  PR 2's plate view adds it.
- PR 2 (0.45.0): `amountText` moved from `LogDay.tsx` to `src/ui/log/amount.ts`, so the
  picker's rows and the log's word an amount the same way. Every row reads amount, kcal, and
  protein ("80 g · 300 kcal · 10 g protein", "2 × piece · 220 kcal · 7 g protein"); recipes
  start with "Recipe · 1 serving"; a quick pick whose food isn't loaded shows its amount
  alone. Built-in rows lose the weight in brackets, as the log's do ("1 × medium"). The plate
  is a bar in the sheet's footer: "Plate, 2 items" over its kcal and protein, a button that
  opens the plate's own view, and **Log all**. The plate view (back is **Back to search**)
  lists each item with the same wording, **Change**, and **Remove**, the total, and
  **Sources** while a built-in food is on it; it goes back to the list when emptied.
  Changing an amount hides the bar, so **Log all** can't skip the change being typed, and
  its back is **Back to the plate** when it came from there. The question before dropping
  the plate replaces the bar, and closing no longer moves the user back to the list. The bar
  is named by its content ("Plate, 2 items 300 kcal · 10 g protein"): an `aria-label` that
  joined the lines with a comma failed axe's visible-text rule, and a hidden comma between
  them read as "items , 300" in Chromium, since an `sr-only` element is a block there. The
  log's rows from phase 25 use hidden commas the same way, so their Chromium names likely
  read "Oats , 80 g ,"; unchanged here. Browser tests open the plate from the bar before
  using **Change** (2) and press **Log all** in the sheet; the recent-foods test checks a
  row's wording. The gallery adds `log-picker-plate-open`. First-load JavaScript 194.3 kB.
  From `/code-review`: removing the last item closes the plate view and drops the question
  about the plate, so the next **+** stays on the list; the bar hides while a source panel
  is open too, since its buttons would drop what's typed there (**Log all** is then one tap
  after **Back to search**, a change from the scope's "one tap from any point"); `Sheet`
  takes a `view` and moves focus to its title when the view changes and the focused control
  went with it (only on a change, so a Safari tap, which leaves focus on the page, doesn't
  pull a screen reader to the title); the edit form's back is always **Back to the plate**.
  Kept: the bar is a hand-written button, like the log's entry rows, since no kit component
  has two lines in one button; `theme.node.test.ts` passes.
- PR 3 (0.46.0), decision 0050: `AmountFields` is one field with the kit's
  `SegmentedControl` beside it (**servings**, then g and oz or ml and fl oz), set level with
  the input under the label; the hint "1 serving is 40 g" sits under the row. It starts as
  the log row shows the food (`measured`): weighed foods in the Units setting's unit,
  counted ones in servings, so the entry dialog and a plate item's **Change** open on the
  row's amount. The preview: kcal and protein at heading size, carbs and fat, and on today
  with targets "After this: … left · … protein left" (or "over"), from the summary card's
  `leftOf`; the log screen passes `budget` (today's targets and the day's total) to the
  picker and the entry dialog, which takes the entry's own amount off first. Plate edits
  have no budget. New unit tests in `src/ui/log/amountFields.test.tsx` (13); the entry
  dialog and picker tests use one field; their fixtures now carry a `serving`, as entries
  have since phase 25. Browser tests ask for `getByLabel('Servings', { exact: true })`,
  since Playwright matches labels case-insensitively and the option reads "servings", and
  tap an option's label, since Playwright reports the label as intercepting `check()` on
  the hidden radio. From `/code-review`: a unit switch while the text doesn't parse keeps
  reporting nothing (1,500 servings, refused, no longer became a valid 1,500 g); the entry
  dialog's budget comes from the entry as the day holds it now (`budgetWithout`), since a
  sync can change or remove it while the dialog is open; the row ends level and the error
  and hint sit under it, so the unit choice stays beside the input when the label wraps
  ("Amount (fl oz)" takes two lines in the entry dialog at 360 pixels, checked in a
  browser); the field takes focus only when it has a weight, as before, so a recipe's entry
  opened to remove it doesn't bring up the keyboard.

## Phase 27 — Forms, foods, and settings

**Status:** Done (2026-12-05): deployed in 0.47.0 to 0.50.0 (#106, #108, #111, and #114), and
the user's iPhone check of each PR passed

**Goal:** short screens where each form does one job.

**Scope:**
- **Settings** becomes a list of sections, each its own screen: Profile, Goal and targets,
  Higher-calorie days, Units, Sync, Your data, and Account. Each section saves on its own.
  Delete account stays last, alone, in the danger style.
- **Form layout:** labels, hints, and errors in one consistent pattern; fields that belong
  together sit side by side (serving size and unit, the four nutrients as a 2 by 2 grid);
  the save button stays visible at the end of a long form. A form with unsaved changes
  asks before you leave it.
- **Foods and recipes lists:** search at the top, archived as a filter, and rows with the
  serving, kcal, and protein on two lines at most.
- **Weight screen:** the trend as a card, the weigh-in form as one compact row (today by
  default, the date one tap away), and the weigh-ins list grouped by month with the latest
  month open and the rest loaded on demand.

**Acceptance criteria:**
- [x] No settings section is taller than two screens at 360 by 780 pixels.
- [x] Saving one section never changes another section's values (unit tests on the form
  state).
- [x] The profile, goal, units, export and import, sign-out, and account deletion browser
  tests pass with updated names (`npm run check:full`, 2026-12-05).
- [x] Leaving a changed form asks first; leaving an unchanged one doesn't (browser tests in
  `e2e/foods.spec.ts`, `e2e/profile.spec.ts`, and `e2e/weight.spec.ts`).

**Plan (approved 2026-12-04):** four PRs, then a docs PR to mark the phase done.
1. 0.47.0: the form pattern and asking before leaving (decision 0051), on the food and
   recipe editors.
2. 0.48.0: settings as a list of sections (`#/settings/<section>`); the profile form split
   into Profile, Goal and targets, and Higher-calorie days, each saving only its own fields;
   **Delete account** last on the Account screen, set apart.
3. 0.49.0: foods and recipes lists: search first, **Active** or **Archived** as a segmented
   choice, rows of name, then serving, kcal, and protein.
4. 0.50.0: the weight screen: a trend card, a one-row weigh-in with the day one tap away,
   and the weigh-ins grouped by month over the whole history (the range drives only the
   average and the chart, so the range no longer widens after an earlier weigh-in).

**Implementation notes:**
- PR 1 (0.47.0), decision 0051: `TextField` moved into `src/ui/kit/`, with `SelectField`
  and `ChoiceGroup` and `Choice` beside it (label, hint above, control, error below, each
  in the control's description) and `FormActions`, whose `sticky` keeps the save button
  above the tab bar (off in sheets). `useLeaveGuards` in `src/ui/leaveGuard.tsx` lives in
  the shell: a capture-phase click listener stops in-app links, `useRoute(shouldStay)`
  catches back and forward and puts the form's address back with `history.pushState`, and
  `beforeunload` covers a reload; **Leave** after back or forward goes back one entry, so
  history gains nothing, and `useScrollMemory` sets `history.scrollRestoration` to
  `manual`. A form calls `useLeaveGuard(changed)` and runs its save through `guardSave`,
  which lets leaving pass while the save runs and after it succeeds; the editors' screens
  navigate after a save only while still shown. `FieldRow` with `TextField inRow` lays
  fields side by side on a shared CSS subgrid, so inputs line up when one label wraps. `foodFormChanged` and `recipeFormChanged` in `src/ui/food/forms.ts`
  say whether an editor holds changes (ingredients by food, in any order). The food form's
  four nutrients are a 2 by 2 grid. `Modal` now reopens after Chrome's second Escape, as
  `Sheet` does, since the leave dialog is one.
- PR 2 (0.48.0), decision 0052: `#/settings` is a list of `LinkRow`s (new in the kit, a
  link row with a chevron) and each section opens at `#/settings/<section>` (`routes.ts`,
  `settingsSections`; slugs `profile`, `goal`, `higher-days`, `units`, `sync`, `data`,
  `account`), an inner screen with **Back to settings**. The shell draws the list and the
  Account screen; `SignedIn` draws the rest, one at a time. The profile form is three:
  `ProfileForm` (height, birth date, sex, activity), `GoalForm` (goal, goal weight, preview,
  protein, floor), and `HigherDaysForm`, sharing `useSectionForm`, which parses
  `sectionValues(values, shown, section)` so a save can change only that section's fields (a
  fast-check property in `parse.test.ts`). A new floor is checked against the saved extra
  and refused on the floor field (`calorieFloorDays`); the extra is checked against the saved
  floor; a floor no higher than the saved one is never refused. Every section's button reads
  **Save**, stays in view (`FormActions sticky`), and stays off while a save runs.
  `guardSave(save, { staysShown: true })` lets a section ask again once its save succeeds,
  including about edits typed during the save. The Profile section doesn't wait for the
  week plan and goal basis, which only the other two use. Sync, Your data, and Units lost
  their own headings to the header's title; the check-in's missing-profile link opens
  Profile (**Go to Profile**) and the export reminder opens Your data. Tallest section at
  360 by 780: Goal and targets, 990 pixels (`npm run screenshots`, which now shoots each
  section).
- PR 3 (0.49.0), decision 0053: `CatalogList` puts the search first, then **Active** or
  **Archived** as a `SegmentedControl` (shown once you have a food or recipe of your own),
  each showing only its own rows; built-in matches show under **Active** only. An empty view
  says "No archived foods." or "All your foods are archived." (recipes alike), and a search
  under **Active** that matches archived items says so. Rows are the kit's `LinkRow` with the
  new `oneLine`, which cuts the title and detail short with an ellipsis (the settings list
  still wraps, for the email).
  `src/ui/food/rows.ts` words the detail as the log picker does: a food's saved serving, then
  its kcal and protein; a recipe as `1 serving · …`. Built-in matches (the foods list and the
  ingredient picker) use the food wording too. Carbs, fat, and a recipe's servings now show
  only in the editors; the foods and backup browser tests read carbs and fat from the editor.
- PR 4 (0.50.0), decision 0054: the weight screen is the trend card (trend and 7-day change,
  then the range choice, the range's average and change, and the chart on the page color),
  the weigh-in row, and **Weigh-ins** by month. `WeighInForm` puts the weight field, a day
  button, and **Save** on one row (the field `inRow` in a 3-column grid, the buttons on its
  input row); the button reads **Today** or the picked day, is named `Day: …`, and opens the
  date field under the row, which scrolls above the tab bar (`scroll-mb-24`) and opens on a
  day error. The "replaces" hint and the weight error sit under the row. A
  typed weight asks before leaving (`useLeaveGuard`, `guardSave` with `staysShown`).
  `src/ui/weight/months.ts` groups the trend points with a weigh-in by month, newest first
  (`groupByMonth`, with a fast-check property), and names each month (`formatMonth`). Each
  month is an `h3` button with its count; the latest starts open, a closed month draws no
  rows, and a save opens its month, which replaces the phase 20 range widening. The screen
  at 360 pixels is about 1,360 pixels tall with the seeded history (was 2,774);
  `npm run screenshots` adds `weight-day`, the open day field.

## Phase 28 — Check-in and progress visuals

**Status:** Done (2026-12-05): deployed in 0.51.0 to 0.54.0 (#117, #119, #121, and #124),
and the user's iPhone check of each PR passed

**Goal:** the numbers that drive the targets read at a glance.

**Scope:**
- **Check-in:** the daily targets as the main card, the maintenance estimate with its
  change since last week as a small up or down label, the goal as a line from start to
  goal weight with today's trend marked, and how the estimate was made under a **How
  this was worked out** disclosure. The export reminder becomes a quiet card.
- **Progress, this week:** each day as a row with its kcal and protein bars against that
  day's target, days still ahead dimmed.
- **Charts** (intake and weight): taller, with labelled gridlines, target and maintenance
  lines in the macro colors, and tap (or arrow keys) to read one day's value. The table
  text alternative stays.
- **Habits:** the two grids keep their meaning, styled with the kit; today outlined.

**Acceptance criteria:**
- [x] Every number on these screens still comes from the same `src/domain/` functions;
  no calculation changes. PR 1's `goalStart` (decision 0055) only picks where the goal
  line starts; no target, estimate, or trend changed.
- [x] Each chart's value readout works by touch, mouse, and keyboard, and is announced
  (unit tests on both charts' sliders, `e2e/progress.spec.ts` and `e2e/weight.spec.ts`, and
  the user's iPhone checks with VoiceOver, 2026-12-05).
- [x] Charts read correctly in both themes and at 200% text size (axe in both themes,
  `npm run screenshots` including `*-text-200`). At 200% text, **This week**'s columns,
  the habit grids, the weight ranges, and the tab bar still overflow, as before this
  phase; phase 29's text-size work owns them.
- [x] Empty, partial, and full histories each show sensibly (unit and browser tests for no
  weigh-ins or logged days, a single day, and a full range; the screenshot gallery).

**Plan (approved 2026-12-05):** four PRs, then a docs PR to mark the phase done.
1. 0.51.0: the check-in (decision 0055): the targets as the main card, the estimate with a
   small up or down label, the goal as a line from where the goal began (option A, the
   user's choice: the trend at the earliest check-in in the latest unbroken run with the
   current goal weight) with the trend marked, **How this was worked out** as a disclosure,
   and the export reminder as a quiet card.
2. 0.52.0: progress, this week, as day rows with kcal and protein bars against each day's
   target, days ahead dimmed; the habit grids in kit cards with today outlined.
3. 0.53.0: the intake chart, taller, with labelled gridlines, the target and maintenance
   lines, and a value readout by touch, mouse, and keyboard that's announced; the shared
   pieces (`src/ui/chart/`: gridline values and the readout hook) land here.
4. 0.54.0: the weight chart with the same gridlines and readout.

**Implementation notes:**
- PR 1 (0.51.0), decision 0055: `goalStart` in `src/domain/goal.ts` (a run ends at another
  goal weight, none, or a check-in not heading for the goal), and `CheckinState` gains
  `goalStart` for the shown check-in (the ready one, else the latest). `GoalLine` in
  `src/ui/checkin/` draws the line from `goalShare.ts` (`lineShare`, `bandShare`; the band
  takes the line's middle 60%), hidden from screen readers, with "Started from a trend
  weight of … at the … check-in." under it. The estimate's change is a label with an arrow
  (Lucide's `arrow-up`, `arrow-down`, and `minus`, from lucide-static 1.87.0), and how it was
  worked out sits in the kit's new `Disclosure`. The kit's `Card` takes `as="aside"` for the
  export reminder, which keeps its name **Your data**. `npm run screenshots` adds
  `checkin-text-200`, `progress-text-200`, and `weight-text-200`, each screen at 200% text;
  at that size the tab bar's labels overlap, which phase 29's text-size work covers.
- PR 2 (0.52.0), decision 0056: **This week** is a kit `Card` (`as="section"`) with
  `CardHeader` holding the average line, and stays a table. Bars are the kit's full-height
  `ProgressBar`; a day ahead takes the muted color with its targets over empty bars, and
  today's cells sit on `bg-bg` as a band. Each habit grid is a kit card; today's square
  carries `data-today` and a ring (`outline-2 outline-offset-2 outline-text`). The kit's
  `ProgressBar` lost its `thin` option, which had no other use. At 200% text both views
  still overflow a 360-pixel screen, as before; phase 29 owns that layout.
- PR 3 (0.53.0), decision 0057: `src/ui/chart/` holds `ticks` (round gridline values),
  `indexForKey` and `slotAt` (how the readout moves), and `useChartReadout` (the picked day
  and the slider's handlers). The intake chart moved into `IntakeBars.tsx` (a separate name,
  since `intakeChart.ts` differs only in case): a `role="slider"` element named **Day in the
  chart** with the day's line as `aria-valuetext`, the same line shown above it, the picked
  slot outlined in the text color, gridlines in the border color with text labels in a
  column beside it, a 14 rem height with `preserveAspectRatio="none"` and
  `non-scaling-stroke`, bars in the kcal color, and the lines over halos in the card's
  color. **Show each day** is the kit's `Disclosure`. `intakeGeometry` also returns each
  gridline's height and each day's centre. The screenshot history has no check-in, so the
  gallery shows no target or maintenance line; the unit tests cover them.
- PR 4 (0.54.0), decision 0058: `WeightChart` follows `IntakeBars`: the same slider, readout
  line, 14 rem height, gridlines, and label column. `chartGeometry` takes the unit and also
  returns `grid` (up to 4 lines, in the shown unit, from `ticks` with a minimum step of 0.5)
  and `days` (each point on the trend). `nearestAt` in `src/ui/chart/readout.ts` picks the
  nearest day, since the weight chart's days run from edge to edge. The readout starts on the
  latest weigh-in; the picked day is a rule in the text color with a marker on the trend.
  Weigh-ins are round-capped zero-length segments, so they stay round when the drawing
  stretches; they draw round in Playwright's WebKit, and the iPhone check confirms Safari.
  The drawing and every day's line are memoized per range (`dayFormatter` in `days.ts` reuses
  one Intl formatter), so a drag over years of days stays smooth. The chart lost its panel in
  the page's color and its top and bottom labels with units.

## Phase 29 — Polish and quality pass

**Status:** Done (2026-12-05): deployed in 0.55.0 to 0.60.0 (#127, #130, #132, #134, #136, and #138), and checked on the user's iPhone

**Goal:** the whole app feels finished on the iPhone.

**Scope:**
- **States:** skeletons in place of "Loading…" on every screen; empty states with one line
  and one action; error states with **Try again**, all through the kit (`Skeleton` and
  `EmptyState`, built here).
- **Motion:** short transitions for sheets, menus, and toasts, turned off under
  `prefers-reduced-motion`.
- **Text size:** the layout holds at the iPhone's larger text settings and at 200% browser
  zoom, without clipped numbers or overlapping controls.
- **Installed app:** theme color per light and dark, and a launch look that matches the
  first screen.
- **Strings:** a pass over `src/strings.ts` for short, consistent labels (one verb per
  action across screens).
- **Review:** a screen-by-screen review against the audit list at the top of these phases,
  and a full iPhone check by the user.

**Acceptance criteria:**
- [x] No screen shows a bare "Loading…" text.
- [x] With reduced motion on, nothing animates.
- [x] Every finding in the audit list is fixed or recorded with a reason.
- [x] `npm run check:full` passes and the user's iPhone check passes on every screen.

**Plan (approved 2026-12-05; PR 3 split in two on 2026-12-05):** six PRs, then a docs PR to
mark the phase done.
1. 0.55.0: states (decision 0059): the kit's `Skeleton` and `EmptyState` on every screen,
   and a test that keeps the loading text out of sight.
2. 0.56.0: motion: CSS-only transitions for sheets, dialogs, menus, and toasts, all behind
   reduced motion, with a test that rejects motion not behind it and a browser test with
   reduced motion on.
3. 0.57.0: text size, the shared pieces (decision 0061): the installed app follows the
   iPhone's text size (Dynamic Type, the user's choice); the tab bar shows icons only when
   its labels don't fit (the user's choice); segmented choices, screen and card headers,
   the week strip, paired fields, radios, and the account's email hold at large text; a
   browser test checks the screens at 17, 23, and 32-pixel text.
4. 0.58.0: text size on progress and weight: **This week** as day blocks with table roles,
   the habit grids in seven equal columns with their numbers hidden when they don't fit, the
   weight ranges, and the day field; those screens join the browser test.
5. 0.59.0: installed app: `theme-color` per light and dark, matching the header, and a
   launch look that matches the first screen (iOS launch images or colors only, after
   checking Apple's documentation).
6. 0.60.0: strings (one verb per action) and fixes from the screen-by-screen review against
   the audit list.

**Implementation notes:**
- PR 1 (0.55.0), decision 0059: `Skeleton` (`screen`, `list`, `form`, and `line` layouts,
  shown after `SKELETON_DELAY_MS`, 150 ms, with the loading text for screen readers only and
  `motion-safe:animate-pulse`) replaces every **Loading…** and **Loading built-in foods…**:
  the boot screen, each lazy screen's fallback (the food screens' picks `list` or `form` by
  route), the log, weight, check-in, progress, profile, and food screens, the picker, the
  built-in matches, and the copy dialogs' counts. `EmptyState` is the muted line, with no
  button, since each empty state's action already sits beside it; the food and recipe lists,
  the pickers and their no-match lines, weigh-ins and an empty range, the recipe's
  ingredients, and the intake chart use it. `src/ui/theme.node.test.ts` fails on the loading
  text, or "Loading…" written out, anywhere outside a `Skeleton`, and on a new loading string.
  The bars use the divider color, faint on the surface in the light theme; they're
  decorative, and the iPhone check judges whether they show enough. The loaded screens'
  screenshots didn't change; the skeletons were checked by holding back each screen's module
  in a development build, in both themes at 360 pixels. The user's iPhone check of 0.55.0
  passed (2026-12-05).
- PR 2 (0.56.0), decision 0060: entrances only, as keyframes in `src/index.css`'s `@theme`
  (`animate-sheet-in`, `-dialog-in`, `-menu-in`, `-toast-in`, and `-fade-in` for backdrops),
  each class behind `motion-safe:`; leaving stays instant, since WebKit can't animate a
  dialog out of the top layer. The toast keys each message so a repeated one plays again, and
  the picker's sources chevron turns only behind `motion-safe:`. `src/ui/theme.node.test.ts`
  fails on an animation or transition class without `motion-safe:`; `e2e/motion.spec.ts`
  records `animationstart` events while opening the day menu, the copy-a-day dialog, and a
  picker, with reduced motion off (each entrance plays) and on (none starts). The screenshot
  script waits for the picker's entrance before clicking in it, since a click mid-rise
  scrolled the list, and browser tests that measure a target or run axe wait for
  `entrancesDone` (`e2e/helpers.ts`), since the first full run measured a 44-pixel choice at
  42.7 pixels mid-scale. Frames paused part-way were checked in both themes. The user's
  iPhone check of 0.56.0 passed (2026-12-05).
- PR 3 (0.57.0), decision 0061: `src/index.css` sets `font: -apple-system-body` on `html`
  for touch devices whose Safari knows it (`@supports` and `@media (hover: none)`), with
  line height 1.5 and a Biome suppression (it reads the keyword as a family), and keeps
  fields at `max(1rem, 16px)`. Container queries: the tab bar's labels become screen reader
  only below 17.5 rem; the week strip's rings take `w-full max-w-9` and the names one letter
  below 16 rem (both visible forms hidden from screen readers, with the short name always
  spoken); `FieldRow` stacks below 16 rem; the log's day title drops to body size, without
  side padding, below 12 rem. `SegmentedControl` wraps by default, and the amount's row wraps its
  unit choice under the input; stacked `FieldRow` fields sit 1 rem apart; `ScreenHeader` keeps back and title together (`basis-24`) and wraps the action;
  `CardHeader` wraps its actions (`basis-40`); `Choice` and the log's complete checkbox
  don't shrink; the account's email and a wrapping `LinkRow` detail use `wrap-anywhere`.
  The only change at normal text: **Very active**'s radio had been shrinking on **Profile**
  and no longer does. `e2e/text-size.spec.ts` checks eight screens and the picker at 16, 17,
  19, 21, 23, and 32-pixel root text (content inside its padding, the header and dialogs
  inside their edges, no overlapping controls, tab labels, or week rings; sticky and fixed
  layers skipped; each screen waits for its own content), and, on the phone, labels and
  short names at 17 pixels on 320 and 360-pixel screens, icons-only tabs, and one-letter
  days that still say their names; `npm run screenshots` shoots every screen and the amount
  sheet at 200% text. `/code-review` caught the first thresholds (19 and 20 rem) switching
  at the default text size on narrow phones, and the ring check matching nothing.
  Unverified until the iPhone check: the size each setting gives, the Accessibility sizes,
  and whether a home-screen app follows the setting.
- PR 4 (0.58.0), decision 0062: below 14 rem, **This week** and the table under **Show each
  day** draw each row as a block (the day on its own line; kcal and protein side by side,
  one under the other below 9 rem; the day table's columns one per line), with the header
  row kept for screen readers and each value's column name shown, hidden from screen readers.
  Both tables carry explicit table roles, since Safari before late 2023 dropped a table's
  meaning under a display change; one `biome-ignore-all` per file gives the reason. The habit
  squares share the width (`w-full max-w-9`, square), the day names drop to one letter below
  13 rem, and the numbers hide below 10.5 rem. The weight ranges go three across below 17.25
  rem and two below 10 rem. The weigh-in row puts the input on its own row below 16 rem; the
  weigh-ins table already holds. The thresholds come from a sweep of root sizes in
  Chromium at 360 pixels (where each piece spilled: 12.7, 11.7, 11.8, 9.4, 17.1, and 12.9
  rem); the layouts hold to about 39-pixel text. `e2e/text-size.spec.ts` adds progress,
  weight, and the open day table, fails on a table cell whose content spills, skips anything
  inside a box clipped to a pixel, and writes the layout user's synthetic history first
  (`writeLayoutHistory`). Phone tests check that 17-pixel text keeps the table, the short
  names, and one row of ranges at 360 pixels, and that 32-pixel text stacks while keeping
  each value's name. The normal-text screenshots are unchanged in both themes. Unit tests
  that compare a row's whole text now include the hidden column names. At large text the
  squares turn to circles, since their corner radius grows with the text.
- PR 5 (0.59.0), decision 0063: `index.html` has two `theme-color` tags, one per
  `prefers-color-scheme`, each the page color the header sits on (`#ffffff` and `#0b0f10`),
  in place of the teal one. A `color-scheme` meta tag and inline CSS give `html` the page
  color before the stylesheet arrives, so a launch's first frame matches the boot skeleton's
  background. The manifest's `theme_color` and `background_color` take the light page color
  (`pageColor` in `vite.config.ts`), since a manifest can't vary by theme. No launch images:
  Apple documents `apple-touch-startup-image` only in an archived guide, a forum thread
  reports it broken since iOS 16.4, and each iPhone size in both themes would add several
  MB to the offline cache. `src/ui/theme.node.test.ts` fails if the tags, the inline colors,
  or the manifest stop matching `--bg`; `e2e/pwa.spec.ts` blocks the stylesheet and scripts
  and checks the first frame's color and the bar color in each theme (it failed on the old
  `index.html`). Unverified until the iPhone check: whether iOS 26 colors a home-screen app's
  status bar from `theme-color` or from the page, and what shows at launch before the first
  frame. If the status bar still doesn't match, `apple-mobile-web-app-status-bar-style` is
  next (it takes effect only after reinstalling). `/code-review` noted that a sheet's raised color doesn't
  match the bar in dark, and that a dark-mode Android launch shows a white splash; both are
  recorded in decision 0063 as known limits.
- PR 6 (0.60.0), decision 0064: one verb per action. A weigh-in's **Delete** is now
  **Remove**, like entries, ingredients, and the plate; **Delete** is only for the account.
  The plate's **Throw it away** is **Discard**, like Sync's **Discard change**. Messages say
  "Pick" (three said "Choose"), Live Text steps say "tap", the barcode screen opens **Read
  nutrition label** as the picker does, every failed save reads "Couldn't save that. Try
  again.", back buttons drop "the", and a food gone from a recipe was "removed", not
  "deleted". Two directions were out of date: the picker's empty text now points to Foods
  and Recipes in the log's day menu, and a reached goal names Settings, Goal and targets.
  The food form groups kcal, protein, carbs, and fat under a **Per serving** legend with
  short labels (**kcal**, **Protein (g)**, **Carbs (g)**, **Fat (g)**), as Quick add has
  them, so the paired labels no longer wrap unevenly at 360 pixels. A recipe's ingredients,
  the ingredient picker, and the barcode screen's saved foods show the serving, kcal, and
  protein, as every other food row does; carbs and fat stay in the recipe's totals and the
  editor. The screen-by-screen review against the audit list (2026-12-05, screenshots at
  360 pixels in both themes):

  | Audit finding | Result |
  |---|---|
  | No shared components | Fixed in phases 23 to 28. Outside `src/ui/kit/`, the only plain buttons are five rows and titles that act as buttons (an entry, a weigh-in's day, a month, the day title, the plate bar). |
  | Flat hierarchy | Fixed in phases 25 to 28: kcal, protein, trend, targets, and the estimate are display figures. |
  | Text where controls belong | Fixed in phases 24 and 25: chevrons, tab icons, and each meal's `+` and menu. |
  | Long, unbroken pages | Fixed in phase 27: settings as sections, weigh-ins by month. |
  | Wrong or missing titles | Fixed in phase 24. Left: **Check-in** keeps its "Weekly check-in" heading under the header, since it names the card a due check-in adds and the sign-in browser test tells the two apart by it. |
  | Dense rows | Fixed in phases 25 to 27 for the log, picker, and lists; this PR fixes the recipe's ingredients and the barcode screen's saved foods. |

  The changed screens (new food and the recipe editor) were compared before and after in
  both themes and at 200% text; the other screens' screenshots didn't change. `/code-review`
  found the plate test still pressing **Throw it away**, the check-in's own failed-save line,
  and the "deleted" food in a recipe; all three are fixed. `check:full` passed (210 browser
  tests; the 20 skipped run in the other project only); first-load JavaScript is 197.5 kB, as
  at 0.59.0.
- Phase 29 done (2026-12-05): the user's iPhone check of 0.57.0 to 0.60.0 passed, covering
  the text sizes, the installed app's colors in light and dark, and PR 6's wording and food
  form. PRs 1 and 2 had passed their own checks. A test race found while recording PR 6
  (the large-text progress test counting `tr` elements once) is fixed in #139.

## Redesign phases (30 to 37)

Phases 23 to 29 made the interface consistent and accessible. Phases 30 to 37 change
structure and interaction where research shows a better pattern. They come from a review on
2026-12-05 of every screen at 0.60.0, in both themes at 360 pixels. That review compared the
app with MacroFactor, Cronometer, Lifesum, Yazio, Lose It!, MyFitnessPal, and Carbon, a 2026
independent UX ranking, a peer-reviewed study on diet apps (Eikey 2021, BJPsych Open), and
Apple's Human Interface Guidelines. The full findings, with sources, are in the plan the user
approved on 2026-12-05; the main ones are below. Patterns are taken from other apps, never
their visual design, text, or brand colors.

What the review found:
- **Red past a target.** The week strip's ring and the **This week** bar turn red over the
  kcal target. In the study, participants linked red over-budget visuals to guilt and shame,
  and said "One calorie over is different than being like 400 calories over." MacroFactor
  and Cronometer keep their colors neutral about adherence.
- **One color, two meanings.** Teal marks both actions and kcal data; Apple's guidance is to
  avoid using one color for different meanings. In dark mode, Progress is mostly one bright
  teal. The carbs and fat colors exist but no screen uses them.
- **Controls that don't look like what they are.**
  - Segmented choices look like separate bordered buttons.
  - Search fields carry a visible label instead of a search icon and placeholder.
  - **Add food** and **Add recipe** are large filled buttons in the header.
  - Two disclosure styles are in use.
  - On-or-off choices are checkboxes rather than switches.
- **The log's day title.** **Today** has a dotted underline, the web's sign for an
  abbreviation with a tooltip, not for a button. Picking a day takes two steps (a date field,
  then **Show**), and there's no one-tap way back to today.
- **Actions out of reach.**
  - The daily weigh-in sits below the weight chart, out of sight on first load.
  - **Select** mode's actions sit above the meals, away from the ticked rows.
  - **Foods** and **Recipes** are hidden in the day menu.
- **The check-in.** Nothing says when a check-in is due. The check-in is one long page that
  repeats its title, and it ends with an export reminder that belongs with backups.
- **A new user's first steps.** A new user meets three dead ends in a row: Log asks for a
  check-in, Check-in asks for the profile, then Profile.

The user's choices (2026-12-05):
- No red for food; teal stays the action color, and kcal moves to a neutral ink.
- **Check-in** becomes **Plan**, with a badge when the check-in is due.
- The weigh-in opens as a sheet.
- A first-run setup is built before friends join.

Rules for every phase here:
- No schema change and no new stored data. Pure logic goes in `src/domain/`, test first.
- Each PR's plan waits for the user's yes. A choice between real alternatives gets a decision
  record.
- Screenshots before and after, `/code-review`, `check:full`, CI, and the user's iPhone
  check, in both themes.
- Every screen keeps its loading, empty, error, and loaded states, axe passes at every text
  size `e2e/text-size.spec.ts` covers, and browser tests are updated for renamed controls,
  never weakened.

Not settled by the review:
- The "close enough" band (5% over a target) is a judgement call.
- Whether `showPicker()` opens the date picker from a button in a home-screen app on iOS is
  unverified; phase 32 checks it on the iPhone, with a sheet as the fallback.

## Phase 30 — Color roles and neutral feedback

**Status:** Done (2026-12-09). PRs 1 to 5 (0.61.0 to 0.65.0, #145 to #153) deployed
2026-12-07 and 2026-12-08; the user's iPhone check passed 2026-12-09, on the log, progress,
check-in, and weight screens in both themes and with Increase Contrast

**Goal:** colors that each mean one thing, and feedback on targets that informs without
judging.

**Scope:**
- **Color roles:**
  - `--kcal` becomes a near-ink neutral in each theme, and teal (`--accent`) marks only
    actions, selection, links, and today.
  - The week ring, the habit squares, and the intake chart's bars use `kcal`.
  - The chart's target and maintenance lines get a halo, so they stay distinct from the
    bars.
- **Neutral "over":**
  - No danger color for food.
  - A bar past its target scales to the amount eaten, with a tick at the target, and a ring
    gains a darker overflow arc.
  - A pure band rating in `src/domain/targets.ts` treats up to 5% over as on target; the
    words read "On target" or "N over".
- **Protein as a goal:** protein past its target reads "Protein target met", with a check,
  in the amount sheet and the **Left** view, not "over".
- **Carbs and fat in use:**
  - A labelled split bar for protein, carbs, and fat on the day summary, from each macro's
    share of energy (4, 4, and 9 kcal per gram, in `src/domain/nutrition.ts`).
  - It's hidden when carbs or fat are partial.
  - The three colors get a color-blindness and greyscale check.
- **Dark mode and contrast:**
  - Softer dark fills of similar saturation and lightness, and grays that match the tinted
    page.
  - `prefers-contrast: more` overrides, with `theme-color` kept in step (decision 0063).

**Acceptance criteria:**
- [x] Red appears only for errors and destructive actions (the user's choice, 2026-12-07,
  decision 0066).
- [x] Teal appears only on actions, selection, links, and today; a test keeps `--kcal` and
  `--accent` apart.
- [x] The protein, carbs, and fat colors pass a color-blindness simulation and keep 3 to 1
  in both themes and with increased contrast.
- [x] `npm run check:full` passes, and the user's iPhone check passes on the log, progress,
  check-in, and weight screens in both themes.

**Plan:** five PRs, from 0.61.0: color roles (decision 0065), neutral over with the band
(decision 0066), protein as a goal, carbs and fat in use, then dark mode and increased
contrast.

**PR 1 plan (approved 2026-12-07):** 0.61.0, color roles (decision 0065).
- `--kcal` becomes `#3f3f46` in light and `#d4d4d8` in dark; the week ring and the intake and
  day bars follow the token.
- The habit squares (`text`), the weight trend and its legend (`text`), and the goal line's
  fill (`muted`) move off teal. They aren't kcal, so they use the ink tokens.
- The intake chart's target and maintenance lines already had a halo in the card's color
  (phase 28), so nothing changes there.
- Red past the target stays until PR 2. The kit's `ProgressBar` loses its unused `accent`
  tone.
- `src/ui/theme.node.test.ts` fails if `--kcal` equals `--accent`, if `--kcal` falls under
  3 to 1 on the track, on `stroke-accent` or `fill-accent` anywhere in `src/ui`, and on
  `bg-accent` or `border-accent` outside `src/ui/kit/`.
- From the code review: the weight chart's picked-day rule moves to `muted`, and the intake
  chart's picked-day outline gets a halo, so both stay visible against the ink.

**PR 2 plan (approved 2026-12-07):** 0.62.0, neutral over with the band (decision 0066).
- `kcalBand` in `src/domain/targets.ts`: under with what's left, on target up to 5% past
  it (`eaten × 100 ≤ target × 105`, whole kcal), or over with the amount past it.
- `meter` in `src/domain/week.ts` replaces `ringShare`, in the same bands: the share eaten,
  full, or a scale that ends at the amount eaten with the target at `target / eaten`.
- `ProgressBar` takes a `targetShare`: full, a 2-pixel gap in the track's gray at the
  target, and the part past it in `text`; its `danger` tone goes. The week ring draws the
  same way. The day summary's kcal bar and the progress table's kcal bar use it; protein
  bars stay as they were until PR 3.
- Words: "N left", "On target", or "N over" in the day summary's **Left** view and the
  amount sheet; the 30-day averages stay exact.
- `src/ui/theme.node.test.ts` fails on a `danger` stroke or fill, and on a red fill outside
  `src/ui/kit/`. Red stays on destructive buttons (the user's choice, 2026-12-07).
- From the code review: a ring under its target stops short of closing (its round caps
  would otherwise close it from about 97%, so it looked on target); `meter` draws nothing
  without a positive target; an infinite share fills a bar; and `ProgressBar` takes either
  `share` or `targetShare`, never both.

**PR 3 plan (approved 2026-12-07):** 0.63.0, protein as a goal (decision 0067).
- `proteinGoal` in `src/domain/targets.ts` replaces `leftOf`: met at or past the target, or
  not met with what's left, compared at one decimal. No band below the target (the user's
  choice, 2026-12-07).
- The day summary's **Left** view reads "Target met" with a check (Lucide's `check`, in the
  text color, hidden from screen readers) beside **Protein**; the amount sheet reads
  "Protein target met". The **Eaten** view and the protein bars don't change.
- `strings.targets.overBy` and `strings.log.amount.proteinOver` go, with no other users.

**PR 4 plan (approved 2026-12-08):** 0.64.0, carbs and fat in use (decision 0068).
- The colors failed the scope's check: protein and carbs were 0.3 apart (OKLab, times 100)
  with deuteranopia, and in light all three had one lightness. Carbs and fat change, darkest
  to lightest carbs, protein, fat in both themes: `--carbs` `#1e3a8a` light and `#2563eb`
  dark, `--fat` `#b7791f` light and `#fcd34d` dark (the user's choice, 2026-12-08). Each
  pair is at least 8.9 apart with protanopia, deuteranopia, tritanopia, and greyscale.
  Carbs and fat are graphics only, held to 3 to 1, not 4.5.
- `energySplit` in `src/domain/nutrition.ts`: each macro's share of energy at 4, 4, and 9
  kcal a gram, and whole percentages that add up to 100 (largest remainder); null when
  carbs or fat isn't set or nothing has energy. `formatPercent` in `src/domain/format.ts`.
- The kit's `SplitBar` (segments with 2-pixel gaps, no track, hidden from screen readers)
  and `MacroSwatch`. On any day with something logged, the day summary's carbs and fat line
  becomes a caption-size `Disclosure` showing each macro's swatch and percentage; opening it
  shows the bar and the grams. Hidden while carbs or fat are partial, which keeps the plain
  line.
- `src/ui/theme.node.test.ts` simulates the three deficiencies (Machado 2009) and
  greyscale, and fails when two macro colors fall under 8 apart in either theme.
- From the code review: the bar is sized from the whole percentages so a 0% macro draws
  nothing, and the theme test fails on `text-carbs` or `text-fat`.
- `check:full` then failed phase 25's fit test (today's summary and a breakfast of three at
  360 by 780) by 35 pixels with the bar always shown. The user chose to collapse it
  (2026-12-08): the share line opens the bar and grams, and its 44-pixel target reaches
  into the card's gaps (`-my-3`), so the card keeps its height. The kit's `Disclosure` takes
  content as its summary and a `caption` size.

**PR 5 plan (approved 2026-12-08):** 0.65.0, dark mode and increased contrast (decision 0069).
- Dark grays take the page's hue (about 220 in OKLCH) at their old lightness, and the dark
  fills share a chroma of about 0.12 to 0.13; carbs, protein, and fat still run dark to
  light. Light is unchanged apart from the track.
- A `--track` token for the empty part of bars and rings (`ProgressBar`, the week strip's
  ring, and from the code review the goal line, which was on `divider`), since protein
  reached under 3 to 1 on `border`. Every fill on a track (kcal, protein, the text color
  past a target, and `muted`) is checked against it.
- One `prefers-contrast: more` block per theme, never changing the page, surface, raised,
  or track colors (from the code review: a changed track faded against the card), so the
  `theme-color` tags stay right. There, text reaches 7 to 1, graphics and
  control edges 4.5 to 1, outlines and dividers 3 to 1 (the user's choice, 2026-12-08).
- `src/ui/theme.node.test.ts` runs every check on the four token sets and fails on a track
  in `border`; `e2e/contrast.spec.ts` emulates increased contrast in both themes and runs
  axe on the log, progress, check-in, and weight screens.

## Phase 31 — Shared controls

**Status:** Done (2026-12-09). PRs 1 to 3 (0.66.0 to 0.68.0, #155 to #159) deployed
2026-12-08 and PR 4 (#161) merged the same day with no version bump; the user's iPhone check
of PRs 1 to 3 passed 2026-12-09, in both themes and at large text

**Goal:** kit pieces that look like what they do, for the later phases to build with.

**Scope:**
- **`SegmentedControl`:** one track with equal segments and a selected pill (Apple, Segmented
  controls). It's used for **Eaten**/**Left**, **Active**/**Archived**, the weight ranges,
  and the amount's unit choice, and still wraps at large text (decision 0061).
- **`SearchField`:** a magnifier icon, a placeholder, a clear button, and a label for screen
  readers. It's used in the picker, Foods, Recipes, and the ingredient picker.
- **Header actions:** **Add food** and **Add recipe** become a named **+** `IconLink`, since they open a screen.
- **Disclosures:** **How this was worked out** and **Show each day** use the kit
  `Disclosure`.
- **New pieces:** `Stepper` (−/+ beside a field), `Switch` (a checkbox with
  `role="switch"`, in a list row), and `ListRow` with a trailing value.

**Acceptance criteria:**
- [x] No native disclosure triangle and no visible label above a search field remain.
- [x] Each new piece has unit tests for its states, name, and 44-pixel target, and passes
  axe in both themes.
- [x] `npm run check:full` passes, and the user's iPhone check passes.

**Plan (approved 2026-12-08):** four PRs, from 0.66.0.
1. `SegmentedControl` as one track (0.66.0, decision 0070).
2. `SearchField` in the picker, Foods, Recipes, and the ingredient picker (0.67.0, decision
   0071).
3. **Add food** and **Add recipe** as a **+** `IconLink` (they open a screen), and the kit's
   `Disclosure` with a chevron in place of the native triangle, which the picker's sources
   note moves onto (0.68.0). A test allows `<details>` only in the kit.
4. `Stepper` (the screen works out each step), `SwitchRow`, and a trailing value on
   `ListRow` and `LinkRow`, with no version bump since no screen uses them yet. `axe-core`
   4.14.0 joins as a development dependency to run axe on every kit piece in the unit tests
   (the user's choice, 2026-12-08); contrast in both themes stays with the token tests,
   since jsdom can't measure color.

**PR 1 notes:** one outlined track with 2 pixels of padding; only the selected segment is
filled, as a pill (`--radius-segment`). Segments grow from `basis-0` with their text at least
`min-w-16`, so they're equal and wrap only once they don't fit; a `basis-20` made Chrome size
the track from the text and wrap **Eaten** and **Left** at normal text. From the code review:
the segments have no fixed `min-w-11` (it overrode the text's width, so they squeezed instead
of wrapping), the fieldset keeps its own minimum, and the large-text test fails when a
segment's text spills out of it. `layout` replaces the
track's layout for the weight ranges' grid, and `className` only places the control. The
amount's unit choice moved under the input, since three equal segments wrapped beside it.

**PR 2 notes:** `SearchField` has a magnifier, its label as the placeholder with a `<label>`
for screen readers only, and a 44-pixel **Clear search** button shown while there's text,
which empties the field and focuses it; the browser's own cancel button is hidden. At large
text (the field under 16rem) the placeholder was cut to "Search fc", so there the label shows
above the field and the placeholder goes transparent. `TextField` no longer takes
`type="search"`, and the theme test fails on `type="search"` outside the kit. The picker's
axe test now clears its search with the button.

**PR 3 notes:** **Add food** and **Add recipe** are a **+** `IconLink`, so Foods keeps a
one-row header at 200 percent text. The kit's `Disclosure` hides the native marker and draws
a leading chevron that turns down when open, tied to its own `<details>`, so a disclosure
inside an open one doesn't turn with it; the picker's browser test checks the turn. The picker's **Sources** note moved onto it at caption size, muted
instead of teal. A theme test fails on `<details` or `<summary` outside the kit. The progress
test that counted every `<path>` to prove no chart lines now counts only the chart's, since
the chevron is a path too.

**PR 4 notes:** `Stepper` puts − and + (`IconButton`s named by the screen) either side of a
decimal field, and at large text (under 16rem) the field takes its own row, since at 200
percent text it was cut to about 88 pixels. From the code review: a step button at its end
is `aria-disabled` and keeps focus (`IconButton`'s `keepFocus`), since a disabled button
dropped a keyboard user's focus to the page, and a row's value takes at most half the row. `SwitchRow` is a `<label>` row around a hidden
checkbox with `role="switch"`, named by its title through `aria-labelledby`: its first test
found the label around the row adding the detail to the name. Biome's `useAriaPropsForRole`
asks for `aria-checked` on the switch; a native checkbox supplies it, so the rule is ignored
there with that reason. `ListRow` and `LinkRow` take a `value`. `axe-core` 4.14.1 (the copy
`@axe-core/playwright` already installed) runs on every kit piece in
`src/ui/kit/axe.test.tsx` and found no violations in the existing pieces. No screen uses the
new pieces yet, so there's no version bump; they were checked by mounting them on Settings in
a local build, not committed, in both themes and at 200 percent text.

## Phase 32 — The log screen and moving between days

**Status:** Done (2026-12-09). PR 1 (the day title opens the date picker, and a **Today** pill,
0.69.0, decision 0074, #163), PR 2 (the week strip's dots and rings, 0.70.0, decision 0075,
#165), PR 3 (meal cards and **Day complete**, 0.71.0, decision 0076, #166), and the fix for
PR 1 (the date field over the title, 0.71.1, decision 0074 updated, #167) deployed
2026-12-09 and passed the user's iPhone check that day, after PR 1's first check found the
picker didn't open; PR 4 (Select mode's bar above the tab bar, 0.72.0, decision 0077, #169)
deployed 2026-12-09 and passed the user's iPhone check that day; and PR 5 (Foods and Recipes
in Settings, 0.73.0, decision 0078, #170) deployed 2026-12-09 and passed the user's iPhone
check that day

**Goal:** the log's day is easy to read, change, and return from, and its actions sit where
they're used.

**Scope:**
- **Day title:**
  - The dotted underline goes, and the title becomes "Today ⌄", a button with a chevron
    icon.
  - It opens the date picker, and a picked day loads at once, without **Show**.
  - A **Today** pill shows on any other day.
- **Week strip:** a dot under each logged day, and a ring only where the day has a target.
- **Meal cards:** **+** as a tonal accent button and **…** neutral; an empty meal offers a
  one-tap add row.
- **Select mode:** its actions move to a bar fixed at the bottom with the count, and **Done**
  moves to the header.
- **Day complete:** a `Switch` row.
- **Foods and Recipes:** move from the day menu to a **Library** group in Settings, with
  **Manage foods** in the picker. Their routes stay.

**Acceptance criteria:**
- [x] Any day is reachable in one picker step, and today in one tap from any day (the
  user's iPhone check, 2026-12-09).
- [x] Select mode's actions are visible while ticking rows anywhere on the page (browser
  test from 0.72.0, and the user's iPhone check, 2026-12-09).
- [x] `npm run check:full` passes, and the user's iPhone check passes, including the date
  picker in the installed app (each PR's full check, and the user's iPhone checks of 0.69.0
  to 0.73.0, 2026-12-09).

**Plan (approved 2026-12-09):** five PRs, from 0.68.0.
1. The day title as "Today" with a chevron, opening the native date picker through
   `showPicker()` on a hidden date input; a picked day loads at once. Where `showPicker()` is
   missing or throws, a kit `Sheet` holds the date field and **Show**. A **Today** pill sits
   in the header beside the day menu on any other day (0.69.0, decision 0074).
2. The week strip: a dot under each day with an entry (`WeekDay` gains `logged`, since a day
   of 0 kcal entries is still logged), and a ring only where the day has a target (0.70.0,
   decision 0075).
3. Meal cards: **+** as a tonal accent button on a new `--accent-tint` token, **…** neutral,
   an empty meal's one-tap **Add food** row, and **Day complete** as the kit's `SwitchRow`
   (0.71.0, decision 0076). The phase 25 fit test must still pass at 360 by 780.
4. Select mode: its count and actions in a bar fixed above the tab bar, and **Done** in the
   header in place of the day menu (0.72.0, decision 0077).
5. **Foods** and **Recipes** leave the day menu for a **Library** group at the top of
   Settings, with **Manage foods** at the foot of the picker's list. Their addresses stay;
   they belong to the Settings tab, and back goes to Settings (the user's choice,
   2026-12-09; 0.73.0, decision 0078).

**PR 1 notes:** the hidden date input sits under the title, `aria-hidden` and out of the tab
order, uncontrolled, and set to the day shown each time the picker opens. A day loads on the
browser's `change`, not React's `onChange`, which runs on every `input` event (from the code
review: a turn of an iOS wheel or an arrow in Chrome's calendar would load a day). The
chevron stays with the title's last word, and at very large text (the row under 12rem) the
title takes a row of its own above the chevrons, since "Wednesday," didn't fit between them
at 200 percent; the large-text test now opens a Wednesday with **Today** in the header.
Unverified until the iPhone check: that `showPicker()` opens the picker in the installed app
(the sheet shows only where it's missing or throws), and that iOS fires `change` only on a
pick.

**PR 1 fix (0.71.1):** the iPhone check of 0.69.0 failed: `showPicker()` from the button opened
nothing in the installed app and didn't throw, so the sheet never showed. A transparent date
field now lies over the title (`absolute inset-0`, `text-body` so the iPhone doesn't zoom),
named "*day*, pick a day", and a touch reaches it, which iOS answers with its own picker. A
mouse click, Enter, or Space also calls `showPicker()` for desktop browsers, which open it only
from the field's icon; a touch doesn't, so the picker can't open twice. The heading is plain
text, and the fallback sheet, its strings, and the log screen's `picking` state are gone. From
the code review: the field is remounted per day (`key`) and goes back to the day shown after a
cleared or out-of-range pick; its `change` listener is attached by its ref callback as it
mounts (the full check's browser run once filled the old day's field as its screen was
replaced, so the week strip's test now waits for the new day's field); keys that would edit it
do nothing; a swipe may start on it (`data-swipe-through` in `useSwipe`); and its ring around
the title follows keyboard focus only (`data-ring`).

**PR 2 notes:** a day is logged on the habit calendars' rule (decision 0037): an entry of any
kcal, or the day marked complete, so `WeekDay` takes `logged` from `progressDays`. The dot is
4 pixels in the kcal ink and replaces the gap above it, so the strip grows by 4 pixels; a
6-pixel dot made phase 25's first-screen fit fail by 3 pixels. Each day's link adds
", logged" to its name, since the dot is hidden from screen readers. A day without a target
keeps an empty ring's room so the numbers stay in line. Before the first check-in the strip
has no room for rings at all (`weekSummary` returns `rings`); from the code review, deciding
that per week made the strip jump about 38 pixels on a swipe back past the first check-in.
The large-text test checks each ring or room, number, and dot against the others.

**PR 3 notes:** `--accent-tint` (`#cceae5` light, `#173b38` dark, the same with increased
contrast) fills `IconButton`'s `look="tonal"`; the accent on it is at least 4.29 to 1, and
7.43 to 1 with increased contrast. `Menu`'s `tone="neutral"` draws a meal's **…** muted, while
the day menu stays teal. An empty meal's "Nothing logged yet." became an **Add food** row named
"Add food to *meal*", hidden in select mode like the **+**; meals with food have none.
**Day complete** is the kit's `SwitchRow`. Browser tests turn it on by tapping its title,
since `check()` times out on the visually hidden checkbox. The phase 25 first-screen fit is
unaffected, since the first meal in it has food; on an empty day Breakfast and Lunch, each with
its row, still show above the fold at 360 by 780. From the code review: the add row hands the
picker the meal's **+** (`IconButton` takes a `ref`) to get focus back, since the row goes
once the meal has food and focus fell to the page; a browser test checks it. The row's
divider spans the card's content like a list's. The switch row dims while its local write
runs, as the checkbox's box did; left as is, since the write takes milliseconds and browser
tests wait on it.

**PR 4 notes:** the bar is `position: sticky` at the tab bar's top (the user's choice over
`fixed`), last on the screen, so at the page's end it sits under **Day complete** and covers
nothing; `FormActions` and it share `aboveTabBar`. It sticks only while it takes at most a
third of the window (a `ResizeObserver`): at 200% text it took about 90% of a 360 by 780
screen, so there it waits at the page's end, as in both browser projects. Its actions sit two
by two. **Make a recipe** is no longer disabled for a quick add or a recipe: a tap says why in
the bar (the user's choice), since the note that used to appear on the first such tick grew the
bar over the row just ticked, which failed the new browser test now and then. The note goes
once only foods are ticked; Remove's errors stay until the next try. **Done** replaces
**Today** and **Day options** in the header; focus moves to **Done** on **Select** and back to
**Day options** on **Done** (`Menu` takes a `ref`). From the code review: an action that ends
selecting leaves focus alone, since focusing the header scrolled a long day to its top; a
note tied to the count hid Remove's "changed on another device" as the count dropped; and the
chevrons and week strip still end selecting by leaving the day, as before. The browser test ticks one entry in each meal, checking the bar stays in view and
`check()` finds each box uncovered, then scrolls to the end and checks the last card sits
above the bar; a row's lower edge can still pass under the bar, as under the tab bar. The
gallery gains `log-select-text-200`. Left as before: selecting that ends through a dialog
leaves focus on the page, since the dialog returns it to a button that's gone.

**PR 5 notes:** Settings opens with a **Library** heading over **Foods** and **Recipes**, then
the sections as before. The food screens keep their `#/log/…` addresses but their routes' tab
is `settings`, so the tab bar marks Settings and the lists' back reads **Back to settings**.
**Day options** keeps **Select** and **Copy a day from…**. The picker's list ends with **Manage
foods** (a quiet link, its text in line with the rows), hidden while the plate holds items.
Browser tests reach the lists through `openSettingsSection`. The scroll-memory test now goes
Settings, Foods, and back; it failed 5 times in 8 until it waited two frames after scrolling,
since the scroll event that saves a position comes on the next frame and the test changed the
address within the same one; a reader can't, and the app restored Settings once it waited.
From the code review: the day menu's test now checks it holds exactly **Select** and **Copy a
day from…**; back from **Manage foods** goes to Settings, as chosen, and a picker search isn't
carried to Foods (both in decision 0078's consequences, left for the iPhone check).

## Phase 33 — Adding food

**Status:** Done (2026-12-09): deployed in 0.74.0 to 0.76.0 (#172, #173, and #175), and each
PR passed the user's iPhone check that day. Decisions 0079 and 0080.

**Goal:** fewer steps from opening the picker to a logged amount.

**Scope:**
- **The picker's title:** "Add to Dinner ⌄" switches the meal without closing the sheet.
- **The amount sheet:** a `Stepper` beside the amount, stepping by 0.5 servings or by a gram
  step suited to the unit.
- **Quick add:** kcal with protein, and carbs with fat, as paired fields; "Optional" as a
  hint, not part of the label.

**Acceptance criteria:**
- [x] The meal can change without leaving the picker (PR 1, checked on the user's iPhone
  2026-12-09).
- [x] An amount can change in steps without the keyboard (PR 2, checked on the user's iPhone
  2026-12-09).
- [x] `npm run check:full` passes, and the user's iPhone check passes (0.76.0, 2026-12-09).

**Plan (approved 2026-12-09):** three PRs, one after another, from 0.73.0.
1. **The picker's title switches the meal** (0.74.0, decision 0079): the kit's `Menu` as the
   title, with the four meals and the current one marked.
2. **A stepper on the amount** (0.75.0, decision 0080): `AmountFields` uses the kit's
   `Stepper` in the amount step, the plate's amount, and the entry dialog. The step and the
   next value come from `src/domain/`, test first: 0.5 servings, 10 g or ml, 0.5 oz or fl oz,
   snapping to the step's grid; − stops at one step and + at the servings limit.
3. **Paired fields in quick add** (0.76.0): kcal with protein and carbs with fat in the kit's
   `FieldRow`, with "Optional" as the hint of carbs and fat.

**PR 1 notes:** `Sheet` takes `titleMenu` (a hint and the choices) and puts the `Menu`'s
button inside its heading, which still names the dialog, so every browser test that finds
the picker by "Add to …" is unchanged. `Menu` gains `text` (shown with a chevron that turns
while open), `hint` (the button's description, **Change meal**), `align="start"` (the panel
lined up with the button's left edge, since the title sits at the header's start), and
`wrap` (places the button, here inside the `h2`, with the panel outside it); `MenuButton`
gains `current`. Escape with the menu open is cancelled at the keydown, so the sheet stays
open; the browser test checks that in Chromium. The picker's meal is state in
`screens.tsx`'s `Picker`, so every log callback uses the meal chosen. At large text the title
wraps instead of truncating (200% showed "Add to …" before the change); in the amount step it
takes three lines beside the back chevron. Browser tests pick a meal with `exact: true`,
since "Dinner" also matches the title "Add to Dinner". The gallery gains
`log-picker-meals`. From `/code-review`: a menu's panel had `min-w-56`, 448 pixels at 200%
text, which ran off a 360-pixel screen (the title's to the right, hiding the current meal's
check; the day and meal menus' to the left, since phase 25). Its minimum and maximum widths
now stop at `100vw - 1rem` (CSS lets a minimum win over a maximum, so both are capped), and
`placeBy` moves it in to stay 8 pixels clear; `e2e/text-size.spec.ts` measures the open
panels, since `layoutProblems` leaves fixed layers out. The sheet's close request (Android's
back) closes an open menu inside it first, through a click on the menu's layer. A text menu
is named by its text, with no `aria-label`, and `Menu`'s props make `label` and `tone` belong
to the … button only.

**PR 2 notes:** `src/domain/step.ts` (test first, with fast-check properties) gives the step
for a unit and the marks above and below an amount on its grid; a float's error of 1e-9 of a
step from a mark counts as on it, so 60 g shown from 1.5 servings steps to 70 g. `AmountFields`
works out − and + from the typed text: − is off when `stepDown` gives null, + when the next
amount's servings don't parse (past 1,000) or `entryFits` refuses them. The kit's `Stepper`
gains `autoFocus`, with the same justified Biome suppression as `TextField`. The hint moves
over the field and the error under it, before the unit choice; the layout unit test now
checks that order. A browser test steps a weighed food by 10 g in the picker and the entry
dialog, with axe in the amount step. The gallery's amount, entry, and large-text shots show
the stepper; at 200% text its − and + sit on a row under the field (decision 0061). From
`/code-review`: in a serving over 2,000 g or ml, − could step to an amount under the 0.01
servings an entry stores, and + couldn't start from an empty field. Both now check the amount
logs, and + starts from the least amount that does (`amountInUnit(0.01, …)`). Text that
doesn't read as an amount turns both off rather than being replaced. The tests check the
1,000-servings limit with nutrients light enough that kcal isn't what stops it, and check
the oz and fl oz values. Recorded in decision 0080 and left as it was: a stepped weight
reopens rounded through two-decimal servings (decision 0050).

**PR 3 notes:** `QuickAddPanel` puts kcal with protein and carbs with fat in two kit
`FieldRow`s, each field `inRow`; at 200% text they stack (the gallery gains
`log-picker-quick-add-text-200`, scrolled to carbs and fat). Carbs and fat are labelled
"Carbs (g)" and "Fat (g)", with `log.quickAdd.optional` ("Optional") as their hint, which
screen readers announce as the description. The form's gap went from `gap-3` to `gap-4`, as
in the food form, so the space between rows matches the space inside a stacked row. A unit
test checks the two pairs (the smallest element holding both fields holds no other), the
hint, and logging with carbs and fat filled. Left as it was, from `/code-review`: in a
`FieldRow` where neither field has a hint, the empty hint row keeps its two 4-pixel gaps,
so kcal's label sits 8 pixels above its input against Name's 4; the food form has the same.

## Phase 34 — Weight

**Status:** Done (2026-12-09). PRs 1 to 3 (0.77.0 to 0.79.0, decisions 0081 and 0082, #177,
#180, and #182) deployed 2026-12-09, and each passed the user's iPhone check that day.

**Goal:** the daily weigh-in takes one tap to start, from the top of the screen.

**Scope:**
- **Weigh-in sheet:**
  - A header **+**, and a "Today's weigh-in" card when today has none, open a sheet with the
    weight (decimal keypad), a date row, and **Save**.
  - The inline form leaves the page; its logic is reused.
- **Chart:** a one-line readout, and the ranges on the one-track `SegmentedControl`.
- **Weigh-ins by month:** list rows with a chevron, in place of underlined dates.

**Acceptance criteria:**
- [x] Weighing in starts from the first screen without scrolling (PR 1, checked on the
  user's iPhone 2026-12-09).
- [x] `npm run check:full` passes, and the user's iPhone check passes (each PR, 2026-12-09).

**Plan (approved 2026-12-09):** three PRs, one after another, from 0.76.0. The scope's range
item was already met: the ranges have used the one-track `SegmentedControl` since phase 31.
1. **The weigh-in sheet** (0.77.0, decision 0081): a header **+** and a "Today's weigh-in"
   card while today has none open a kit `Sheet` with the weight, a day row, and **Save**; the
   inline form leaves the page.
2. **Weigh-ins as list rows, and editing in the same sheet** (0.78.0, decision 0082): each
   month's table becomes rows (day, weight, trend, chevron); a row opens the sheet in edit
   mode with **Remove**, and the edit dialog (`EditWeighIn`, on `Modal`) is deleted. Approved
   by the user as an addition to the written scope.
3. **The chart's readout on one line** (0.79.0, no decision record): "Wed, Dec 9 · 77 kg ·
   trend 77.8 kg" on screen, the full sentence for screen readers; a browser test checks one
   line at 360 pixels in kg and lb, dropping the weekday if lb doesn't fit.

**PR 1 notes:** the shell gives the weight route the header slot the log has, and
`WeightView` puts an `IconButton` with the new `plain` look (the accent alone, like
`IconLink`) in it through `HeaderAction`. The card is a kit `Card` with a `CardHeader` and a
primary **Weigh in**; the + and the card's button share that name, so unit tests take the
first (the +) and browser tests look in the `banner`. `WeighInForm` now renders the `Sheet`:
the weight field, the kit's new `DisclosureRow` for the day (named by its text, "Day Today",
since axe's label-content-name-mismatch refused an `aria-label` of "Day: Today"), the
replaces note, the failed alert, and **Save** right under them, not in the footer, since the
iPhone's decimal keypad has no return key and covers the bottom. React's `autoFocus` runs
while the sheet's dialog is still shut, so the form focuses its field in its own effect, which
runs after the `Sheet`'s `showModal`. From `/code-review`: a save from the card took the card,
the sheet's opener, away, leaving focus on the page, so the card passes the + as the opener;
a save still running when **Close** was tapped could close a sheet opened again or fail
silently, so **Close** and Escape wait while it runs; and the leave check stays, since browser
back can still leave the screen under the sheet. Tests: unit tests for the card, both ways in,
the + getting focus after a save from the card, **Close** waiting for a save, and **Close**
discarding; `DisclosureRow` in the kit and axe tests; a shell test for the weight slot; a
browser test that the card and + are in the viewport on the phone (the criterion), with focus,
the leave check, and Close; axe on the sheet with an error; the sheet in `e2e/text-size.spec.ts`'s
every-size sweep with its day field open. `weighInThroughSheet` in `e2e/helpers.ts` replaces
each spec's inline weigh-in. The gallery gains `weight-sheet` and `weight-sheet-text-200`;
`weight-day` and `weight-saved-toast` go through the sheet. The gallery's history has today's
weigh-in, so no shot shows the card.

**PR 2 notes:** each month's `<ul>` (named by the month, as the table was) holds kit
`ListRow`s with the new `chevron`: the day as the title, and as the value the weight in ink
over "Trend 77.8 kg" in muted caption text, so the row's name reads day, weight, trend. A
weigh-in's row opens `WeighInForm` with the new `editing` prop: the title "Weigh-in for
<day>", the weight filled in (`shown()` moved in from `EditWeighIn`) and focused, no day row
and no replaces note, **Save**, and **Remove** (danger tone) under it. An unchanged weight
saves nothing and shows no toast; a changed one shows **Saved.**, as adding does. **Close**
and Escape wait while a save or remove runs. `ListRow`'s `onClick` now gets the event, so the
row's button is the sheet's opener and gets focus back. A remove takes that row away, so
`WeightView` sets a flag and moves focus to the header's **+** in an effect once the sheet is
shut; React runs the sheet's cleanup, which focuses the opener, before that effect.
`EditWeighIn` and the strings `edit`, `cancel`, `date`, and `trendColumn` are gone. At 200%
text the rows squeezed the day into three lines, so `ListRow` gained an opt-in `stack`: under
18rem of row width the value moves under the title, left aligned. Tests: unit tests for the
rows' names, editing with focus back on the row, an out-of-range edit, a failed remove, Close
from an edit, and focus on the + after a remove; `chevron` in the kit and axe tests; a browser
test that a row opens the sheet with its weight focused, Close gives focus back, and
**Remove** removes it with focus on the +, with axe; the axe tests' edit step through the
sheet; and in `e2e/text-size.spec.ts`, a row's weight under its day at 32 pixels (checked to
fail without `stack`). The gallery's `weight` and `weight-text-200` show the rows. From
`/code-review`: an edit's day is checked against the later of today and the day itself, since
a day error has no field to show in while editing (the device's day can move back, as after a
time zone change); the unchanged check trims the text, so an added space doesn't save a
rounded pound weight; the sheet reads the weigh-in as stored on each render, so a change
synced from another device shows, and closes with focus on the **+** if it's removed
elsewhere, rather than saving it back; `stack`'s container is the button, not the `<li>`,
which also holds any trailing control; and the large-text check fails when it can't find the
day or the weight.

**PR 3 notes:** the line over the chart is `strings.weight.readoutLine`, "Wed, Dec 9 · 77 kg ·
trend 77.8 kg", or "Wed, Dec 9 · trend 77.8 kg" on a day without a weigh-in; the slider's
`aria-valuetext` keeps the sentence from `readout`. The unseen holders that keep the chart
from moving during a drag are now the longest short lines. The weekday stays in both units:
the browser test (desktop project at a 360-pixel window, the units user, Wednesday, May 31,
2000, before any day the switch test writes, and 188.8 in lb and kg) finds one line, and it found two at 300 pixels, so the
plan's fallback of dropping the weekday wasn't needed. At 200% text the line wraps, as the
sentence did. The units tests now run one at a time (`mode: 'default'`), since both change
the units user's profile. From `/code-review`: the test's day moved into 2000 so a row left
by a failed switch test can't move its trend; the unit test reads only the shown line, not
the holders, and fails if the line ignores the slider; and the shown line's variable no
longer shares its name with the holders' callbacks. Left as it was: the holders pick the
longest line by characters, not width, so at large text a narrower-lettered line could
still wrap more and move the chart during a drag.

## Phase 35 — Plan, the guided check-in, and Progress

**Status:** Done (2026-12-10). PRs 1 to 5 (0.80.0 to 0.84.0, decisions 0083 to 0085, #185,
#187, #189, #192, and #194) deployed 2026-12-09 and 2026-12-10, and each passed the user's
iPhone check; VoiceOver on the guided steps passed in PR 3's check.

**Goal:** the weekly check-in is announced when due and walks through its result one step
at a time.

**Scope:**
- **Tab:**
  - **Check-in** becomes **Plan**, with a badge, named for screen readers, while a check-in is
    due.
  - The route becomes `plan`, and the old route redirects.
- **Plan overview:** cards for the targets, maintenance, and goal progress, with one title.
- **Guided check-in:**
  - A sheet in four steps (your week, the new estimate, the new targets by day, **Save**),
    with progress dots and **Back**.
  - It reuses `src/domain/checkin.ts` with no calculation change.
- **Progress:** the "Last 30 days" summary and chart become one card.
- **Export reminder:** moves to Settings, **Your data**.

**Acceptance criteria:**
- [x] A due check-in shows a badge on its tab, and saving it clears the badge (PR 1, checked
  on the user's iPhone 2026-12-09).
- [x] The check-in's numbers match today's check-in for the same data (unit tests; PR 3).
- [x] `npm run check:full` passes, and the user's iPhone check passes, including VoiceOver on
  the steps (PRs 1 to 5, the last checked 2026-12-10).

**Plan (approved 2026-12-09):** five PRs, one after another, from 0.79.0. No schema change
and no calculation change; the guided check-in reuses `src/domain/checkin.ts` as it is. Each
PR: screenshots before and after, `/code-review`, `db:reset` and `check:full`, the user's
approval to push, the deploy, and the user's iPhone check.
1. **The Plan tab** (0.80.0, decision 0083): **Check-in** becomes **Plan** in the tab, the
   header, and the strings. The route becomes `#/plan`, and `#/checkin` opens Plan with the
   address replaced. While a check-in is due, the tab's icon shows a dot and its name is
   "Plan, check-in due"; saving clears it. The shell works out "due" from the latest
   check-in's date (`isCheckinDue`), not the whole check-in. The badge also shows while a
   due check-in is blocked (no weigh-in or an incomplete profile), and Plan says what's
   missing (the user's choice). Tests: route and redirect unit tests; the badge shown when
   due and cleared after a save (the first criterion); a browser test of the badge and its
   name, with axe.
2. **The Plan overview** (0.81.0): one title (the header's **Plan**; the repeated "Weekly
   check-in" heading goes), then cards for **Daily targets**, **Maintenance estimate** (with
   "How this was worked out"), and **Goal** progress, and the last and next check-in dates.
   While due, a card at the top says the check-in is ready, still showing the inline summary
   and **Save** until PR 3; a blocked check-in says what's missing and links to it, as now.
   Tests: each card and each state (not due, due, blocked, skipped week).
3. **The guided check-in** (0.82.0, decision 0084): **Start check-in** opens a kit `Sheet` in
   four steps: **Your week** (the trend change, average intake, and complete days counted),
   **The new estimate** (maintenance and its change), **The new targets by day** (kcal and
   protein, the targets by day, the goal line), and **Save** (a short summary with **Save**).
   A skipped week says why, then shows the unchanged targets with **Save**. Progress dots
   read as "Step 2 of 4"; **Back** is in the sheet's header and **Next** in its footer; on
   each step, focus moves to the step's heading so VoiceOver reads it. Tests: each step's
   numbers equal the domain's output, and what the summary shows, for the same synthetic
   data (the second criterion); a browser test walks the steps to **Save** and checks the
   badge goes, with axe on each step and the sheet in the large-text sweep.
4. **Progress** (0.83.0): the "Last 30 days" summary and chart become one card.
5. **The backup reminder in Settings** (0.84.0, decision 0085): the note leaves Plan. While a
   backup is due, the Settings list's **Your data** row's detail says so (for example "Not
   exported yet") in place of "Export and import", and the **Your data** screen shows the
   full note above **Export data** (the user's choice of both places). Unit and browser
   tests for both.

**PR 1 notes:** `tabs` in `src/ui/routes.ts` has `plan` in place of `checkin`, and the route
is `{ tab: 'plan', screen: 'plan' }`. `movedHash` maps a bare `#/checkin` to `#/plan`
(a `Map`, so `#/constructor` maps to nothing), `parseRoute` opens Plan for it, and `useRoute`
replaces the address with `history.replaceState` when it first reads it and on each
`hashchange`. The shell takes `planScreen` and `checkinDue`; `SignedIn` fills `checkinDue`
from `useCheckinDue(useToday())`, which runs `checkinDue` in `src/data/checkins.ts`: false
until `sync_state` has a `lastPullAt` for `checkins` (from `/code-review`: a new device
otherwise said "due" before its first pull), then `isCheckinDue` on the latest readable
check-in's date. The hook catches a failed read as false (from `/code-review`: the shell sits
above every screen's error boundary). The dot is the kit's new `BadgeDot`, since
`theme.node.test.ts` keeps `bg-accent` in the kit, and while due the link's `aria-label` is
`strings.planDue` ("Plan, check-in due"): a visually hidden suffix read as "Plan , check-in
due" in Chrome, since the link's children are flex items. `strings.tabs.checkin` became `plan`, the log's link
reads "Go to Plan" (`strings.targets.goToPlan`), and the trimmed-days note says "Plan shows
each day". The check-in screen itself is unchanged, its "Weekly check-in" heading included,
until PR 2. Tests: route, redirect, and `movedHash` unit tests; `checkinDue` before the first
pull, due before the first check-in and cleared by a save, due again after 7 days, and equal
to `checkinState`'s `due` for a blocked check-in; shell tests for the badge's name and dot,
none when not due, and the old address replaced on load and on `hashchange`; `BadgeDot` in the
kit tests; browser tests of the badge's name and dot before a save and gone after (the first
criterion), the badge on Settings, and `#/checkin` landing on `#/plan` with Plan current, with
axe. The gallery writes new history for each theme, so both start with the check-in due, and
gains `plan-due-first-screen`; `checkin` shots are now `plan`.

**PR 2 notes:** `CheckinView` loses its "Weekly check-in" heading (`strings.checkin.title`),
so the header's **Plan** is the screen's one title. Not due, the last and next check-in dates
are a muted line at the top, then `CheckinSummary`'s parts as kit `Card` sections, each named
by a `CardHeader` at level 2: **Daily targets**, **Maintenance estimate** (with "How this was
worked out" inside), **Goal**, and **By day** when the profile has higher-calorie days. While
due, a "Your check-in is ready" card comes first (`readyTitle` and `readyBody` in place of
`due`), then the same cards and **Save check-in** under them, until PR 3's sheet. A blocked
check-in is one "Your check-in is due" card (`blockedTitle`) with what's missing and its link.
A skipped week's note stays a card above the targets, with no estimate or goal card. The
export reminder stays under the cards until PR 5. Tests: unit tests of the cards in order and
named by their headings for each state (not due, due, blocked by either reason, skipped week,
and with higher-calorie days), and no "Weekly check-in" heading. The browser tests that
waited for that heading wait for Plan's first card (`/^(Daily targets|Your check-in is)/`,
with `.first()`, since a due check-in has both; from `/code-review`, the contrast test lacked
it). The gallery's Plan shots change; no other screen does.

**PR 3 notes:** `GuidedCheckin` renders the kit `Sheet` ("Weekly check-in") with the check-in
copied when **Start check-in** was tapped (`stepsFor`: four steps, or `week` and `save` for a
skipped week). What Plan's cards and the steps both show moved from `CheckinSummary` into
`parts.tsx` (`TargetNumbers`, `ChangeLabel`, `howEstimated`, `GoalProgress`, `WeekByDay`, and
`weightChange`, one rule for a change that rounds to zero). Each step is a `section` named by
its `h3`, which takes focus on opening and on each change of step, in `GuidedCheckin`'s own
effect so it runs after the sheet's `showModal`. The footer has the dots (`aria-hidden`) with
a visually hidden "Step 2 of 4", and **Next**, or **Save check-in** on the last step; `SheetBack`
puts **Back** in the header from step 2. While due, Plan shows the ready card with **Start**,
then the latest check-in's date (no next date) and cards; `CheckinState` gains
`latestGoalStart` so those cards keep their own goal start while a check-in with a changed goal
is ready. After a save, focus goes to the "Last check-in" line, through a state flag so it runs
even when the saved row ends the due state before the save resolves. From `/code-review`:
**Next** and **Save** are keyed, since a quick second tap on **Next** landed on the reused
button and saved; the sheet closes once its check-in isn't the due one, as when another device
saved it, so a save can't write over a newer row; and leaving the save step clears a failed
save's alert. Left as is: **Close** looks active while a save runs and waits for it, as the
weigh-in sheet does. Tests: the second criterion with `runCheckin` on synthetic data, each
step's numbers formatted from its output, and the save step's targets equal to Plan's targets
card for the same check-in; Back, a skipped week's two steps, a failed save, Close, a changed
outcome while open, the double tap, the sheet closing when no longer due, the alert cleared,
and focus after a save in both orders; `latestGoalStart` in `checkinState`. Browser tests walk
the sheet in all three check-in flows with focus and axe on each step (`saveThroughSheet`), and
the large-text sweep checks each step for the layout user, whose check-in is always due. The
gallery saves through the sheet and gains `plan-checkin-step-1` to `-4`. Seen in the gallery,
not changed: an adaptive first check-in is labelled "First estimate" while its text says it
came from intake, on Plan's card too.

**PR 4 notes:** `IntakeView` is one kit `Card` section labelled "Last 30 days" with a
`CardHeader` at level 2, as **This week** is: the average and comparison lines, then the chart
and **Show each day** under a `border-divider` rule. The average stays a bold body line, not the
header's caption, since the comparison lines sit under it. An empty month is the same card with
its header and the empty line. No string or calculation change; **Habits** keeps its own heading
over two cards. Tests: the card holds the heading, summary, chart, and **Show each day**, with
no card nested in it, loaded and empty; the browser test checks the heading inside the region.
From `/code-review`: the unit test checks the region's name against its heading's text. Only the
gallery's `progress` shots change.

**PR 5 notes:** Plan no longer shows the export reminder. `SignedIn` reads it with
`useBackupDue(today)` and passes it to the shell as `backupDue`; while it's set, the Settings
list's **Your data** row reads "Not exported yet" (`exportReminder.rowNever`) or "Last exported"
and the date (`rowStale`) in place of "Export and import". `ExportReminder` moved to
`src/ui/backup/` and lost its link: on the **Your data** screen it's a card above **Export
data**, in place of the last-export line, from `useExportReminder(today)`. The rule
(`src/domain/backup.ts`) is unchanged; its comment still says the check-in screen reminds you,
since a comment-only change there needs a test change (`guard-bash.sh`). From `/code-review`:
the screen shows neither line nor note until the reminder loads, so the line can't show and
then give way; the shell's hook catches a failed read but the screen's doesn't, so its error
boundary still offers a retry; and the comment and import grouping fixes. Left as is: the
shell's live query reruns on each log or weight write, as `useCheckinDue` does, and
`firstDataDay` stops at the first live row in date order. Tests: the row's detail for each
state; the note above **Export data** for each kind, none while loading, and the last-export
line alone when none is due; a browser test with 40-day-old data on a new device (no reminder on
Plan, the row, the note above **Export data**, and both gone after an export), with axe in both
themes. Gallery: Plan loses the note, and the Settings list and **Your data** shots change.

## Phase 36 — Settings

**Status:** Done (2026-12-11). Plan approved 2026-12-10. PRs 1 to 5 (0.85.0 to 0.89.0,
decisions 0086 to 0089, #196, #199, #201, #203, and #205) are deployed, and each passed the
user's iPhone check (PRs 1 to 3 on 2026-12-10, PRs 4 and 5 on 2026-12-11).

**Goal:** settings read as grouped lists with their values in view, and hold the library and
the credits.

**Scope:**
- **Grouped lists:**
  - **Profile** and **Goal and targets** show their values on the trailing side.
  - Units and the goal type use segmented controls.
- **Higher-calorie days:** seven weekday chips in one row.
- **Sync:** the status shows in its Settings row; the screen opens only for problems.
- **New groups:** **About** (version, the USDA, CoFID, and
  Open Food Facts credits with their licences, and privacy). The picker's **Sources** note
  links to **About**.

**Acceptance criteria:**
- [x] Every setting's current value is visible from the Settings list or its section without
  opening a field.
- [x] The data-source credits are reachable from Settings.
- [x] `npm run check:full` passes, and the user's iPhone check passes.

**Plan (approved 2026-12-10):** five PRs, one after another, from 0.84.0. No schema change.
Each PR: screenshots before and after, `/code-review`, `db:reset` and `check:full`, the user's
approval to push, the deploy, and the user's iPhone check.
1. **Segmented controls** (0.85.0): the Units screen's radios and the goal type (lose, keep, or
   gain) become the kit `SegmentedControl`. Tests: the choice, saving, and errors, with axe.
2. **Higher-calorie days** (0.86.0, decision 0086): the seven weekday checkboxes become seven chips in one
   row, each a toggle read as "Saturday, on", that shorten to short names and then one letter
   at large text and wrap rather than overflow.
3. **Settings as grouped lists with values** (0.87.0, decision 0087): groups **Library**
   (Foods, Recipes), **Your plan** (Profile, Goal and targets, Higher-calorie days), **App**
   (Units, Sync, Your data, About), and **Account**. Each row shows its current value on the
   trailing side where it has one, from this device's copy of the profile, so it works
   offline. The section screens stay forms (the user's choice of option A over lists that open
   a sheet per value).
4. **Sync in its row** (0.88.0, decision 0088): the row shows the status ("Synced 5 minutes
   ago", "3 waiting", "Offline") and opens the Sync screen only while there's a problem
   (refused changes, an unreadable outbox, or signed out); otherwise it's a plain row.
   `#/settings/sync` still works.
5. **About** (0.89.0, decision 0089): `#/settings/about` with the version, the USDA FoodData
   Central (CC0 1.0), CoFID 2021 (Open Government Licence v3.0), and Open Food Facts (ODbL)
   credits with their licences, and a short factual privacy note (the user's choice): where data
   is stored, no analytics or tracking, only a scanned barcode sent to Open Food Facts, and
   export and deletion in Settings, each claim checked against the code. It isn't a legal
   privacy policy. The picker's **Sources** note links to **About**.

**PR 1 notes:** the kit `SegmentedControl` gains `showLegend` (the legend over the track, as
`ChoiceGroup` draws it) and `hint` (a caption under it that describes the group); without them
it's as before. The Units screen is one segmented control with the hidden "Units" legend, and
a failed change still goes back with its alert. The goal is a segmented control with "Goal" and
its hint in view; each segment shows a short word (`goalShort`: Lose, Keep, Gain) inside its
spoken name ("Lose weight", "Keep my weight", "Gain weight"), as the weight ranges do. Tests:
the kit's legend and hint, an axe case, the Units and goal controls as segments; the goal tests
find radios by name, since a label's text now holds both words. Browser tests pick a segment
through `pickSegment` in `e2e/helpers.ts`, which taps its label, since `check()` times out on a
visually hidden radio. The gallery's Units and Goal shots change; the screenshot script's
history depends on the time of day, so other shots taken in the evening differ too. From
`/code-review`: `e2e/session.spec.ts` still checked the Units radios (fixed with
`pickSegment`); `SegmentedControl` gains `error`, an alert under the track that also describes
the group, which Units uses for a change that didn't take; `hint` is drawn only with
`showLegend`; a duplicate check and a comment's wording.

**PR 2 notes:** the kit gains `ChipGroup`, toggles under a legend and hint drawn as chips,
each a visually hidden checkbox with `role="switch"` as in `SwitchRow`, so a chip reads as
"Saturday, on" (unverified with VoiceOver until the iPhone check). Decision 0086 records the
sizes, names, and wrapping, so PRs 3 to 5 take 0087 to 0089. Each chip shows the short name,
the full name where the row is at least 36rem, and one letter where it's under 18rem, the
point where seven short names stop fitting inside their borders (the week strip's 16rem was too
tight for bordered chips at 19-pixel text). Chips are at least 44 pixels wide with a 2-pixel
gap, fixed in pixels, so seven fit a 320-pixel row. The page's padding grows with the text, so
from a 21-pixel root the row is under 320 pixels; the grid then turns to four columns (Monday to
Thursday, then Friday to Sunday) with short names again, rather than leaving Sunday alone on a
row. The form keeps its six-day limit (the seventh chip is disabled) and everything under the
days. Tests: the kit's group, names, widths' classes, toggling by tap and keyboard, the disabled
chip, and an axe case; the form's tests find days by role `switch`; browser tests set a chip
through `setChip` in `e2e/helpers.ts`, which taps its label; the large-text sweep in
`e2e/text-size.spec.ts` gains the higher-calorie days screen. Checked at 360 pixels in both
themes with six days on, and at roots from 17 to 32 pixels. From `/code-review`: a focused "on" chip's
outline was the chip's text color and vanished on the page, so it's the accent with an offset,
as in `SwitchRow` (`SegmentedControl`'s selected segment has the same gap, left for later); a
helper comment in the wrong place; and the decision record above.

**PR 3 notes:** the Settings list is four groups after the Library, each a region named by
its heading: **Your plan** (Profile, Goal and targets, Higher-calorie days), **App** (Units,
Sync, Your data), and **Account**. The plan rows and Units show a value in place of their
description (decision 0087), from `settingsValues` in `src/ui/profile/summary.ts`: height and
activity or "Incomplete", the goal and its rate or weight to keep, "Off", up to three short day
names, or a count, and "kg" or "lb". `useLocalProfile` in `src/data/profileHooks.ts` reads only
this device's copy, so the values show offline; without one, the rows keep their descriptions,
and a failed read counts as none, since the shell is above the screens' error boundaries.
`LinkRow` gains `stack`, as `ListRow`'s, so at large text a value moves under its title. Tests:
`summary.test.ts` (each value, written first), the shell's groups and values, `LinkRow`'s
stack, and the browser test that saves higher-calorie days now finds the day's short name on
the Settings row. Checked at 360 pixels in both themes and at 200% text. From `/code-review`: a rate
under 0.05 lb a week read as "Lose 0 lb", so it shows two decimals of the stored rate; a test
that every section has a row, since the groups list them by hand; the days come from the
domain's new `higherWeekdays`, not a second copy of the bit order; `LinkRow` without `stack`
keeps its old layout (the wrapper is `display: contents`); and the decision's pound example.

**PR 4 notes:** Sync's row shows its status on the trailing side (decision 0088), from
`SyncRow` in `src/ui/SyncRow.tsx`, which the signed-in app passes to the shell as `syncRow`
(its own component, so the 30-second clock re-renders only the row). Refused changes ("1 sync
problem"), an expired session ("Sync paused"), and an unreadable outbox ("Sync status unknown",
or "Offline" while offline) make it a link to the Sync screen; otherwise it's the kit's new
`InfoRow`, with nothing to tap: "Offline · 3 waiting", "3 waiting" (also while a sync sends
them), "Syncing…", "Not synced yet", "Checking…" while the counts load, "Synced just now" under
a minute, and "Synced 5 minutes ago". Without `syncRow` (the shell's own tests), the row is the
old link. Tests: each state in `sync.test.tsx`, `InfoRow` with an axe case, and the shell's
supplied row; `e2e/sync.spec.ts` reads the row ("1 waiting", "Offline · 1 waiting", "Synced"),
and the other browser tests open the screen through `openSyncScreen` (`e2e/helpers.ts`), a hash
change. Checked at 360 pixels in both themes and at 200% text through the screenshots. The
screenshot script waited for any `navigation`, which since the week strip matches two
landmarks, so it failed at sign-in; it now waits for **Main**. From `/code-review`: the count
hid behind "Syncing…" during a push, which also made the two-device browser test racy; "Synced"
showed before the counts loaded; and offline with an unreadable outbox disagreed with the badge.

**PR 5 notes:** `#/settings/about` (decision 0089), drawn by the shell like Account, so the
signed-in app's sections are now `DataSection` (neither Account nor About). The About row
ends the App group with the version as its value. The screen has **Version**, **Food data**
(USDA FoodData Central with CC0 1.0, CoFID 2021 with the Open Government Licence's attribution
statement, and Open Food Facts with the existing credit), and **Privacy**: five facts, each
matched to the code, and a line that it isn't a legal policy. The picker's **Sources** note
adds a link to About, shown only while the plate is empty, as **Manage foods** is. The Open Food Facts credit's links are inline blocks, since wrapped
inline links overlapped in the large-text check. Tests: the route, the row, the screen's parts
and links, the picker's link and its absence with a plate; browser tests for the link with and
without a plate, About in the axe and large-text sweeps. The screenshot script gains About,
and it now stops vite with its wrapper, on Ctrl+C too, and refuses a port something already
serves: a dev server left over from 2026-12-08 had served every screenshot run since, with that
day's build settings (the version read 0.64.0). From `/code-review`: the script's cleanup on
Ctrl+C and early errors; the plate first registered with the leave guard, which also asked on
reload and back, so the link hides instead; and the link's 44-pixel height.

## Phase 37 — First-run setup

**Status:** Done (2026-12-12). Plan approved 2026-12-12. PRs 1 to 3 (0.90.0 to 0.92.0,
decisions 0090 to 0093, #209, #212, and #215) are deployed, and each passed the user's iPhone
check with a new account on 2026-12-12.

**Goal:** a new user reaches their first targets in one guided pass, before friends join.

**Scope:**
- **Trigger:** shown once while the profile is incomplete. It can be skipped and reopened
  from Settings.
- **Steps:** units, then profile, then goal, then the first weigh-in, then the first targets
  (from the existing starting formula; the first check-in saves them).
- **Navigation:** progress dots and **Back**, following Apple's onboarding guidance ("fast,
  fun, and optional").
- **Afterwards:** the three dead-end messages point to the setup until it's done.

**Acceptance criteria:**
- [x] A new seed user reaches saved targets through the setup alone (browser test).
- [x] Skipping leaves the app usable, and the setup reopens from Settings.
- [x] `npm run check:full` passes, and the user's iPhone check passes with a new test account.

**Plan (approved 2026-12-12):** three PRs, one after another, from 0.89.0. No schema change.
Each PR: screenshots before and after, `/code-review`, `db:reset` and `check:full`, the user's
approval to push, the deploy, and the user's iPhone check.

What a new user sees: on first sign-in, with no check-in saved yet, the app opens a
full-screen setup at `#/setup` with five steps, each with one **Next**: units, profile, first
weigh-in, goal, and first targets, whose save is the first check-in; then the user lands on
Log with targets. Each step shows progress dots (and a hidden "Step 2 of 5", as the guided
check-in has), **Back** to the previous step, and **Skip**, which closes the setup and leaves
the app usable. A **Set up Calorithm** row at the top of Settings reopens it until a check-in
exists. Until then, Log's "Save a weekly check-in…", Plan's "Weigh in first…", and Plan's
"Fill in your profile…" offer **Continue setup** instead of sending the user to Plan, Weight,
or Profile.

The user's decisions (2026-12-12), each the recommended option:
1. **Done** means the first check-in is saved, worked out from the data, with no stored flag.
   A complete profile alone still leaves Log's dead end.
2. **Skip** is remembered in the per-user, device-only Dexie `meta` table, beside
   `lastExportDay`: no schema change and nothing synced. The user allowed this one exception
   to the redesign phases' "no new stored data" rule. Without it, the setup would open at
   every start.
3. **The weigh-in comes before the goal**, unlike the scope's order: the goal form checks a
   goal weight against today's trend and starts **Keep** at it, and has neither without a
   weigh-in.
4. **A full screen without the tab bar**, not a sheet: the profile and goal forms are long and
   need the keyboard, and Apple's onboarding is full-screen.
5. **The goal step shows only the goal type, goal weight, and rate.** Protein and the calorie
   floor keep their defaults and stay in Settings, Goal and targets.

The PRs:
1. **Frame, units, and profile** (0.90.0, decisions 0090 and 0091; 0091 records choices 1 and
   2):
   - The `#/setup` route and its frame (dots, **Back**, **Skip**, no tab bar), opening it
     automatically once on a device, the **Skip** flag in `meta`, and the Settings row.
   - The units step (reusing `UnitsSetting`) and the profile step. The profile forms gain an
     option to save with **Next** and move on, in place of the sticky **Save** and its toast.
   - A new synthetic seed user with an empty profile in `supabase/seed.sql`.
2. **Weigh-in and goal** (0.91.0, decision 0092, recording choices 3 and 5): `WeighInForm` in
   the frame, then `GoalForm` with only the goal fields.
3. **First targets and the dead ends** (0.92.0): the first check-in's targets and estimate
   with **Save targets**, from the guided check-in's parts (`TargetNumbers`, `howEstimated`);
   the three dead ends offer **Continue setup**; and the phase's browser test: the new seed
   user reaches saved targets through the setup alone.

Files: new `src/ui/setup/` (screen, steps, tests); `src/ui/routes.ts` and `src/ui/Shell.tsx`
(route, no tab bar, Settings row); `src/data/setup.ts` and `src/data/setupHooks.ts` (setup
needed, the skip flag); `src/ui/profile/useSectionForm.tsx`, `ProfileForm`, and `GoalForm`
(the **Next** option); `WeighInForm`; `src/ui/checkin/CheckinView.tsx` and Log's targets card
(the dead ends); `src/strings.ts`; `supabase/seed.sql`; and the browser tests. The setup loads
on demand, so first-load JavaScript stays under the 250 kB budget.

Tests: setup needed or not; the skip flag; each step's save and next with its errors (offline,
refused); **Back** and **Skip**; the Settings row only while needed; the dead ends' **Continue
setup**. Browser tests: the full pass for the new seed user, skip then reopen from Settings,
axe on each step in both themes, and the large-text sweep.

Notes from PR 1 (2026-12-12):
- The rule is `src/domain/setup.ts` (`setupStatus`, `opensSetup`); `src/data/setup.ts` reads it
  from the device and keeps the skip; `src/ui/setup/useOpenSetup.ts` opens the setup once per
  start, counting only that start's pull (`since`), only from today's log with no dialog open,
  and in place of the history entry. The route is `{ tab: 'settings', screen: 'setup' }`.
- Skip and Done both remember the skip, and only once the setup unmounts at their address,
  so **Keep editing** in the leave dialog remembers nothing. PR 3 changes Done to the first
  check-in.
- The setup draws its own header (the kit's `ScreenHeader` takes a back button as well as a
  link) and shares `StepDots` with the guided check-in. Seen steps stay mounted, hidden.
- `ProfileForm`'s `next` option saves with the step's button, requires every body field
  (`missingBody` in `parse.ts`), and moves on in an effect after the save is applied, since
  the leave guard otherwise still counts the saved values as changes.
- Browser tests: `signInAs` waits for the app's decision (the setup's heading, or this device
  holding a pulled check-in, read from its IndexedDB) and skips the setup; pass
  `{ setup: 'keep' }` to keep it, and for a sign-in meant to fail. `resetSetupUser` in
  `e2e/database.ts` empties the setup user before each of its tests. The screenshot script
  shoots both steps, then skips.

Plan for PR 2 (approved 2026-12-12; 0.91.0, decision 0092, recording choices 3 and 5):
- Four steps: units, profile, weigh-in, goal. The goal step's button reads **Done**, and opens
  Plan as a skip until PR 3.
- The weigh-in step is `WeighInForm` without its sheet, through a `next` option: its button
  saves (locally, so offline too) without the toast and moves on. With a weigh-in saved, a line
  names the latest, and an empty field keeps it; with none, an empty field is an error. A save
  clears the field, so going back and on again doesn't save twice.
- The goal step is `GoalForm` with a `next` option: only the goal type, goal weight, and rate.
  Protein, the calorie floor, and the preview are hidden; **Keep** starts at the trend weight,
  and the save goes to the server, so offline it stays with the offline message.
- Tests: the setup's unit tests for both steps (errors, offline, nothing changed, the latest
  line); the sheet's and Settings' tests unchanged; the browser test's full pass through four
  steps, axe on each, and the large-text sweep; the screenshot script shoots the new steps.
- From `/code-review`: the goal step remounts when the trend changes, so **Keep** starts at the
  new trend; the weigh-in step's leave guard asks again after its save (`staysShown`); and a
  picked day with no weight gets the weight's error instead of keeping the latest weigh-in.

Plan for PR 3 (approved 2026-12-12; 0.92.0, decision 0093):
- A fifth step, "Your first targets": `TargetNumbers`, the estimate with its label and
  `howEstimated`, and `GoalProgress`, then **Save targets**, which saves the first check-in on
  the device (offline too) and opens Log in place of the setup, remembering no skip: the
  check-in marks the setup done. No toast, since the setup's toasts go with it; Log's targets
  confirm the save. A failed save shows the check-in's error and stays. A blocked check-in says
  why and keeps Back and Skip; a check-in already saved (another device) says the targets are
  set, and Done opens Log. The goal step's button becomes **Next**.
- While the setup is needed, Log's "Save a weekly check-in…" and Plan's two blocked cards
  offer **Continue setup** (to `#/setup`, starting at Units: the user's option A, so no route
  change) in place of Go to Plan, Weight, or Profile.
- Tests: the step's unit tests (shown parts, save to Log without a skip, failure, blocked,
  already set); each dead end with and without the setup needed; the browser test that the
  setup user reaches saved targets through the setup alone (the phase's first criterion); axe
  on five steps; the large-text sweep; the screenshot script stops before saving.
- Built: the step leaves out the goal's "started from" line (the goal starts at this unsaved
  check-in, so the goal line shows no bar). From `/code-review`: the step shows the targets by
  day when higher-calorie days are set, keeps showing the targets being saved until Log opens,
  clears a failed save's alert once the targets change, and finishing clears a Skip the leave
  guard kept, so no skip is remembered.

Risks: the profile and units saves go to the server, so those steps can't move on offline;
they show the forms' offline message and keep **Skip**. The user's iPhone check needs a new
account on the hosted project, which the user creates. The user's own account already has
check-ins, so it never sees the setup.


## Cleanup phases (38 to 41)

After phase 37, the code was in good shape, but the docs and tests had grown faster than the
code. Measured on 2026-12-12 at 0.92.0:
- **Source:** about 23,000 lines. The domain, data, and interface layers still hold: no
  screen imports Dexie or Supabase, and every screen but the shell loads on demand.
- **Docs:** `docs/phases.md` is 3,429 lines and `HANDOVER.md` is 472, mostly the history of
  finished work.
- **Tests:** 32,800 lines: 2,431 unit tests, 106 browser tests run at both phone and desktop
  size (242 runs), and 18 pgTAP files.
- **Large files:** `src/ui/log/LogPicker.tsx` (847 lines, one component), `src/data/log.ts`
  (779 lines, 25 exports), and `src/ui/Shell.tsx`, which holds the whole Settings list.

The user approved this plan on 2026-12-12, after a second pass that dropped these ideas:
- **Rewriting the 93 decision records.** They aren't on the read-first list,
  `docs/decisions/README.md` already indexes them, and accepted records aren't edited.
- **Splitting `src/strings.ts`.** One developer's PRs land one at a time, so it causes no
  merge conflicts.
- **Mutation testing**, and a decision record for the cleanup.

Rules for every phase here:
- **No change users can see.** No schema change and no new stored data.
- **Workflow:** `/code-review` and `check:full` on each PR, and the user's approval to push.
- **Deletes and renames:** only the ones this plan names.
- **Phase 12** stays where it is, waiting for the user's MacroFactor subscription.

## Phase 38 — Docs

**Status:** In progress

**Goal:** a session starts from short, current docs, with each fact in one place.

**Scope:**
- **`HANDOVER.md`:**
  - **Next:** this section is 335 lines. It shrinks to what's next.
  - **Watch out for:** each of its 42 warnings stays if it still applies, moves to
    `CLAUDE.md` or `docs/development.md` if it's a permanent rule, or goes if it's resolved.
- **`docs/phases.md`:**
  - **Finished phases:** each becomes a short summary: what it delivered, versions, PRs,
    decisions, and any lesson still worth knowing. Notes that are still true move to
    `docs/architecture.md`.
  - **Old text:** the file links to the last commit with the full old text.
- **Other docs:** remove what's repeated across `CLAUDE.md`, `docs/ai-workflow.md`,
  `docs/testing.md`, `docs/development.md`, `PLAN.md`, and `docs/architecture.md`, and fix
  anything out of date.
- **`docs/decisions/template.md`:** shortened, so new records come out shorter. Existing
  records stay as they are.
- **Parent `Projects/CLAUDE.md`:** the calorithm row becomes one line that points here. That
  folder isn't a git repository, so this is a direct edit with no PR.

**Acceptance criteria:**
- [ ] `HANDOVER.md` holds only next steps, open questions, and warnings that still apply.
- [ ] Each finished phase in `docs/phases.md` is a short summary, and the file links to the
      full old text.
- [ ] No rule or description appears in two docs.
- [ ] The session-start hook still reads every phase's **Status** line.

**Plan (approved 2026-12-12):** two docs PRs, with no version bump. Each PR lists every
warning and note it moved or dropped, and where it went or why it went.
1. **`HANDOVER.md` and the parent `CLAUDE.md` row.** The handover keeps three sections: next
   steps, open questions, and warnings still current, each checked by a search before it's
   kept. Its lasting rules move where a reader looks for them, a wider set of places than
   the scope named, which the user approved: browser and unit test conventions to
   `docs/testing.md`, interface conventions to `docs/architecture.md`, process to
   `docs/development.md`, and the user's preferences to `PLAN.md` and
   `docs/ai-workflow.md`.
2. **`docs/phases.md`, the overlap, and the template.** Finished phases become summaries;
   `CLAUDE.md` keeps the rules and other docs link to it; `PLAN.md` loses the sections other
   docs repeat; the README and `docs/architecture.md` catch up to 0.92.0; the template gets
   length guidance. `session-context.sh` must still read every **Status** line.

## Phase 39 — Code structure

**Status:** Not started

**Goal:** the three largest files split along the jobs they already do, with no change in
behavior.

**Scope:**
- **`src/data/log.ts`:** splits into flat files beside it, matching the rest of `src/data/`:
  - logging and reading entries
  - selection: copy, move, remove, a recipe from entries, and copying a day
  - the plate and quick add

  `src/data/log.test.ts` splits to match.
- **`src/ui/log/LogPicker.tsx`:** the plate and the amount step become their own components.
  The state stays in `LogPicker`. `src/ui/log/log.test.tsx` (2,641 lines) splits to match.
- **`src/ui/Shell.tsx`:** the Settings list and the account section move to
  `src/ui/settings/`.

**Acceptance criteria:**
- [ ] Screenshots match before and after each PR.
- [ ] No test is weakened. Tests move with the code they cover.
- [ ] `npm run check:full` passes on each PR, and the user's iPhone check passes after PR 2.

**Plan:** three PRs, in the order of the scope list. No version bump until PR 3, which bumps
to 0.92.1 so the finished refactor has a tag; `v0.92.0` stays the rollback point. The deploys
of PRs 1 and 2 have no tag, and their runs show the expected warning.

## Phase 40 — Tests for domain, data, sync, and the database

**Status:** Not started

**Goal:** fewer and clearer tests, with the same protection.

**Scope:**
- **Sorting:** read each test in `src/domain/`, `src/data/` (with `src/data/sync/`), and
  `supabase/tests/`, and mark it keep, merge, or delete.
- **Merging:** near-identical tests merge into one table-driven test (`it.each`).
- **Deleting:** a test goes only when another named test checks the same behavior.

**Acceptance criteria:**
- [ ] Each PR lists every removed test and the test that covers it.
- [ ] Coverage per file across `src/` doesn't drop, for lines or branches. It's measured
      before and after with `--coverage.include` and `--coverage.reporter=json-summary`, with
      no config change.
- [ ] Every sync case in `docs/testing.md` and every property test still has its test.
- [ ] Each PR reports test counts, lines, and runtime before and after.

**Plan:** two PRs, with no version bump: one for domain, and one for data, sync, and the
database.

## Phase 41 — Screen tests and browser tests

**Status:** Not started

**Goal:** screen tests check how things are connected and shown, and browser tests check
journeys, each without repeating a lower layer.

**Scope:**
- **Same method as phase 40**, for `src/ui/` and `e2e/`.
- **Layer rule:** calculations are tested in `src/domain/`. Screen tests check wiring and
  what's shown, not the arithmetic. Browser tests check user journeys and run the axe scans,
  not field validation that a screen test already covers.
- **Desktop size:** whether every browser test needs to run at desktop size too, since the
  app is built for phones first. The evidence goes to the user first, because changing
  `playwright.config.ts` needs their approval.

**Acceptance criteria:**
- [ ] The same criteria as phase 40.
- [ ] Every screen keeps its axe scan in both themes, and every journey in `docs/testing.md`
      keeps a browser test.

**Plan:** two or three PRs, with no version bump: the log screen's tests; the kit, theme, and
other screens; and the browser tests.
