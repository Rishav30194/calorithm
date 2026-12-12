# Handover

Next steps, open questions, and warnings for the next session. Branch, push, PR, and CI state
aren't recorded here: the session-start hook prints them live. Phase status is in
`docs/phases.md`.

## Next

**Cleanup phases 38 to 41 are planned** (approved 2026-12-12, in `docs/phases.md` on
`chore/plan-cleanup-phases`, PR #218): docs, code structure, then tests in two passes. Start with
phase 38 once that PR merges. The session-start hook names the first phase not done, which
is still phase 12 (waiting for MacroFactor), so it won't name phase 38; go by this line.

Where things stand (2026-12-12): the app is live at
`https://rishav30194.github.io/calorithm/` as **0.92.0** (tag `v0.92.0`, #215). Phases 1 to
11 and 13 to 36 are done, each with the user's iPhone check; phase 12 waits for the user's
MacroFactor subscription. **Phase 34 (weight) is done** (2026-12-09): the weigh-in sheet
from the header's + and a "Today's weigh-in" card (0.77.0, decision 0081, #177), weigh-ins as
list rows that open the same sheet to change or remove them (0.78.0, decision 0082, #180),
and the chart's day on one line (0.79.0, #182); each passed the user's iPhone check on
2026-12-09.
- **Phase 35 (Plan, the guided check-in, and Progress) is done** (2026-12-10): PRs 1 to 5
  (0.80.0 to 0.84.0, decisions 0083 to 0085, #185 to #194) each passed the user's iPhone check.
- **Phase 36 (Settings) is done** (2026-12-11): PRs 1 to 5 (0.85.0 to 0.89.0, decisions
  0086 to 0089, #196 to #205) each passed the user's iPhone check: segmented controls for
  Units and the goal, weekday chips, the Settings list in groups with values, Sync's status in
  its row, and **About** with the version, the data credits, and a short privacy note.
- **Phase 37 (first-run setup), PR 1 is built** (2026-12-12) on `feature/setup-frame`, two
  commits, merged as #209: the `#/setup` frame (Back, dots, Skip, sync badge, no tab bar), the units
  and profile steps, opening once per start after that start's first pull, the skip in `meta`,
  and the **Set up Calorithm** row in Settings (0.90.0, decisions 0090 and 0091). `check:full`
  passed after `db:reset` (2,431 unit tests, 242 browser tests, first load 211.8 kB of 250).
  `/code-review` found 4 important and 4 minor findings, all fixed in the second commit:
  a skip is remembered only once the setup is left (Keep editing in the leave dialog remembers
  nothing), opening counts only this start's pull, never opens over an open dialog, and the
  open, Skip, and Done replace the history entry; Done also stops the setup opening by itself
  until PR 3; the sync badge shows in the setup's header; a unit change clearing the profile
  step is now written in decision 0090. No `/security-review`: nothing touches auth,
  row-level security, sync, or import.
- **0.90.0 is deployed** (2026-12-12): PR #209 squash-merged as `d6984d2` with the user's
  approval, the Deploy run passed and tagged `v0.90.0`, and the live site serves 0.90.0.
- **0.90.0 passed the user's iPhone check** (2026-12-12) with a new account on the hosted
  project, so phase 37 PR 1 is done.
- **Phase 37 PR 2 is built and deployed** (2026-12-12): the setup has four steps (units,
  profile, weigh-in, goal), and the goal's **Done** still opens Plan as a skip until PR 3
  (0.91.0, decision 0092). `WeighInForm` and `GoalForm` each gained a `next` option for the
  setup. `/code-review` found 1 important and 2 minor findings, all fixed: the weigh-in step's
  leave guard asks again after its save, a picked day with no weight gets the weight's error,
  and the goal step remounts on a new trend so **Keep** starts at it. The first `check:full`
  failed in the setup's axe and large-text sweeps (the layout user had no profile); a third
  commit fixed the test data, and the PR hook's `check:full` then passed. PR #212
  squash-merged as `f291584` with the user's approval, the Deploy run passed and tagged
  `v0.91.0`, and the live site serves 0.91.0.
- **0.91.0 passed the user's iPhone check** (2026-12-12) with a new account on the hosted
  project, so phase 37 PR 2 is done.
- **Phase 37 PR 3 is built and deployed** (2026-12-12): a
  fifth step, "Your first targets", whose **Save targets** saves the first check-in and opens
  Log, which ends the setup; and **Continue setup** in Log's and Plan's three dead ends while
  the setup is needed (0.92.0, decision 0093, the user's option A: it starts at Units).
  `/code-review` found 7 minor findings, all fixed in the second commit: the targets by day,
  no "already set" flash after a save, a failed save's alert cleared once the targets change,
  no skip remembered after a kept Skip, the unused last-step labels, decision 0093, and this
  handover. No `/security-review`: nothing touches auth, row-level security, sync, or import.
  `check:full` passed after `db:reset` (2,453 unit tests, 242 browser tests, first load
  213.2 kB of 250). PR #215 squash-merged as `cc51c66` with the user's approval, the Deploy
  run passed and tagged `v0.92.0`, and the live site serves 0.92.0.
- **0.92.0 passed the user's iPhone check** (2026-12-12) with new accounts on the hosted
  project, so **phase 37 (first-run setup) is done**, and with it the redesign phases 30 to 37.
- **Next session:** no phase is planned past 37. Phase 12 (MacroFactor review) waits for the
  user's subscription; package updates are next due in March 2027 (decision 0038). CI on pull
  requests was paused until phases 30 to 37 were deployed (#146); they now are, so ask the
  user whether to turn it back on (a `.github/workflows/` change, which needs approval).
- Warnings from PRs 2 and 3: the weigh-in step's empty field keeps the latest weigh-in only
  with no day picked. The screenshot user has a complete profile and weigh-ins but no
  check-in, so the script walks the setup's five steps without saving and shoots the real
  first targets, then skips. The browser tests' axe and large-text sweeps walk them with the
  layout user, whose complete profile comes from `writeLayoutHistory` (the seed gives it
  none) and whose check-in shows the last step as "already set"; the setup user's full pass
  runs axe on the real targets step.
- Warnings from PR 1: browser tests sign in with `signInAs`, which now waits for the app's
  setup decision and skips the setup; pass `{ setup: 'keep' }` for the setup's own tests and
  for a sign-in meant to fail (`signIn` with a wrong password does this itself). The setup
  user (`setup.user@calorithm.test`, `…000012`) is emptied by `resetSetupUser` before each of
  its tests; its tests run in the desktop project only. The log screen's 360 by 780 fit test
  failed once in a full browser run (Breakfast 37 pixels lower) and passed 16 times alone and
  in every later full run; watch for it.
- Facts from planning: the profile and units saves go to the server (`offline` and
  `signed_out` results), the weigh-in and check-in saves are local. `checkinState` gives a
  `ready` first check-in once the profile is complete and there's one weigh-in; it's
  `blocked` with `no_weigh_ins` or `profile_incomplete` otherwise. `GoalForm`'s goal weight
  check and **Keep** default need `basis.trendWeightKg`, null before a weigh-in (hence
  choice 3).
- Warnings from PR 5: each line of `strings.about.privacy` is a claim about the code; a
  change that sends data somewhere new, adds a script, or changes export, sign-out, or deletion
  must change it (decision 0089). The picker's links that leave it (Manage foods, About)
  show only while the plate is empty. `npm run screenshots` runs the dev server on the live source, so don't edit
  while it runs; for before shots on a branch, stash the changes first. It used to leave vite
  running on port 5199; since PR 5 it stops vite on exit and Ctrl+C, and refuses to run while
  something serves that port. It empties `screenshots/` first, even when it stops early.
  Browser tests serve the last production build, so run `npm run build:local` before running
  them alone.
- Warnings from PR 4: browser tests open the Sync screen with `openSyncScreen`
  (`e2e/helpers.ts`), since the row is a link only for a problem; wait for a finished sync
  by the row reading "Synced", as `expectSynced` in `e2e/sync.spec.ts` does. For the iPhone
  check: the row is plain while all is well, and "Synced just now" under a minute.
- Warning for every PR: don't end a turn while `check:full` runs in the background. The stop
  hook's own `check:fast` then collides with it on Vitest's coverage folder and reports a
  failure that isn't one.
- Warnings from PR 3: the Settings values read only this device's profile
  (`useLocalProfile`); a device that hasn't pulled one shows the old descriptions. A new
  setting in a plan section needs its value in `src/ui/profile/summary.ts`.
- Warnings from PR 2: browser tests set a chip with `setChip` (`e2e/helpers.ts`), never
  `check()`. `SegmentedControl`'s selected segment has no visible focus outline (its text
  color on the page); fix it as `ChipGroup` does when a change touches it. The page's padding
  is in rem, so the content is under 328 pixels wide at large text (318 at a 21-pixel root);
  fixed-pixel layouts must fit that, not 328.
- Warnings from phase 36 PR 1: browser tests pick a kit segment with `pickSegment`
  (`e2e/helpers.ts`), never `check()`. The screenshot script's history depends on the time of
  day, so compare only the shots a change touches when before and after span the evening.
- Warnings from PR 5: `src/domain/backup.ts`'s comment still says the check-in screen reminds
  you; fix it with the next change there that has a test. The shell reads the reminder through
  `useBackupDue` (catches) and the screen through `useExportReminder` (doesn't). Run
  `npm run db:reset` before each `check:full`; random e2e days collide after repeated runs.
- Warnings from PR 3: Plan's cards and the guided steps share `src/ui/checkin/parts.tsx`; change
  a check-in's wording there, not in one place. Two kit buttons at the same spot in a ternary are
  one DOM button to React, so give them keys when a quick second tap must not reach the other.
  The guided sheet holds the check-in it opened with and closes when that check-in stops being
  the due one. An adaptive first check-in reads "First estimate" while its text says it came from
  intake (on Plan's card and step 2); not changed yet.
- Warnings from PR 1: the badge stays hidden until this device has pulled check-ins once
  (`sync_state.lastPullAt`), so Plan can say "due" while the tab doesn't on a new device that
  hasn't synced. `bg-accent` is allowed only in `src/ui/kit/` (`theme.node.test.ts`), so the dot
  is the kit's `BadgeDot`. The screenshot script now writes new history before each theme, so
  the dark shots no longer carry over the light run's weigh-in.
- Warnings from phase 34: React's `autoFocus` does nothing in a field present when a kit
  `Sheet` first opens (it runs while the dialog is still shut), so focus such a field in the
  owner's own effect, as `WeighInForm` does. axe refuses an `aria-label` that differs from a
  button's visible text (label-content-name-mismatch). A sheet gives focus back to its opener;
  when an action takes the opener away, move focus in the owner's effect once the sheet is
  shut, as `WeightView` does after a remove. The phone and desktop projects share the weight
  user, so a weight browser test checks its own day's row; the units tests run one at a time
  (`mode: 'default'`) since they change the units user's profile; a test that needs an exact
  trend uses a day in 2000. Browser tests weigh in through `weighInThroughSheet` in
  `e2e/helpers.ts`.

**Phase 32 (the log screen and moving between days) is done** (2026-12-09): all five PRs
and the fix for PR 1 passed the user's iPhone check, 0.69.0 to 0.73.0, decisions 0074 to
0078, #163 to #170. In order: the day title opens the iPhone's date picker through a
transparent date field over it and a picked day loads at once, with a **Today** pill on
other days (0.69.0 and 0.71.1, decision 0074; `showPicker()` from a button opened nothing in
the installed app, so 0.71.1 replaced it); a dot under each logged day and rings only where
there's a target (0.70.0, decision 0075); and a tonal **+** on meal cards on
`--accent-tint`, a muted **…**, an empty meal's **Add food** row, and **Day complete** as a
switch (0.71.0, decision 0076). PR 4 (0.72.0, decision 0077, #169) is deployed and passed
the user's iPhone check (2026-12-09): Select mode's count and actions in a sticky bar above
the tab bar that waits at the page's end when it would take over a third of the window,
**Make a recipe** saying why on a tap, and **Done** in the header. PR 5 (0.73.0, decision
0078, #170) is deployed and passed the user's iPhone check (2026-12-09): **Foods** and
**Recipes** in a **Library** group at the top of Settings, their screens in the Settings tab
at their old addresses with back to Settings, the day menu down to **Select** and **Copy a
day from…**, and **Manage foods** at the foot of the picker's list while the plate is empty.
A possible follow-up: carry the picker's search into a new food's name. Warnings from phase
32:
browser tests turn a switch on by tapping its title, since `check()` times out on its hidden
checkbox; the log's date field is `data-swipe-through`, so `useSwipe` lets a swipe start on
it; and after tapping a week strip day, a browser test waits for the new day's field
(`not.toHaveValue`) before using it, since the old day's screen lingers. For VoiceOver
checks, the user drives it by touch, swipes, and double-tap; Siri only turns it on and off.
The hosted project has migrations through `20261129020000`, and `min_app_version` is 0.19.0.
The README matches 0.85.0 and `docs/architecture.md` 0.84.0 (checked 2026-12-10; nothing
since changes it); update them when a phase changes what users get. Foods from a barcode
scan or a nutrition label log one serving without the amount step (decision 0031); the user
is fine with that.

0. **Phase 30 (color roles and neutral feedback) is done** (2026-12-09): the user's iPhone
   check of 0.61.0 to 0.65.0 passed, on the log, progress, check-in, and weight screens in
   both themes and with Increase Contrast. Teal marks only actions, selection, links, and
   today, and kcal is a near-ink neutral (decision 0065); no red for food, with a 5%
   on-target band (0066); protein past its target reads as met (0067); each macro's share of
   energy on a collapsed line, with carbs and fat recolored (0068); and dark grays on the
   page's hue with an increased-contrast block per theme (0069). **Phase 31 (shared
   controls) is done** (2026-12-09): the user's iPhone check of 0.66.0 to 0.68.0 passed, in
   both themes and at large text. The segmented control is one track with a selected pill
   (decision 0070), search fields have a magnifier and their own clear button (0071), **Add
   food** and **Add recipe** are a header **+**, disclosures turn a chevron (0072), and the
   kit has `Stepper`, `SwitchRow`, and row values, with axe on every kit piece in the unit
   tests (0073). **Phase 32 (the log screen and moving between days) is done**
   (2026-12-09, decisions 0074 to 0078). CI is paused (item 2).
   - **Checking states the gallery lacks:** the screenshot history has no day over its
     target, no day past its protein target, and no check-ins before today. The history's
     days follow the database's UTC date, which can differ from the device's day (on the
     evening of 2026-12-07 it was already 2026-12-08 in UTC), so insert synthetic rows on
     the device's local date. PR 2 was checked by copying `screens.user`'s
     entries into dinner through `docker exec supabase_db_calorithm psql`, then shooting the
     log and progress from a development server on port 5198 with a scratch Playwright script
     (both themes, 360 pixels, the ring at 3x). The next `npm run screenshots` rewrites that
     user's rows. Use the same way for PR 3's protein states if the gallery lacks them.
   - The redesign phases 30 to 37 were planned 2026-12-05 (scope and research in
     `docs/phases.md`, "Redesign phases"). The user chose: no red for food, teal for actions
     only with kcal in a neutral ink, **Check-in** renamed **Plan** with a due badge and a
     guided check-in, a weigh-in sheet, and a first-run setup before friends join.
   Earlier:
   **the UI and UX phases (23 to 29) are done.** Phase 29 (polish and quality pass)
   was marked done on 2026-12-05 after the user's iPhone check of 0.57.0 to 0.60.0 passed:
   skeletons and empty states (0.55.0, decision 0059), entrance motion behind reduced motion
   (0.56.0, decision 0060), the iPhone's text size and large-text layouts (0.57.0 and
   0.58.0, decisions 0061 and 0062), the installed app's colors (0.59.0, decision 0063), and
   one verb per action with the screen-by-screen review (0.60.0, decision 0064). Nothing is
   in progress; CI was back on from 2026-12-05 to 2026-12-07 (item 2). Open items for the user to pick from: the optional
   iPhone check (item 5), the open questions
   below, and phase 12 when the MacroFactor subscription arrives. The session-start hook
   names phase 12 as current, since it picks the first phase not done; phase 12 stays on
   hold, so read this item instead.
   Warnings carried from phase 29: browser tests that measure a size or run axe inside a
   dialog wait for `entrancesDone` (`e2e/helpers.ts`) first; `expectNoAxeViolations` does it
   itself. `e2e/text-size.spec.ts` writes the layout user's synthetic history
   (`writeLayoutHistory`) before it runs. A test that compares two counts takes both on each
   try (#139: counting once failed under load), and a test never waits to see a change
   waiting to sync while online, since CI's faster machine sends it first (the session test). New text follows decision 0064's verb table.
   The screenshot history writes no check-ins (the script saves one through the app), so the
   gallery's goal line always sits at its start; the unit tests cover a line part-way along.
   Browser tests open the day field through the button named `Day: …` before filling
   **Day**. A form that stays shown after its save runs it through
   `guardSave(save, { staysShown: true })` (decision 0052). The browser tests need
   `npm run build:local` before `npm run test:e2e` when run alone; Playwright serves the last
   build, and settings sections open through `openSettingsSection` in `e2e/helpers.ts`. A
   segmented choice's option is selected in browser tests through its `label`, since the
   radio is visually hidden and `check()` times out on it. Run `npm run db:reset` before
   `gh pr create`, since random browser-test days collide after many local runs.
   Rules that still hold for UI work: no schema change, no new stored data, and no change to
   a calculation without asking. Keep the CoFID attribution statement wherever its values
   show. Run `npm run screenshots` before and after each UI PR.
1. **How the UI work goes** (phases 23 to 29 done; details in `docs/phases.md`). A dialog that holds a flow is the kit's `Sheet` (decision 0049; it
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
   screen, **Select** and **Copy a day from…** sit in the header's **Day options** menu,
   and each meal's **Copy from…** in its own menu (**Breakfast options**); browser tests
   open the menu first. **Foods** and **Recipes** are in Settings' **Library** group
   (0.73.0); browser tests reach them through `openSettingsSection`. The log screen's fit test
   (`e2e/log.spec.ts`, phase 25 criterion) uses the seeded `layout.user`; a local database
   made before 2026-12-04 needs `npm run db:reset` to have it. The kit's `SectionHeader` is
   unused since phase 25; deleting it needs the user's approval. The first-load budget is
   250 kB (decision 0044), 197.5 kB used (0.60.0); about 26 kB of unused Supabase clients (realtime,
   storage, functions) could still be dropped later. A command that edits files and then
   commits runs nothing if the commit hook blocks it, since the hook checks the whole
   command first; edit in one command, commit in the next.
2. **CI is paused again** (2026-12-07, the user's request: it slowed each deploy during
   the redesign). `ci.yml` runs only by hand, and `deploy.yml` deploys every push to `main`,
   as during the first pause (2026-11-21 to 2026-12-05). The local `check:full` before each
   PR is the only gate, so never skip it. **Turn CI back on once phases 30 to 37 are all
   deployed**, the user's plan: restore the triggers in `ci.yml` and the `workflow_run`
   trigger in `deploy.yml`, reversing the PR that paused it (as #142 did). Other open items, for the user to pick from: the optional iPhone check
   (item 5), the open questions below, and phase 12 when the subscription arrives.
3. Phases done in recent sessions, for reference: 29 (polish and quality pass, done
   2026-12-05, 0.55.0 to 0.60.0, #127 to #138, decisions 0059 to 0064), 28 (check-in and progress visuals, done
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

- The day summary's share line (decision 0068) sits in a `-my-3` wrapper that cancels the
  card's `gap-3`, so its 44-pixel target keeps the old carbs and fat line's height. Change the
  card's gap, or the kit `Disclosure`'s `min-h-11` or `py-2.5`, and `e2e/log.spec.ts`'s
  first-screen fit test (phase 25) can fail; it had 10 pixels to spare before PR 4, and
  phase 31's segmented track (0.66.0) took about 6 of them.
- `npm run screenshots` writes its history by the database's UTC date, so runs either side of
  UTC midnight differ in data on the check-in, weight, progress, and log screens; compare
  before and after on the same UTC day.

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
- CI is paused (2026-12-07, until phases 30 to 37 are deployed; also paused 2026-11-21 to
  2026-12-05): `ci.yml` runs only by hand, and `deploy.yml` deploys every push to `main`.
  `npm run check:full` before each PR is the only gate, and the shipped-package audit
  (`npm audit --omit=dev`) doesn't run on its own; run it before each PR that changes
  `package-lock.json`.
- `e2e/account.spec.ts` deletes `delete.me@calorithm.test`; `e2e/database.ts` puts it back
  first with `docker exec supabase_db_calorithm psql`. The container name comes from
  `project_id` in `supabase/config.toml`.

- The camera tests (`e2e/camera.spec.ts`) run on the full Chromium build
  (`channel: 'chromium'`), because Playwright's headless shell has no camera capture. CI's
  `playwright install chromium` installs both; the camera tests passed on CI on 2026-12-05.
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
- `e2e/checkin.spec.ts` "saves targets that the log screen then shows" failed once in a full
  run (2026-12-08, desktop, at UTC midnight): after the weigh-in the page stayed on Weight,
  so `markComplete` never found the log day's checkbox. It passed 3 of 3 on its own; the
  trace was lost to the reruns, so keep it next time.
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
