# Phases

Each phase's scope, acceptance criteria, and status. A phase is done when every acceptance
criterion is met, `npm run check:full` passes, and its PRs are merged.

A phase not yet done keeps its full scope, criteria, and plan. Once done, it shrinks to a
summary: what it delivered, its versions, PRs, and decisions, and any lesson still worth
knowing. Lasting rules move to `docs/architecture.md`, `docs/testing.md`, or
`docs/development.md`. The full text of phases 1 to 37, with every plan and implementation
note, is in commit `bd2fb35`, and of phases 38 to 41 in `071f226`: run, for example,
`git show 071f226:docs/phases.md`.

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

After phase 37 the docs and tests had grown faster than the code: on 2026-12-12 at 0.92.0,
`docs/phases.md` was 3,429 lines, `HANDOVER.md` 472, and the tests 32,800 lines. The user
approved four phases with no change users can see: no schema change, no new stored data, and
only the deletes and renames each plan named.

## Phase 38 — Docs

**Status:** Done (2026-12-12)

`HANDOVER.md` keeps only next steps, open questions, and warnings that still apply; finished
phases here became summaries; rules repeated across docs now live in one place, with
`CLAUDE.md` holding the rules; and the decision template asks for shorter records (#219 and
#220, docs only).

## Phase 39 — Code structure

**Status:** Done (2026-12-12)

The three largest files split along the jobs they already did, with no change in behavior:
`src/data/log.ts` into flat files beside it (#221), the plate and amount step out of
`LogPicker` (#222), and the Settings list out of `Shell.tsx` into `src/ui/settings/` (#223).
Deployed as 0.92.1 (tag `v0.92.1`); `v0.92.0` was the rollback point. The user's iPhone check
of the picker and plate passed.

## Phase 40 — Tests for domain, data, sync, and the database

**Status:** Done (2026-12-13)

Fewer and clearer tests with the same protection, tests only (#225, #227, #228). Near-identical
tests became `it.each` tables, and a test went only when a named test checked the same
behavior. Coverage per file across `src/` didn't drop, measured before and after each PR with
`npx vitest run --coverage --coverage.include='src/**/*.{ts,tsx}'
--coverage.reporter=json-summary`. pgTAP went from 291 assertions to 268: the 16 per-table
checks for hard deletes and signed-out reads went, since `privileges.test.sql` checks the
privileges behind both, and the row-level security checks became one catalog read there, so a
new table without it fails.

## Phase 41 — Screen tests and browser tests

**Status:** Done (2026-12-14)

The same method for `src/ui/` and `e2e/`, under the layer rule in `docs/testing.md` (#229 to
#233, tests only).
- **Screen tests:** 769 test definitions in 13,780 lines became 680 in 12,661, with no drop in
  coverage for any file in `src/ui/`. `pickerProps` in `src/ui/log/testing.ts` and the
  helpers in `src/ui/testing.tsx` let a test name only the props it checks.
- **Browser tests:** 106 tests became 86. Each removed one names its cover in #232, and every
  screen keeps its axe scan in both themes. The journey "Build a recipe and log half a
  serving" had no browser test, and now has one.
- **Desktop (decision 0094):** the desktop project runs only tests tagged `@desktop`, which
  check what a wide window or a mouse changes; no failure only desktop caught had been a bug.
  A full run went from 242 runs in 170 seconds to 115 in about 102.

## Review phases (42 to 55)

From a product review on 2026-12-20 at 0.92.1: every screen in the screenshot gallery in both
themes, and the code behind each finding. The review found the build sound but daily logging
slower and less forgiving than it could be: recipes take ingredients only in servings, nothing
undoes a log, the **Day complete** switch that feeds the estimate sits below every meal, and
the picker's **+** adds to a plate where most apps would log. The user added every
recommendation as a phase on 2026-12-21. The order is the review's suggested order; the user
picks which phase starts next. Phase 12 stays open.

Each phase keeps the rules in `CLAUDE.md`: a plan approved before code, a decision record for
each choice between real alternatives, screenshots before and after a screen change, and a
version bump when users get something new. The open questions in each phase are the user's
to answer before its plan is approved.

## Phase 42 — CI back on, and the flaky tests

**Status:** Not started

**Goal:** no commit reaches users without passing CI.

**Scope:**
- Restore `ci.yml`'s `pull_request` and `push` triggers, and switch `deploy.yml` from `push`
  back to `workflow_run`, as both files' comments say. This reverses #146, as #142 did.
  Changes to `.github/workflows/` need the user's approval.
- Fix the flaky tests listed in `HANDOVER.md`, "Watch out for", from their traces, starting
  with the two most likely to block a deploy: the log screen's 360 by 780 fit test and the
  check-in test that fails at UTC midnight. Never weaken what a test asserts.

**Acceptance criteria:**
- [ ] A PR runs CI, and a push to `main` deploys only after CI passes on it.
- [ ] Each flaky test fixed has its cause named in the PR, and 20 runs of it in a row pass.
- [ ] Any flaky test left has an entry in `HANDOVER.md` saying why.

## Phase 43 — Display fixes

**Status:** Not started

**Goal:** numbers and labels read the same way everywhere, with no false precision.

**Scope:**
- **Weights:** always one decimal, so `77.0 kg` sits beside `77.7 kg`, not `77 kg`
  (`formatWeight` in `src/domain/format.ts` sets only a maximum). Pounds follow the same rule.
- **Protein targets:** shown in whole grams (`140 g`, not `139.9 g`) on Log, Plan, the
  check-in, setup, and Progress. Stored values keep one decimal.
- **The picker's **Enter** caption** becomes **Type barcode**; its accessible name is already
  "Enter barcode".
- **The estimate's label** says where the number came from, such as "From your logs" or "From
  the formula", in place of "First estimate" on an adaptive first check-in (Plan's card, the
  guided check-in's step 2, and setup's last step).
- **The goal bar on Plan and the check-in** fills from start to trend, with the rest of the
  track faint, so an empty bar no longer reads as a full grey one.
- **Recipe totals** in the recipe editor laid out as a small grid, not a sentence that wraps
  mid-phrase.
- **Settings' account row:** no "Account" title under an "Account" heading.

**Open questions:**
- Does protein eaten round to whole grams as well, or keep one decimal beside a whole-gram
  target?

**Acceptance criteria:**
- [ ] Each fix has a screen test, and the formatting rules have property tests.
- [ ] Screenshots before and after show each change and nothing else.
- [ ] `npm run check:full` passes.

## Phase 44 — Undo after logging and removing

**Status:** Not started

**Goal:** a wrong tap costs one tap to reverse, so one-tap logging stays safe.

**Scope:**
- After a log from the picker, a plate, quick add, a copy, or a scan, a toast names what was
  logged and offers **Undo**. For example: "Logged Roti, 2 × piece · **Undo**".
- After **Remove** in select mode, the toast offers **Undo**, which restores the entries.
- Undo goes through the repositories and the outbox, as every write does. The entry dialog's
  **Remove** stays as the other way to undo a log, since a toast can't be the only one
  (`src/ui/kit/Toast.tsx`).

**Open questions:**
- How long does the toast stay? WCAG 2.2's timing rule (2.2.1) applies to a time-limited
  action.
- Does undoing a removal restore the same rows (clearing `deleted_at`) or write copies? Sync's
  delete rules in `docs/architecture.md` decide which is safe.

**Acceptance criteria:**
- [ ] Undo after each kind of log removes exactly the entries that log wrote, on this device
  and, after sync, on another.
- [ ] Undo after a removal brings back the entries with their values, meal, and order.
- [ ] Sync tests cover undo while offline and undo of an entry already pushed.
- [ ] Browser test with axe on the toast in both themes; `npm run check:full` passes.

## Phase 45 — Asking about yesterday

**Status:** Not started

**Goal:** more days marked complete, so the maintenance estimate settles sooner.

**Scope:**
- On the first open of a day, when yesterday has entries and isn't marked complete, Log shows
  a card at the top: "Was yesterday fully logged?" with **Yes** and **Not quite**.
- **Yes** marks yesterday complete through the existing `days` table. **Not quite** dismisses
  the card for that day. No schema change.

**Open questions:**
- Where is a dismissal remembered? The device-only `meta` table holds setup's **Skip**, which
  the user allowed as an exception to "no new stored data"; this needs the user's yes too.
- Does the card ask only about yesterday, or about the latest unmarked day with entries?

**Acceptance criteria:**
- [ ] Domain tests for when the card shows, with property tests across day boundaries.
- [ ] Screen tests for **Yes**, **Not quite**, and a day already marked on another device.
- [ ] Browser test with axe in both themes; `npm run check:full` passes.

## Phase 46 — One meaning for the picker's +

**Status:** Not started

**Goal:** **+** does what it looks like, and logging a meal of several foods takes no more
taps than today.

**Scope:**
- Today a row's tap logs and closes the picker, and its **+** adds to a plate. Two saved foods
  take four taps either way (on a plate: **+** on the meal, **+**, **+**, **Log all**), so the
  plate saves no taps; what it adds is a total before logging and a way to change amounts. A
  user who reads **+** as "log" builds a plate without meaning to.
- Choose one of:
  - **Keep the picker open** after each log, with a running total ("Dinner: 2 added · 540
    kcal · **Done**"), and drop the plate.
  - **Make + log**, and build a plate with **Add several** and checkboxes.
- What the plate does that must survive: **Use the ingredients instead** on a recipe (phase
  16), changing an amount before logging, and the total before logging.

**Open questions:**
- Which option? The review recommends keeping the picker open, the smaller change.

**Acceptance criteria:**
- [ ] A decision record replaces phase 15's plate, with the tap counts for one, two, and four
  foods before and after.
- [ ] Every journey the plate's browser tests cover still has a browser test.
- [ ] Screenshots before and after; `npm run check:full` passes; the user's iPhone check.

## Phase 47 — Recipes by weight, and cooked weight

**Status:** Not started

**Goal:** home-cooked food logs as it's cooked and served: ingredients by weight, and a
portion by its cooked weight.

**Scope:**
- **Ingredients in g or ml** in the recipe editor, beside servings, as the amount step offers
  for logging (phase 22).
- **The cooked weight** of the whole recipe, optional. With it, logging a recipe asks for the
  grams eaten. For example: the pot weighed 1,400 g, and you ate 320 g.
- A schema change that clients see, so it ships in two releases (`docs/architecture.md`,
  "Schema versions"), with pgTAP tests, the export format, and import of older files.
- Log entries keep copying their values at log time, so editing a recipe's cooked weight never
  changes past days.

**Open questions:**
- Do ingredients store grams, or servings converted from grams with `weightPerServing`, as
  `recipe_items.servings` does today?
- How does a log entry record a portion by cooked weight? A serving written in the bracket
  form `portion.ts` already reads, such as `serving (350 g)`, may need no new column.

**Acceptance criteria:**
- [ ] Domain tests and property tests for the per-gram values and the rounding at the
  boundary.
- [ ] pgTAP tests for the new columns and their checks; sync tests for both releases' shapes.
- [ ] A browser test: build a recipe by weight with a cooked weight, then log 320 g of it.
- [ ] `PLAN.md`'s data model and `docs/architecture.md` updated; `npm run check:full` passes.

## Phase 48 — The check-in as one sheet

**Status:** Not started

**Goal:** a check-in reads in one screen and says what changed since last week.

**Scope:**
- One scrolling sheet in place of four steps: the new targets with their change since last
  week at the top (for example "2,060 kcal, −40"), then why, then **Save check-in**. Step 4
  today repeats step 3.
- A "What changed" line from the inputs `estimateMaintenance` already returns. For example:
  "Maintenance up 80 kcal: you ate 2,040 a day and the trend fell 2.1 kg, slower than
  expected."
- The goal choice and the safety-limit notes keep their place.

**Acceptance criteria:**
- [ ] Domain tests for the "What changed" wording's inputs: up, down, unchanged, capped, and
  the first check-in, which has no previous one.
- [ ] A decision record replaces decision 0084's four steps.
- [ ] Screenshots before and after; axe in both themes; `npm run check:full` passes.

## Phase 49 — Keeping last week's targets

**Status:** Not started

**Goal:** a check-in after an unusual week can keep the targets you have.

**Scope:**
- **Keep last week's targets** at the check-in's save. Check-ins can't be deleted (phase 5),
  so today a bad week's targets stand until the next check-in.
- The estimate still updates and is stored, so the next check-in starts from it.

**Open questions:**
- Does keeping fit the `checkins` table's rules (`status` is `updated` or `skipped`), or need
  a schema change? A schema change ships in two releases.

**Acceptance criteria:**
- [ ] Domain tests: keeping leaves targets as they were and stores the new estimate.
- [ ] pgTAP tests if the schema changes; `npm run check:full` passes.

## Phase 50 — Progress and weight charts

**Status:** Not started

**Goal:** each chart shows the comparison it exists for.

**Scope:**
- **Last 30 days:** each day's distance from its target, above and below a zero line, or a
  y-axis that starts near the lowest day. From 0, every bar looks the same height.
- **Weight chart:** the goal weight as a line, and the projected path from the latest
  check-in as a dashed line.
- **Habits:** one calendar with two marks a day, weigh-in and complete, in place of two full
  calendars.

**Open questions:**
- Bars from a zero line, or a cropped axis?

**Acceptance criteria:**
- [ ] Unit tests for each chart's scale and the projected path.
- [ ] Each chart keeps a text alternative a screen reader can use.
- [ ] Screenshots before and after; axe in both themes; `npm run check:full` passes.

## Phase 51 — A compact select bar

**Status:** Not started

**Goal:** select mode leaves the entries in view.

**Scope:**
- At 360 by 780 pixels the bar's instruction and four buttons leave one entry visible. One
  row of labelled icon buttons (Copy, Move, Remove, Recipe) under a count such as "2
  selected" replaces them (`src/ui/log/SelectionBar.tsx`).
- Touch targets stay at least 44 pixels, and the layout holds at 200% text.

**Acceptance criteria:**
- [ ] At 360 by 780 pixels, at least four entries stay in view with the bar open (browser
  test).
- [ ] Screenshots before and after, including 200% text; `npm run check:full` passes.

## Phase 52 — A piece's weight on your own foods

**Status:** Not started

**Goal:** your own foods counted in pieces can also be logged by weight.

**Scope:**
- An optional field on the food form: "One serving weighs ___ g". It writes the serving's
  unit in the bracket form `piece (45 g)`, which `weightPerServing` already reads, so built-in
  foods and your own work the same way and the schema doesn't change.
- Foods whose unit is already a weight don't show the field.

**Acceptance criteria:**
- [ ] Parse tests for the field and the unit it writes, with property tests.
- [ ] A browser test: a food in pieces, given a weight, logs by grams.
- [ ] `npm run check:full` passes.

## Phase 53 — The usual meal as one row

**Status:** Not started

**Goal:** a meal you eat the same way most days logs in one tap.

**Scope:**
- When the same foods appear together in a meal on most days in the 180-day window, the
  picker's **Usually for …** section shows one row for the set. For example: "Usual dinner:
  Chicken curry + 2 roti · 540 kcal". One tap logs all of it.
- Works from the history `QuickPicks` already reads (`src/data/log.ts`,
  `src/domain/nutrition.ts`). No new stored data.

**Open questions:**
- What counts as "most days": a share of the meal's logged days, a minimum count, or both?

**Acceptance criteria:**
- [ ] Domain tests and property tests for finding the set, including foods since archived.
- [ ] A browser test logs the usual meal in one tap; `npm run check:full` passes.

## Phase 54 — What fits the rest of the day

**Status:** Not started

**Goal:** the **Left** number tells you what to eat, from your own history.

**Scope:**
- With **Left** showing kcal and protein remaining, three foods or usual meals from your own
  history that fit, ranked by protein per kcal against what's left, each one tap to log.
- Your own data only: no AI and no outside food data, as `PLAN.md`'s scope says.
- Today only; no list once the kcal target is reached.

**Acceptance criteria:**
- [ ] A pure domain function with example and property tests: nothing listed exceeds what's
  left, and the ranking is stable.
- [ ] Screen tests for the empty, loaded, and target-reached states; axe in both themes.
- [ ] `npm run check:full` passes.

## Phase 55 — First load and dead code

**Status:** Not started

**Goal:** room under the 250 kB first-load budget for the phases before it, and no code that
nothing uses.

**Scope:**
- Measure what the Supabase clients the app never uses (realtime, storage, and functions)
  add to first-load JavaScript (about 26 kB by phase 29's figure; 212.1 kB gzip in all at
  0.92.1), and leave them out if the installed version allows it without changing the sign-in
  or sync code paths.
- Delete `SectionHeader` from the kit, unused by screens since phase 25 (needs the user's
  approval).
- Remove `RETIRED_CACHES` in `src/ui/pwa.ts` and its browser test, once no device can still
  hold the old `label-reader` cache.
- Fix the comment in `src/domain/backup.ts` that places the backup reminder on the check-in
  screen; it moved to Settings (decision 0085).

**Acceptance criteria:**
- [ ] First-load size before and after, from `npm run bundle:check`, in the PR.
- [ ] Sign-in, sync, and account deletion pass their browser tests unchanged.
- [ ] `npm run check:full` passes.
