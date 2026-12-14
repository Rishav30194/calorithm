# Phases

Each phase's scope, acceptance criteria, and status. A phase is done when every acceptance
criterion is met, `npm run check:full` passes, and its PRs are merged.

A phase not yet done keeps its full scope, criteria, and plan. Once done, it shrinks to a
summary: what it delivered, its versions, PRs, and decisions, and any lesson still worth
knowing. Lasting rules move to `docs/architecture.md`, `docs/testing.md`, or
`docs/development.md`. The full text of phases 1 to 37, with every plan and implementation
note, is in commit `bd2fb35`: run `git show bd2fb35:docs/phases.md`.

The session-start hook reads the **Status** lines, so keep the format: `Not started`,
`In progress`, or `Done (YYYY-MM-DD)`.

## Phase 1 — Foundations

**Status:** Done (2026-11-20)

An empty app that signs in, with every check and gate working: the Vite and React app, local
Supabase on ports 55320 to 55329, the first migrations with row-level security, generated
types, Biome, Vitest, Playwright with axe, CI, and the hooks. PR #1; decisions 0001 to 0012.
- `profile.id` equals `user_id`, so two devices creating a profile offline write one row.
- Biome's Markdown formatter is off, so the docs keep their hand-written tables.
- `overrides` pins `playwright-core` to match `@playwright/test`, which
  `@axe-core/playwright` takes as a peer.

## Phase 2 — Local database and sync

**Status:** Done (2026-11-20)

Any table can be written offline and reaches Supabase: Dexie per user, the outbox, pull with
overlap, conflicts, soft deletes, schema versions, the minimum-version check, the sync badge
and panel with **Discard**, and the **Units** setting. PR #2 and the live wiring; decisions
0013 to 0017.
- The outbox holds one entry per row, with a `rev` counter, so a push never clears an edit
  made while it was in flight.
- Postgres leaves an upsert skipped as older out of the returned rows, and push relies on
  that (checked by integration tests on real Postgres).

## Phase 3 — Foods, recipes, and the daily log

**Status:** Done (2026-11-21)

Foods, recipes, and the daily log, with one-tap re-logging from Today, Yesterday, and Most
used, copying a meal, and marking a day complete. Decisions 0018 and 0019.
- Log entries store unrounded per-serving values, so changing servings rescales exactly.
  Copies are logged a millisecond apart to keep a meal's order.

## Phase 4 — Weight and the trend chart

**Status:** Done (2026-11-21)

Daily weigh-ins, a smoothed trend, and a chart of the last 90 days. Decision 0020.
- `trend()` walks every day from the first weigh-in ever, which is cheap for years of data;
  start from the last weigh-in before the range if the chart ever lags.
- Unit conversion uses the exact pound (0.45359237 kg). An unchanged pound edit saves
  nothing, since one decimal in pounds doesn't always convert back to the stored kilograms.

## Phase 5 — Targets and the weekly check-in

**Status:** Done (2026-11-21)

The profile, the maintenance estimate with its safety limits, kcal and protein targets, and
the weekly check-in, with targets on today's log. Decision 0021.
- The adaptive window ends yesterday and spans up to 28 days; the trend weight includes
  today's weigh-in, so a new user gets targets on day one. On 12-week synthetic histories the
  estimate ends within 2 kcal without noise and 22 kcal with it.
- Check-ins can't be deleted, so check-in browser tests fix the clock 7 days past the latest
  stored check-in.

## Phase 6 — Export, import, account deletion, and updates

**Status:** Done (2026-11-21)

JSON export and merging import, the export reminder, account deletion behind a recent
password sign-in, and the **Update available** prompt. Decisions 0022 and 0023.
- Chromium refuses a service worker update whose script Playwright intercepts, so the update
  test serves its own copy of the build (`e2e/deployment.ts`).

## Phase 7 — Production

**Status:** Done (2026-11-21)

The hosted Supabase project, the deploy to GitHub Pages, the keep-awake job, and release
tags from 0.2.0. Decision 0024 (public repository).

## Phase 8 — Carbs and fat

**Status:** Done (2026-11-22)

Carbs and fat on every food, recipe, and log entry, as totals beside kcal and protein
(0.3.0 to 0.3.1). Decision 0025.
- The export format stays version 1: rows carry their own `schema_version`, so a format bump
  would only have stopped an older app reading a newer app's file.

