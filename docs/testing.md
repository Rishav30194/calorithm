# Testing

What each test layer covers, and the cases that must exist. A phase's acceptance criteria in
`docs/phases.md` point here.

## Layers

| Layer | Tool | Covers | Runs in |
|---|---|---|---|
| Unit | Vitest | Domain functions, repositories, sync, components | `check:fast` |
| Kit accessibility | `axe-core` in Vitest (`src/ui/kit/axe.test.tsx`) | Every kit piece in its main states, against the WCAG rules the end-to-end scans use; color contrast stays with the theme tests, since jsdom computes no colors (decision 0073) | `check:fast` |
| Property | fast-check in Vitest | Calculation invariants over generated inputs | `check:fast` |
| Database | pgTAP | Row-level security, constraints, triggers, account deletion | `check:full` |
| End-to-end | Playwright with axe | User journeys and accessibility, against local Supabase | `check:full` |
| Types | `supabase gen types` diff | Generated types match the migrations | `check:full` |
| Theme | Vitest with Node (`src/ui/theme.node.test.ts`) | Token contrast in both themes; screens use only token classes and the kit's controls | `check:fast` |
| Bundle | Size script | First-load JavaScript stays within its 250 kB budget (decision 0044) | `check:full` |
| Visual review | `npm run screenshots` | Every screen and main dialog at 360 pixels in both themes, compared by eye before and after a UI change (decision 0046) | By hand |

## Rules

`CLAUDE.md`, "Workflow", "Tests", and "Grounding", hold the rules: test first, synthetic data only, and
never weaken a failing test. Beyond those, unit tests make no real network calls: sync tests
use `fake-indexeddb` for Dexie and a stub of the Supabase client, and browser tests use local
Supabase.

- **Each layer tests its own job** (phase 41): calculations in `src/domain/`; wiring and what's
  shown in screen tests, which show a value but don't check its arithmetic; journeys and axe
  scans in browser tests, which leave field validation to the screen tests.
- **Removing a test:** only when another named test checks the same behavior; matching
  coverage alone isn't enough. Property tests stay.
- **Merging tests:** near-identical tests become one `it.each` table, with the case in each
  title. A table value is built once and shared by every row, so build a mock inside the test
  body or from a factory in the row, never as a `vi.fn()` in the table.

## Calculations

Example tests use hand-computed histories. Property tests check these invariants:

- **Trend:** stays between the lowest and highest weigh-in seen; a constant series gives a
  constant trend; a missing day carries the trend forward unchanged.
- **Maintenance:** a flat trend with steady intake gives maintenance equal to intake; a week
  with fewer than 4 complete days changes nothing; incomplete days never affect the result;
  the estimate never moves more than 150 kcal in one week.
- **Targets:** never below the calorie floor; the goal rate never exceeds 1% of trend weight a
  week; protein scales linearly with trend weight; any limit applied is reported.
- **Known answers:** synthetic 12-week histories built from a chosen maintenance value give an
  estimate within 50 kcal of it.

## Sync

Each case needs a test:

1. An offline write reaches Supabase once the connection returns.
2. A resent entry after a lost response creates no duplicate.
3. A row and its outbox entry are written together, or not at all.
4. Parents push before children.
5. The later `client_updated_at` wins a conflict, including when the older edit syncs last
   (pgTAP for the trigger, and a sync test).
6. A pulled row doesn't overwrite a local row with an unsent change.
7. A row committed late, behind the pull position, is still pulled through the overlap.
8. Rows sharing an `updated_at` across a page boundary are all pulled.
9. A soft delete reaches the other device and hides the row.
10. A permanent rejection marks the entry failed and stops retrying.
11. A network error retries with backoff.
12. An entry in the previous schema version is accepted.
13. A client below `min_app_version` stops syncing.
14. Sign-out leaves no local database for that user.
15. Sign-out with unsent changes warns before deleting anything.
16. A device whose last pull is older than 90 days does a full resync.
17. Two users on one device never see each other's rows.
18. Each Dexie version upgrade keeps existing data.
19. A row whose parent has a failed change waits, then goes out once the parent is fixed
    or discarded.

## Database

For every user table:

- The owner can select, insert, update, and soft delete their rows.
- Another signed-in user can't read or change them, and can't insert a row with someone
  else's `user_id`.
- A signed-out request sees nothing, and no client can hard delete.
- Each `CHECK` constraint rejects an out-of-range value.
- The trigger sets `updated_at` on insert and update.
- An update with an older `client_updated_at` than the stored row changes nothing.

Plus: `app_config` is readable by everyone and writable by no client, and account deletion
removes every row the user owns.

`privileges.test.sql` checks row-level security and each role's privileges for every table in
one place, so a table's own file holds the rest: column types, unique keys, owner access,
other users, triggers, and constraints. Checks that each expect an error form one table, `select throws_ok(...) from
(values ...)`, with one named row per case. Checks that expect success stay single
statements, since each changes rows the next one reads.

## End-to-end journeys

- Sign in, sign out, wrong password.
- Create a food, log it, re-log it with one tap, copy a meal, mark a day complete.
- Build a recipe and log half a serving.
- Add weigh-ins and see the trend.
- Run a weekly check-in with seeded history.
- Write offline, reconnect, and confirm the sync.
- Export, import into a fresh account, and compare.
- Delete the account.
- An axe scan on every screen, in light and dark themes.

## Writing unit tests

- **Files read from disk:** Vitest turns CSS imports into empty strings, so a test that reads
  source files is named `*.node.test.ts` and type-checked with Node's types
  (`tsconfig.node.json`).
- **Spies:** Vitest restores mocks after each test (`restoreMocks`), so a spy made at module
  level stops working after the first test. Make spies in `beforeEach`.
- **Swiping:** the browser tests can't swipe, so `useSwipe` is covered by unit tests only.

## Writing browser tests

Helpers live in `e2e/helpers.ts` (the app) and `e2e/database.ts` (the local database).

- **Build first:** Playwright serves the last production build, so run
  `npm run build:local` before running `npm run test:e2e` on its own.
- **Signing in:** `signInAs` waits for the app's first-run setup decision and skips the
  setup. Pass `{ setup: 'keep' }` for the setup's own tests and for a sign-in meant to fail;
  `signIn` with a wrong password keeps it by itself.
- **Controls with a hidden input:** `check()` times out on a visually hidden radio or
  checkbox. Pick a kit segment with `pickSegment`, set a chip with `setChip`, and turn a
  switch on by tapping its title.
- **Getting around:** `openSettingsSection` opens a Settings section, including **Foods** and
  **Recipes** in the **Library** group. `openSyncScreen` opens Sync, since its row is a link
  only while there's a problem; wait for a finished sync by the row reading "Synced", as
  `expectSynced` in `e2e/sync.spec.ts` does. `weighInThroughSheet` adds a weigh-in. On the
  log, open the header's **Day options** menu, or a meal's options menu, before using
  **Select**, **Copy a day from…**, or **Copy from…**, and open the day field through the
  button named `Day: …`.
- **Dialogs:** before measuring a size or running axe in a dialog, wait for `entrancesDone`,
  since a dialog mid-entrance is scaled down and a panel part transparent.
  `expectNoAxeViolations` waits by itself.
- **Desktop:** the desktop project runs only tests tagged `@desktop` (decision 0094): what a
  1280-pixel window or a mouse changes. Tag a test with `{ tag: '@desktop' }` only when it
  checks such a change, and never when it changes a shared user's profile, since the phone
  project runs it too.
- **Text measured at 360 pixels:** a test that checks whether text fits or wraps calls
  `needsAppleFont()` first, so it runs only on macOS, with San Francisco, the iPhone's font.
  CI's Linux machine draws wider text and skips it; the local `check:full` runs it before
  every PR (phase 42). Two tests do: the log screen's 360 by 780 fit test and the weight
  chart's one-line test.
- **Data that outlives a run:** the local database keeps rows between runs, and tests that
  run in parallel share users. Tests that write food or log rows use unique names and
  random far-future days, which collide after many runs; `docs/development.md`, "Working
  notes", says when to reset them. A test that needs an exact trend uses a day in 2000.
- **Shared users:**
  - Tests that change a user's profile, or remove the seed user's copies of built-in items
    (`removeBuiltInCopies`; a built-in item hides once copied), run only in the phone
    project, untagged. `test.describe.configure({ mode: 'serial' })` runs a describe
    block's tests in turn, but other files still run beside them, so a test never relies on
    a value another file changes, such as the seed user's units, which `e2e/sync.spec.ts`
    flips. The sign-out tests change `second.user`'s profile.
  - The units tests run one at a time (`mode: 'default'`). A weight test checks its own
    day's row.
  - The setup user is emptied by `resetSetupUser` before each of its tests. The layout
    user's history comes from `writeLayoutHistory`, which also gives it a complete profile.
  - The progress tests use `wednesdayFor` slots 0 to 7, clearing each window first.
  - `e2e/account.spec.ts` deletes `delete.me@calorithm.test`, and `e2e/database.ts` puts it
    back first through `docker exec supabase_db_calorithm psql`. The container name comes
    from `project_id` in `supabase/config.toml`.
- **Finding rows:** each picker row has a **+** named "Add … to the plate", so find a row by
  the start of its name (`/^Oats/`), not a bare match. `addFood` in `e2e/log.spec.ts` saves
  a serving of 40 bowls of 40 g (1600 g), which matters when a test types grams. The log
  tests use the "bowl (40 g)" unit, a piece with a weight, so a food logs in one tap; a food
  in g or ml opens the amount step (decision 0031). Playwright's
  `filter({ hasNot })` checks an element's descendants, not the element; to skip the current
  day in the week strip, use `locator('a:not([aria-current])')`. After tapping a week strip
  day, wait for the new day's field (`not.toHaveValue`) before using it, since the old day's
  screen lingers.
- **Timing:** a test that compares two counts takes both on each try (#139). A test never
  waits to see a change still waiting to sync while online, since a faster machine sends it
  first. A test that scrolls and then changes the address waits two frames first, since the
  scroll event that saves a position comes on the next frame.
- **The log's fit test** (`e2e/log.spec.ts`, 360 by 780) has little room. The day summary's
  share line sits in a `-my-3` wrapper that cancels the card's `gap-3`, so its 44-pixel
  target keeps the old line's height. Changing the card's gap, or the kit `Disclosure`'s
  `min-h-11` or `py-2.5`, can fail it.
- **Camera:** `e2e/camera.spec.ts` runs on the full Chromium build (`channel: 'chromium'`),
  since Playwright's headless shell can't capture a camera. `npx playwright install
  chromium` installs both.