## Phase 9 — Recent and frequent foods

**Status:** Done (2026-11-21)

**Recent**, **Most used**, and search sorted by use (0.4.0). Decision 0026: a 180-day window,
since a year of entries took about 30 ms per refresh and older logs weigh under 1.6%.

## Phase 10 — Built-in Indian and gym foods

**Status:** Done (2026-11-22)

192 built-in foods from USDA FoodData Central, searched by English and Hindi names and
copied into your foods on first use (0.5.0). Decision 0027; `docs/catalog.md` lists the gaps.

## Phase 11 — Barcode scanning

**Status:** Done (2026-11-22)

Scanning and typing barcodes, looked up in your foods and then Open Food Facts (0.6.0 and
0.7.0). Decisions 0028 and 0029.
- Open Food Facts is pinned to API v3.4, since v3.5 and v3.6 mix label values with estimates.
- Browser tests replay recorded Open Food Facts responses (`src/data/openFoodFacts/fixtures`).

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

**Status:** Done (2026-11-29)

Labels are read with the iPhone's Live Text: **Copy All**, then **Paste** in the picker fills
the food form (0.29.0 and 0.30.0, #80 and #81). Reading photos in the app with `tesseract.js`
(0.9.0 to 0.28.0) missed too much and was removed in 0.31.0, with its packages. Decisions
0030 and 0039 to 0041.
- On the user's 7 label photos, `tesseract.js` read about half the values; Live Text's own
  transcript read 35 of 35 once the parser learned its layouts.

## Phase 14 — Logging by weight, and built-in groceries everywhere

**Status:** Done (2026-11-22)

An amount step in g or ml beside servings, built-in foods in the recipe picker and on Foods,
and groceries and spices from CoFID (0.10.0 to 0.12.0). Decisions 0031 and 0032.
- `searchCatalog` matches word starts, so "hing" doesn't find "jhinga".

## Phase 15 — A plate, and smarter suggestions

**Status:** Done (2026-11-22)

A plate for logging a meal at once, **Usually for …** each meal, and search grouped by use
(0.15.0).
- `logPlate` checks every item before writing any, and logs each a millisecond apart to keep
  the plate's order. While the plate has items, tapping a row adds it to the plate.

## Phase 16 — Quick add, and recipes logged as ingredients

**Status:** Done (2026-11-23)

**Quick add** for a one-off meal by its numbers, and **Use the ingredients instead** on a
plate's recipe (deployed by 0.18.0). Decision 0034.
- A log entry may have no food or recipe; `log_entries_at_most_one_source` replaced the old
  rule, and its pgTAP case changed on purpose.

## Phase 17 — Moving around and editing the log

**Status:** Done (2026-11-29)

A week strip with swiping, **Eaten** and **Left**, selecting entries to copy, move, remove,
or make a recipe, and copying a day (0.20.0 to 0.23.0, #68 to #71). Decision 0036.
- `useSwipe` counts only touch swipes of at least 60 pixels and twice as wide as tall, and
  ignores swipes that start on a form field or within 24 pixels of a screen edge.
- Selection actions run in one Dexie transaction and do nothing when a selected entry is
  gone, for example removed on another device.

## Phase 18 — Goal weight and maintenance mode

**Status:** Done (2026-11-29)

A goal weight with a projected date, and keeping a weight inside a band, chosen at each
check-in (0.19.0, #64 to #66). Decision 0035; `min_app_version` raised to 0.19.0.
- The check-ins columns for the goal mode aren't in `addedColumns`, since null there means
  no goal mode, so push always sends them.

## Phase 19 — Higher-calorie days

**Status:** Done (2026-11-22)

Chosen weekdays get a fixed kcal extra, with the same weekly total, worked out when shown
(0.13.0). Decision 0033.
- No days chosen saves as `0` and `0`; never set stays null (decision 0025).

## Phase 20 — Progress views

**Status:** Done (2026-11-29)

A Progress tab with this week, the last 30 days against target and maintenance, habit
calendars, and weight ranges (0.24.0 to 0.27.0, #74 to #77). Decisions 0036 and 0037.
- Averages count only logged days, and differences pair each day with its own target, so
  days without a line are left out rather than hiding it.

## Phase 21 — Scanned drinks in ml

**Status:** Done (2026-12-02)

A food found on Open Food Facts can be saved in ml with one tap (0.32.0, #84). Decision 0042.
- Built before its plan was written down; the plan, the decision, and the in-app check
  followed at the user's request. Every phase since follows the full workflow.

## Phase 22 — Choosing the unit for an amount

**Status:** Done (2026-12-02)

Amounts in g or oz for foods by weight, and ml or fl oz by volume (0.33.0 and 0.34.0, #85 and
#86). Decision 0043.
- Switching the unit converts the typed amount itself, not the rounded servings, so 5 oz
  becomes 141.7 g.

## UI and UX phases (23 to 29)

Phases 23 to 29 brought the interface to production quality without adding features, from
an audit on 2026-12-03 of every screen at 360 pixels in both themes. The audit found no
shared components, a flat hierarchy, text where controls belong, long unbroken pages, wrong
titles, and dense rows. The screen-by-screen check against those findings closed phase 29.
The first-load budget was raised to 250 kB for these phases (decision 0044).

## Phase 23 — Design foundation

**Status:** Done (2026-12-03)

Tokens, a type scale that replaces Tailwind's sizes, the kit's first components, the theme
tests, and the screenshot gallery (0.35.0 to 0.37.0, #90 to #93). Decisions 0044 to 0046.

## Phase 24 — App shell and navigation

**Status:** Done (2026-12-03)

Screen headers with back and one action, tab icons, toasts, and scroll memory (0.38.0 to
0.40.0, #94 to #96). Decision 0047.
- Outside a `ToastProvider`, `show` does nothing, so unit tests of screens that toast wrap
  their renders in the provider.
- Scroll memory saves positions on each scroll event, since by the time a new screen renders
  the browser may have clamped the old position.

## Phase 25 — The log screen

**Status:** Done (2026-12-04)

The day menu in the header, chevrons for days, the summary card, meal cards, and amounts in
each food's own unit (0.41.0 to 0.43.0, #98 to #100). Decision 0048.
- The menu closes on its layer's click, not on pointerdown, since a touch tap's click comes
  last and would reach what was under the removed layer.

## Phase 26 — Adding food

**Status:** Done (2026-12-04)

The picker as a kit sheet with search first, rows with amount, kcal, and protein, the plate
as a bar, and one amount field with a unit choice (0.44.0 to 0.46.0, #102 to #104).
Decisions 0049 and 0050.
- A visually hidden comma inside a flex or block element reads as a stray "items , 300" in
  Chromium, so a control with several lines is named by its visible content.

## Phase 27 — Forms, foods, and settings

**Status:** Done (2026-12-05)

Kit form pieces and asking before leaving a changed form, Settings as sections, foods and
recipes as active or archived, and the weight screen as a trend card (0.47.0 to 0.50.0, #106,
#108, #111, and #114). Decisions 0051 to 0054.

## Phase 28 — Check-in and progress visuals

**Status:** Done (2026-12-05)

The check-in with targets first and a goal line, this week and the habits as cards, and the
intake and weight charts as sliders with labelled gridlines (0.51.0 to 0.54.0, #117, #119,
#121, and #124). Decisions 0055 to 0058.

## Phase 29 — Polish and quality pass

**Status:** Done (2026-12-05)

Skeletons and empty states, entrances behind reduced motion, the iPhone's text size with
layouts that hold at large text, the installed app's colors, and one verb per action (0.55.0
to 0.60.0, #127 to #138). Decisions 0059 to 0064.
- Tables that change layout at large text carry explicit table roles, since Safari before
  late 2023 dropped a table's meaning under a display change.
- No launch images: Apple documents them only in an archived guide, and each iPhone size in
  both themes would add several MB to the offline cache.

## Redesign phases (30 to 37)

Phases 30 to 37 changed structure and interaction where research showed a better pattern,
from a review on 2026-12-05 of every screen at 0.60.0 against other trackers, a 2026 UX
ranking, a peer-reviewed study on diet apps (Eikey 2021, BJPsych Open), and Apple's Human
Interface Guidelines. Patterns came from other apps, never their visual design, text, or
colors. The user chose: no red for food, teal for actions only with kcal in a neutral ink,
**Check-in** renamed **Plan** with a due badge and a guided check-in, a weigh-in sheet, and a
first-run setup before friends join.

## Phase 30 — Color roles and neutral feedback

**Status:** Done (2026-12-09)

Teal for actions only and kcal in ink, no red past the kcal target with a 5% on-target band,
protein past its target read as met, each macro's share of energy, and a dark palette with
Increase Contrast (0.61.0 to 0.65.0, #145 to #153). Decisions 0065 to 0069.
- The 5% band is a judgement call; revisit it if days marked on target feel over.

## Phase 31 — Shared controls

**Status:** Done (2026-12-09)

The segmented control as one track, `SearchField`, a header **+** and chevron disclosures,
and `Stepper`, `SwitchRow`, and row values, with axe on every kit piece (0.66.0 to 0.68.0,
#155 to #161). Decisions 0070 to 0073.
- A disabled button drops a keyboard user's focus to the page, so a stepper's button at its
  end is `aria-disabled` and keeps focus.

## Phase 32 — The log screen and moving between days

**Status:** Done (2026-12-09)

The day title opens the date picker, a **Today** pill, dots and rings in the week strip, a
tonal **+** and an empty meal's add row, **Day complete** as a switch, Select mode's bar above
the tab bar, and Foods and Recipes in Settings (0.69.0 to 0.73.0, #163 to #170). Decisions
0074 to 0078.
- `showPicker()` from a button opens nothing in the installed iPhone app, so a transparent
  date field lies over the title (0.71.1). A day loads on the field's `change` event, not
  React's `onChange`, which fires on every turn of the wheel.

## Phase 33 — Adding food

**Status:** Done (2026-12-09)

The picker's title switches the meal, − and + on the amount, and quick add's fields in pairs
(0.74.0 to 0.76.0, #172, #173, and #175). Decisions 0079 and 0080.
- A menu's panel is capped at the viewport's width less 1 rem, since a minimum width ran off
  a 360-pixel screen at 200% text.

## Phase 34 — Weight

**Status:** Done (2026-12-09)

The weigh-in as a sheet from a header **+** and a "Today's weigh-in" card, weigh-ins as rows
that open the same sheet, and the chart's day on one line (0.77.0 to 0.79.0, #177, #180, and
#182). Decisions 0081 and 0082.
- **Save** sits right under the field, not in the footer, since the iPhone's decimal keypad
  has no return key and covers the bottom.

## Phase 35 — Plan, the guided check-in, and Progress

**Status:** Done (2026-12-10)

**Check-in** became **Plan** at `#/plan` with a dot while a check-in is due, Plan's parts
became cards, the check-in became a guided sheet in four steps, Progress's last 30 days
became one card, and the backup reminder moved to Settings (0.80.0 to 0.84.0, #185 to #194).
Decisions 0083 to 0085.
- `#/checkin` still opens Plan, replacing the address.

## Phase 36 — Settings

**Status:** Done (2026-12-11)

Segmented controls, weekday chips, Settings in groups with values, Sync's status in its row,
and **About** with the version, the data credits, and a short privacy note (0.85.0 to 0.89.0,
#196 to #205). Decisions 0086 to 0089.
- A stale development server once served every screenshot run for days with old build
  settings; the script now refuses a port something already serves.

## Phase 37 — First-run setup

**Status:** Done (2026-12-12)

A full-screen setup at `#/setup`: units, profile, weigh-in, goal, and the first targets,
saved as the first check-in. It's skippable, reopens from Settings, and Log's and Plan's dead
ends offer **Continue setup** (0.90.0 to 0.92.0, #209, #212, and #215). Decisions 0090 to
0093.
- **Done** means the first check-in is saved, worked out from the data. **Skip** is
  remembered in the device-only `meta` table, the user's exception to the redesign's "no new
  stored data" rule.
- The user's own account already has check-ins, so it never sees the setup; an iPhone check
  needs a new hosted account.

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

**Status:** Done (2026-12-12). PR 1 (#219) and PR 2, docs only, no version bump.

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
- [x] `HANDOVER.md` holds only next steps, open questions, and warnings that still apply.
- [x] Each finished phase in `docs/phases.md` is a short summary, and the file links to the
      full old text.
- [x] No rule or description appears in two docs.
- [x] The session-start hook still reads every phase's **Status** line.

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

**Status:** Done (2026-12-12). #221 (`src/data/log.ts` split), #222 (`LogPicker` split), and
#223 (Settings out of `Shell.tsx`), deployed as 0.92.1 (tag `v0.92.1`). The user's iPhone
check of the picker and plate passed.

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
- [x] Screenshots match before and after each PR, apart from run-to-run noise in
      `npm run screenshots` (see `HANDOVER.md`).
- [x] No test is weakened. Tests move with the code they cover.
- [x] `npm run check:full` passes on each PR, and the user's iPhone check passes after PR 2.

**Plan (approved 2026-12-12):** three PRs, in the order of the scope list. No version bump
until PR 3, which bumps to 0.92.1 so the finished refactor has a tag; `v0.92.0` stays the
rollback point. The deploys of PRs 1 and 2 have no tag, and their runs show the expected
warning.

## Phase 40 — Tests for domain, data, sync, and the database

**Status:** Done (2026-12-13). PR 1 (domain, #225), PR 2 (data and sync, #227), and PR 3
(the database, #228), tests only, no version bump.

**Goal:** fewer and clearer tests, with the same protection.

**Scope:**
- **Sorting:** read each test in `src/domain/`, `src/data/` (with `src/data/sync/`), and
  `supabase/tests/`, and mark it keep, merge, or delete.
- **Merging:** near-identical tests merge into one table-driven test (`it.each`).
- **Deleting:** a test goes only when another named test checks the same behavior.

**Acceptance criteria:**
- [x] Each PR lists every removed test and the test that covers it.
- [x] Coverage per file across `src/` doesn't drop, for lines or branches. It's measured
      before and after with `--coverage.include` and `--coverage.reporter=json-summary`, with
      no config change.
- [x] Every sync case in `docs/testing.md` and every property test still has its test.
- [x] Each PR reports test counts, lines, and runtime before and after.

**Plan (approved 2026-12-12):** three PRs, with no version bump: domain; data and sync; and
the database. The written plan had two; the user approved splitting data and sync from the
database, so no PR asks for a review of about 10,100 lines of tests.
- **Measurement:** the same command before and after, on the whole unit suite:
  `npx vitest run --coverage --coverage.include='src/**/*.{ts,tsx}'
  --coverage.reporter=json-summary`. A per-file drop in lines or branches fails. Each
  layer's tests also run on their own, so a screen test that happens to run the same code
  can't stand in for a deleted lower-layer test.
- **App unchanged:** `npm run build:local` output is byte-identical before and after, in
  place of an in-app check, since no app code changes.
- **Sorting:** each test is marked keep, merge, or delete. Merges become `it.each` tables
  with the case in the title. A delete names the test that checks the same behavior;
  matching coverage alone isn't enough. Property tests all stay.
- **Database:** coverage can't be measured for pgTAP, so every table and policy keeps a
  test, and each removed assertion names the one that covers it.
- **Counting:** each `it.each` row runs as its own test, so merging tests into tables lowers
  the test definitions and raises the test runs. PRs report both, with lines and runtime.
- **Baseline on `main` (`ab5232c`):** 2,453 unit tests in 15 seconds; domain 399 tests in
  4,977 lines; data and sync 882 tests in 7,428 lines, plus 19 integration tests in 457;
  291 pgTAP assertions in 2,236 lines. Coverage across `src/`: 84.1% of lines, 85.0% of
  branches.
- **PR 3 (database):** 291 assertions in 2,236 lines become 268 in 1,670. The 16 per-table
  checks for hard deletes and signed-out reads go, since `privileges.test.sql` checks the
  effective privileges that cause both; the 9 row-level security checks move there as one
  table read from the catalog, so a new table without it fails. Each removed assertion is
  listed in the PR with the one that covers it. Each merged table was checked by making one
  row valid: only that row failed.

## Phase 41 — Screen tests and browser tests

**Status:** In progress. PR 1 (the log screen's tests, #229) merged 2026-12-13. PR 2 passes
5,000 lines, so it's split: PR 2a (the kit, theme, and app-wide screens, #230) and PR 2b (the
check-in, food, profile, progress, setup, and weight screens, #231) merged 2026-12-13. PR 3
(the browser tests, with the desktop evidence, #232) is done, and the user chose the
recommended desktop option on 2026-12-14 (PR 4).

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

**Plan (approved 2026-12-13):** three PRs, with no version bump: the log screen's tests
(`src/ui/log/`); the kit, theme, and other screens, split in two if it passes about 5,000
lines of review; and the browser tests, with the desktop evidence.
- **Method:** phase 40's, with its whole-suite coverage command. `src/ui` also runs alone, and
  no file in `src/ui/` may drop there; a `src/domain/` file may, since the layer rule moves
  arithmetic checks down. A screen test that checks arithmetic goes only when a named
  `src/domain/` test checks the same numbers, and the screen keeps one test that shows the
  value.
- **Browser tests:** coverage can't be measured, so each removed test names its cover, and an
  inventory of axe scans and `docs/testing.md` journeys is taken before and after.
- **Desktop size:** the evidence (desktop-only checks, the time desktop runs add, and failures
  only desktop caught) goes to the user with a recommendation before any change to
  `playwright.config.ts`, with a decision record.
- **App unchanged:** `npm run build:local` output is byte-identical before and after.
- **Baseline on `main` (`6667c91`):** 42 screen test files, 13,780 lines, 1,172 runs in
  6.2 seconds; 20 browser specs, 4,702 lines, 266 runs listed (132 phone, 134 desktop) in
  2.9 minutes.
- **PR 1 (log screen):** 198 test definitions in 3,959 lines become 175 in 3,441; runs go
  from 208 to 201, at about 2.1 seconds. `pickerProps` in `src/ui/log/testing.ts` holds the
  picker's props, so a test names only what it checks.
- **PR 2 split:** the 31 screen test files outside `src/ui/log/` hold 9,821 lines, so PR 2
  becomes 2a (15 files, 4,892 lines: `src/ui/kit/`, `theme.node.test.ts`, the tests at the top
  of `src/ui/`, `chart/`, `backup/`, and `settings/`) and 2b (16 files, 4,929 lines: `checkin/`,
  `food/`, `profile/`, `progress/`, `setup/`, and `weight/`).
- **PR 2a (kit, theme, and app-wide screens):** 294 test definitions in 4,892 lines become 247
  in 4,536; runs go from 638 to 639, at about 1.8 seconds. `src/ui/testing.tsx` holds
  `stubDialogs`, `signOutControls`, and `renderShell`, so a test names only the props it
  checks; PR 2b uses them too.
- **PR 2b (check-in, food, profile, progress, setup, and weight screens):** 277 test
  definitions in 4,929 lines become 258 in 4,684; runs go from 326 to 315, at about 4.1
  seconds. No arithmetic check left a screen: each number a removed test checked is still
  shown by a test that renders the same screen.
- **PR 3 (browser tests):** 106 test definitions in 4,046 lines of specs become 86 in 3,837;
  runs listed go from 266 (132 phone, 134 desktop) to 214 (106 phone, 108 desktop), and the
  full run from 242 runs in 170 seconds to 193 in 150. Six tests go, each covered by named
  unit or browser tests: three barcode lookup cases, a newer export file, an empty Progress,
  and marking a day complete. Thirteen merges remove 14 more that repeated the same sign-in
  and setup. No browser test covered "Build a recipe and log half a serving",
  so the recipe test now logs half a serving. Axe scan call sites go from 69 to 68, with every
  screen and dialog still scanned in both themes.
- **Desktop evidence:** run alone, phone takes 64 seconds and desktop 87. The desktop project
  holds 18 tests that skip the phone project only because they change a shared user (about
  90 seconds of test time), so dropping it means moving them. Only two kinds of test check
  something a wide window or a mouse changes: the text-size layout sweep (sheets become
  centered dialogs from 640 pixels) and the tap outside the day menu (a mouse click). No
  recorded failure that only desktop caught was a bug: each was a known flaky test or data
  left by earlier runs. Recommended: run every test in the phone project, and in the desktop
  project only those two.
- **PR 4 (desktop project, decision 0094):** the user chose the recommendation. The desktop
  project runs only tests tagged `@desktop`: the 6 text-size sweeps and the tap outside the
  day menu. The 18 shared-user tests, and the 5 phone-width text-size tests, lose their
  skips. A full run goes from 193 runs (21 skipped) in 150 seconds to 115 (none skipped) in
  about 102, measured twice.
