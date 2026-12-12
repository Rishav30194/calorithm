# Architecture

How Calorithm is built. `PLAN.md` says what the app does; this document says how. The reasons
for each choice are in [the decision records](decisions/).

## System overview

```mermaid
flowchart LR
  subgraph Device["Phone or browser"]
    UI["UI (React)<br/>src/ui/"]
    Hooks["Data hooks and repositories<br/>src/data/"]
    Domain["Calculations<br/>src/domain/"]
    Dexie[("Dexie (IndexedDB)<br/>source of truth")]
    Outbox[("Outbox")]
    Sync["Sync engine<br/>src/data/sync/"]
    SW["Service worker<br/>app shell cache"]
  end
  subgraph Supabase
    Auth["Auth"]
    API["PostgREST API"]
    PG[("Postgres<br/>RLS, constraints")]
  end
  Pages["GitHub Pages<br/>static files"]

  UI --> Hooks
  UI --> Domain
  Hooks --> Dexie
  Hooks --> Outbox
  Sync --> Outbox
  Sync --> Dexie
  Sync -- "upsert and pull over HTTPS" --> API
  API --> PG
  Hooks -- "sign in, tokens" --> Auth
  Pages -- "HTML, JS, CSS" --> SW
```

- **Screens never wait for the network.** They read Dexie through live queries, so they render
  instantly and refresh when a sync writes new rows.
- **Supabase stores the sync copy and enforces the rules.** Row-level security limits each row
  to its owner, and constraints reject bad values even from a modified client.
- **The service worker caches only the app shell.** All data lives in Dexie, so the app starts
  offline after the first load.

## Layers

| Layer | Folder | May import | Never imports |
|---|---|---|---|
| Domain | `src/domain/` | Other domain modules | React, Dexie, Supabase, browser APIs, the clock |
| Data | `src/data/` | Domain, Dexie, Supabase, Zod | UI |
| UI | `src/ui/` | Domain, data hooks, strings | Dexie tables, the Supabase client |

The `check-edit.sh` hook enforces the domain rule on every edit. The domain module can then
move unchanged into a Supabase Edge Function, a native app, or a reports job.

## Data model

`PLAN.md`, "Data model", lists the tables and the rules every table follows. Dexie mirrors the
Postgres tables with the same names and columns, plus three local-only tables:

| Local table | Holds |
|---|---|
| `outbox` | One row per pending write: table name, row ID, operation, payload, schema version, attempt count. |
| `sync_state` | Per table: the last pull position and the rows it couldn't read. |
| `meta` | This device's settings that never sync: the local day of its last export, and of a skipped first-run setup (decision 0091). |

Dexie's database name is `calorithm-<user_id>`. Signing out deletes it.

- **References include `user_id`:** foreign keys are on `(id, user_id)`, since Postgres
  checks foreign keys without row-level security, so a key on `id` alone would let a row
  point at another user's food or recipe. The keys have no `on delete` action, so a cleanup
  of old deleted rows must skip foods and recipes that live rows still reference.
- **Log entries copy values:** an entry copies its food or recipe's name and values when
  written, so later edits never change a past day.
- **Future dates:** `days` and `log_entries` accept them, for logging ahead.

## Sync

### Writing

A repository function writes the row and its outbox entry in one Dexie transaction, so a crash
never leaves one without the other.

```mermaid
sequenceDiagram
  participant UI
  participant Repo as Repository
  participant Dexie
  participant Sync
  participant SB as Supabase
  UI->>Repo: logFood(entry)
  Repo->>Dexie: transaction: put row, add outbox entry
  Dexie-->>UI: live query updates the screen
  Repo->>Sync: schedule push
  Sync->>SB: upsert rows (batched by table)
  SB-->>Sync: ok
  Sync->>Dexie: delete sent outbox entries
```

- **Idempotent:** every row has a device-created UUID, and the push is an upsert on that ID.
  A resend after a lost response writes the same row again. Tables with one row per user and
  date (`days`, `weights`, and `checkins`) derive the UUID from the user and date instead
  (`dayId`, `weightId`, and `checkinId` in `src/data/dayId.ts`), and a `CHECK` constraint
  requires it, so two devices write one row (decisions 0018 and 0020). Such a row's date never
  changes.
- **Stamped:** the repository sets `client_updated_at` to the device's time and
  `schema_version` to the app's current shape. The server's trigger sets `updated_at`.
- **Order:** the outbox is sent in insertion order, parents before children (a recipe before
  its items).
- **One entry per row:** repeat edits of a row collapse into one outbox entry holding the
  latest row. Each edit bumps the entry's `rev`, and a push deletes an entry only if its `rev`
  hasn't changed, so an edit made while a push is in flight is never lost.
- **Failures** (decision 0014):
  - A network error, a 5xx, or a 429 leaves the entries for later. Backoff is shared by the
    whole outbox, doubling up to 5 minutes with jitter, so a child row never goes ahead of a
    parent that's waiting.
  - An auth error asks the app to refresh the session, then retry at once, with no backoff.
  - A backoff time more than 5 minutes ahead comes from a clock that moved back, and counts
    as due.
  - A rejection by a constraint, policy, or foreign key is permanent. Postgres rejects a
    statement as a whole, so a rejected batch is resent one row at a time to find the bad
    rows. Those entries move to a failed state, and the app shows them to the user instead
    of retrying forever.
  - A row that references another, such as a log entry and its food, and fails on the
    foreign key while that parent has a failed change, stays queued instead of failing. It
    goes out once the parent is fixed or discarded (decision 0019).

### Pulling

For each table, the sync requests rows with `updated_at` later than the saved pull position
minus one minute, in pages ordered by `(updated_at, id)`. The saved position is the exact
`updated_at` string Postgres returned: JavaScript dates keep only milliseconds, and rounding
away the microseconds would skip rows (decision 0013).

- **Unreadable rows:** a row this app version can't parse, such as one written by a newer
  version, is recorded in `sync_state.unreadable`. The cursor moves past it, so each later
  pull fetches it again by id, and an upgraded app applies it.
- **Pull while waiting:** a pull runs even when the push is in backoff. It never replaces a
  row with a queued change, so other devices' changes keep arriving. Each page continues after the last
`(updated_at, id)` pair it received, so rows sharing a timestamp across a page boundary aren't
skipped.

The overlap exists because the `updated_at` trigger stamps the transaction's start time. A
slow transaction can commit after a pull has already passed its timestamp, and without the
overlap that row is never pulled. Writes are idempotent, so rows fetched twice are
harmless.

### Conflicts

The most recent edit wins, compared as whole rows by `client_updated_at`.

- **On the server:** a `BEFORE UPDATE` trigger returns `NULL`, skipping the update, when the
  incoming `client_updated_at` is older than the stored one. Without it, an upsert overwrites
  unconditionally, and an old edit from a device that was offline beats a newer one.
- **On the device:** a pulled row doesn't overwrite a local row that still has a queued or
  failed outbox entry. The upsert returns the rows the server stored, and push writes those
  copies locally. A row missing from that result was skipped as older; its `updated_at`
  didn't change, so no pull would ever fetch it again, and push fetches the server's copy
  by id instead.
- `updated_at` isn't used for conflicts: it's server time, so it records when an edit
  synced, not when it was made.

Device clocks can be wrong. A device whose clock runs hours fast wins conflicts it shouldn't;
that's accepted for one user. With one user, conflicts need two devices editing the same row
while offline, which is rare. Per-field merging isn't worth its complexity until sharing
between users exists.

### Deletes

Deletes are soft: the row gets a `deleted_at` value and syncs like any other change. Screens
filter deleted rows out. A scheduled cleanup removes rows deleted more than 90 days ago.

A device whose last pull is older than 90 days may have missed a delete that the cleanup has
since erased. It pushes its outbox, pulls every row, and then removes local rows the server no
longer has, except rows with an unsent change. Nothing is removed before the pull succeeds, so
an offline device never shows an empty app (decision 0015). The decision is made per table,
so a table added in a later version gets a full pull without re-reading the others.

Discarding a failed change fetches the server's copy of the row, or removes the row if it
never reached the server. It needs the network, because pulls skipped the row while its
change had failed.

### Signing out

`src/data/sync/session.ts` runs sign-out in this order:

1. Sync once more and wait for it to finish.
2. If outbox entries remain, including refused ones, show a warning with the count and three
   choices: **Export changes** (a JSON file of the unsent rows), **Sign out anyway**, and
   **Cancel**, which changes nothing and leaves sync running.
3. Stop the engine, close the database, record its name in `localStorage`, delete it, and
   clear the record.
4. Sign out of Supabase with `scope: 'local'`, which removes the session without the
   network.

The database goes first so an interrupted sign-out leaves the user signed in rather than
leaving data behind; on start, the app finishes any delete still recorded before it opens a
database (decision 0017). `DataProvider` shows the loading screen while deleting, so no
screen reads the database as it closes. Another tab with the database open closes it and
returns to sign-in.

### When sync runs

`src/data/sync/engine.ts` runs a sync on app start, when the connection returns (`online`
event), when the app comes back to the foreground (`visibilitychange`), and 3 seconds after
the last of a run of writes. Only one sync runs at a time; a request made during one runs once
more after it. Before each sync it reads `app_config.min_app_version`. An expired session is
refreshed once; if that fails, sync pauses and Settings asks the user to sign in again. After
a network failure it retries when the outbox's backoff ends, or after 30 seconds.

`src/data/sync/supabaseRemote.ts` is the only code that sends sync requests to Supabase. It
uses the client's untyped view, because the engine names tables at runtime; every row is still
checked by the table's Zod schema. It turns off the library's own read retries (decision
0016), and checks every cursor before it reaches a PostgREST filter.

### In the app

`src/data/DataProvider.tsx` opens the signed-in user's database and runs the engine. Screens
use its hooks (`useSyncStatus`, `useOutbox`, `useUnits`, `useSetUnits`, `useDiscard`) and the
food hooks in `src/data/foodHooks.ts`, and never see Dexie or the Supabase client. The header shows a sync badge when something needs
attention. Settings' **Sync** row shows the status (`src/ui/SyncRow.tsx`, decision 0088), and
the section shows the last sync, changes waiting, and refused changes with **Discard**.

The first-run setup (`#/setup`, decisions 0090 to 0093) opens once per start, after that
start's first pull, while the device holds no check-in and the user hasn't skipped it. The
rule is `src/domain/setup.ts`; `src/data/setup.ts` keeps the skip in `meta`; and
`src/ui/setup/useOpenSetup.ts` opens it only from today's log with no dialog open.

### Schema versions

A phone can stay offline for weeks with outbox entries in an old shape. To stay compatible:

1. Each outbox entry records the `schema_version` it was written with.
2. A change clients see ships in two releases. The first adds the new columns, with defaults,
   and accepts both shapes. The second removes the old columns once no client sends the old
   shape.
   A nullable column a version adds is listed in its table's `addedColumns`; push never
   sends it as null, so a device that hasn't set it keeps the server's value (decision 0025).
   Versions up to 0.5.0 dropped columns they didn't know from pulled rows, so a Dexie upgrade
   that adds a column also clears that table's pull cursor, and the next pull reads every row
   again without counting as a resync.
3. The `app_config` table holds `min_app_version`. A client below it shows a required
   **Update** screen and stops syncing, so it can't send a shape the server no longer accepts.
4. Dexie's own schema version upgrades the local tables, with an upgrade test for each version.

## Authentication

- Email and password through Supabase Auth. The session lives in the app's storage, which an
  installed iOS app doesn't share with Safari, so magic links aren't used.
- The app uses only the publishable key (`sb_publishable_…`), which replaces the legacy anon key. Every request carries the user's token, and row-level
  security does the rest.
- Sign-ups are off in the dashboard while there's one user. `PLAN.md`, "Before friends join",
  replaces this with invite codes.
- **Delete account**, last on Settings' **Account** section, signs in again with the password, then calls
  `public.delete_account()`. The function deletes the auth user, and every user table's
  `on delete cascade` removes the rows, only when the JWT's `amr` claim shows a password
  sign-in in the last 5 minutes (decision 0023). The app then deletes this device's database
  and session as sign-out does.

## Calculations

All in `src/domain/`, as pure functions:

| Module | Takes | Returns |
|---|---|---|
| `trend.ts` | Weigh-ins by date, a date range | Trend weight per day |
| `maintenance.ts` | Days' intake, weigh-ins, previous estimate, profile, today | New estimate, or a reason it was skipped or blocked |
| `targets.ts` | Maintenance, goal rate, trend weight, protein setting, calorie floor | kcal and protein targets, and any safety limit applied; a day's kcal band: under, on target up to 5% past it, or over (decision 0066); protein met at or past its target, or what's left (decision 0067) |
| `goal.ts` | Trend weight, goal rate, target weight, and for a preview the estimate and floor | The goal mode, the rate to request, the maintenance band, the projected date, whether a goal lies ahead of the trend, a goal's daily kcal (decision 0035), and where the current goal weight began (decision 0055) |
| `checkin.ts` | The above, the previous check-in, and the profile's settings | Whether a check-in is due, and the values to store |
| `calorieDays.ts` | The daily kcal target, the calorie floor, the higher-calorie days setting | Each weekday's kcal target, and any trimming the floor needed (decision 0033) |
| `dates.ts` | Date strings | Calendar-day arithmetic, with no time zones, and the Monday that starts a day's week |
| `week.ts` | A day, the check-ins, a day's kcal and target | The day's week, the check-in in effect on a day, and how its ring or bar is drawn: the share eaten, full, or past the target with the target marked (decisions 0036 and 0066) |
| `nutrition.ts` | Entries, foods, recipes, servings | Totals, scaling and rounding, use scores, recent, most used, and usual for a meal, a recipe's ingredients scaled to the servings logged, and each macro's share of energy (decision 0068) |
| `limits.ts` | One serving's values and the servings | Whether an entry fits the database's range checks; the limits themselves, checked against the database by `src/data/limits.integration.test.ts` |

The check-in screen calls `runCheckin` with data from Dexie and today's local date, then stores
the result in `checkins` when you save it. Decision 0021 holds the rules.

## Export and import

`src/data/backup/` reads and writes the export file (decision 0022).

- **Export:** `buildExport` collects every live row on this device, including changes not
  yet sent, under a header with `format`, `version`, the export time, the app version, and the
  exporting account's `user_id`.
- **Checks:** `parseExport` refuses a file over 25 million characters, text that isn't JSON,
  another format, a newer version, or any row that wouldn't fit the database, before anything
  is written.
- **Import:** `importData` gives rows new ids when the file comes from another account, then
  writes each row newer than this device's copy, with its outbox entry, in one transaction.
  Rows keep the file's `client_updated_at`, so the server's trigger also keeps newer edits.
- **Screens:** Settings' **Your data** section exports and imports, asking before an
  import with the file's export date and item count. Settings shows a reminder once the last
  export from this device is more than 30 days old, or, on a device that never exported, once
  its oldest log entry or weigh-in is (`src/domain/backup.ts`): the **Your data** row's detail
  says so, and the screen shows a note above **Export data** (decision 0085).

## Offline and updates

- `vite-plugin-pwa` precaches the built files. With `registerType: 'prompt'`, a new
  deployment waits until the user selects **Update** on the **Update available** banner
  (`src/ui/UpdateBanner.tsx`); the app never reloads on its own.
- The service worker registers through `usePwaUpdate()` at the app root (`src/ui/pwa.ts`).
  Importing the plugin's React hook stops it injecting its own registration, so the hook must
  run on every screen.
- `usePwaUpdate()` asks for a new deployment hourly and whenever the app comes back to the
  foreground. It reads the registration's waiting worker itself, at start and after each
  check, because the plugin reports only an update its own tab found. Its `onNeedReload`
  turns off the plugin's reload when another tab's update takes control; the banner stays
  instead, and it also listens for the controller change any other tab's update causes.
  **Update** uses a worker that's already waiting, so it works offline. **Later** hides the
  banner for that version only: a newer deployment, or the next start, shows it again.
- On start, the app calls `navigator.storage.persist()` so the browser doesn't evict the local
  database.
- The app reads `min_app_version` on each sync and blocks syncing when it's too old.
- The precache includes the barcode scanner's WebAssembly decoder (947 kB), so a saved pack
  scans offline.

## Logging by weight

Phase 14, decision 0031. `src/domain/portion.ts` works out a serving's weight from its unit
and converts between an amount and servings. Each log entry copies the food's serving when
logged (`serving_size`, `serving_unit`), so its grams stay right after the food changes.
`src/ui/log/AmountFields.tsx` is one amount field with a unit choice beside it (servings,
g, or oz; servings, ml, or fl oz) and a live preview that, on today, says what's left of
the targets after it (decision 0050); the picker opens it for foods measured by weight, and
the entry dialog for every entry.

## Barcode scanning

Phase 11, decisions 0028 and 0029.

- **Scan** opens the back camera in the picker. `src/ui/log/detector.ts` loads on demand:
  the `barcode-detector` ponyfill on `zxing-wasm`, with its WebAssembly served from the app
  rather than the library's default CDN. iPhone Safari has no built-in `BarcodeDetector`, so
  every browser uses this one. **Enter barcode** takes the same code typed.
- `lookupBarcode` (`src/data/barcodeLookup.ts`) parses the code into its stored form, checks
  your foods through the Dexie index, and only then asks Open Food Facts.
- `src/data/openFoodFacts/lookup.ts` is the app's only network call outside Supabase. It
  sends only the barcode, with no cookies, to the pinned v3.4 API, names the app in an
  `X-User-Agent` header, and gives up after 8 seconds. Any failure counts as unreachable.
- A found product fills the food form per 100 g, or 100 ml when Open Food Facts gives ml,
  for the user to check; **Measured by** switches the unit between g and ml without changing
  the values, since some drinks are listed in g (decision 0042). **Save and log**
  saves the food with its barcode and `catalog_id = 'openfoodfacts'`, so the food keeps the
  ODbL credit, and logs one serving.

## Nutrition labels

Phase 13, decisions 0030, 0040, and 0041. `parseNutritionLabel` (`src/domain/label.ts`)
turns label text into a basis and the four numbers, leaving doubtful values empty; it reads
the layouts Live Text's Copy All produces (rows before the title, kcal apart from its label).
**Read nutrition label** in the picker (`src/ui/log/LabelPanel.tsx`) shows the Live Text
steps and a **Paste** button that reads the clipboard (`navigator.clipboard.readText`), with
a text box for pasting by hand, and fills the food form for checking. The text is read by
the iPhone's own text recognition before it reaches the app; nothing leaves the device.
Photo reading in the app (`tesseract.js`) was removed in 0.31.0, and `usePwaUpdate` deletes
its old `label-reader` cache at start.

## The plate and quick add

Phases 15 and 16, decision 0034.

- **Suggestions:** `quickPicks` (`src/data/log.ts`) gives the picker **Recent**, **Most used**,
  and each meal's **Usually for …** list (`usualForMeal`, the last 60 days), and the use scores
  that group search into **Logged before** and **Your other foods and recipes**.
- **The plate** lives in the picker's state only. `logPlate` (`src/data/logPlate.ts`) reads
  every item and checks it with `entryFits` before writing any, copies built-in items only
  then, and logs each a millisecond apart in one Dexie transaction, so the meal keeps the
  plate's order and a plate logs whole or not at all. A recipe on the plate can be swapped
  for its ingredients. In the picker (phase 26) the plate is a bar at the bottom of the sheet,
  with its count, total, and **Log all**, which opens the plate's own view.
- **Quick add** is a log entry with neither `food_id` nor `recipe_id`
  (`log_entries_at_most_one_source`); `Entry.source` is null for it, so it counts in totals
  and copies with its meal but is never suggested. `min_app_version` is 0.17.0, the first
  version that shows such entries.

## Interface

- **Tokens:** `src/index.css` holds every color, the type scale (`display` to `small`, which
  replace Tailwind's sizes), and the control and card radii, for light and dark, with
  stronger colors under `prefers-contrast: more` on the same page colors (decision 0069).
  `src/ui/theme.node.test.ts` checks text at 4.5 to 1 and control edges and graphics at 3 to
  1 on every surface (7 and 4.5 to 1 with increased contrast), fills on the bar track, and
  the macro colors without full color vision, and fails on palette colors, bracketed colors or sizes, Tailwind's
  sizes, and hand-written buttons, segmented choices, or cards outside the kit.
- **Text size:** the installed app follows the iPhone's text size through
  `font: -apple-system-body` on `html`, for touch devices only; fields stay at 16 pixels or
  more. Components switch layout by their width in rem through container queries, or wrap,
  so large text never overflows (decision 0061); `e2e/text-size.spec.ts` checks the screens
  at 16 to 32-pixel text.
- **Motion:** entrances only (decision 0060): sheets, dialogs, menus, toasts, and backdrops
  play a keyframe from `src/index.css` when they appear, and leave at once. Every animation
  and transition class sits behind `motion-safe:`, so reduced motion turns them all off;
  `src/ui/theme.node.test.ts` checks every class, and `e2e/motion.spec.ts` checks that the
  entrances play, and that nothing starts with reduced motion on.
- **Kit:** `src/ui/kit/` holds the shared components: buttons, cards, rows, the screen
  header (`ScreenHeader` with `HeaderAction`), section headers, disclosures, progress bars,
  stats, badges, step dots, segmented controls, chips, switches, steppers, search, menus (a
  disclosure, decision 0048), the `Sheet` (a modal `<dialog>`, full height on phones, decision 0049), toasts,
  skeletons and empty states (decision 0059), the form pieces (one label, hint, and error
  pattern, decision 0051), and `icons.tsx` (copied from Lucide with its licences, decision
  0045). `kit.test.tsx` and `axe.test.tsx` cover every piece. A component is added when a
  screen first needs one.
- **Charts:** `src/ui/chart/` holds what the charts share (decision 0057): `ticks` for round
  gridline values (with a minimum step), and `useChartReadout` with `indexForKey`, `slotAt`
  (equal slots, for bars), and `nearestAt` (points from edge to edge, for a line), which make
  a chart a slider over its days, picked by tap, sideways drag, click, or keys and announced
  as the slider's value. The intake chart on **Progress** and the weight chart on **Weight**
  (decision 0058) use them.
- **Shell:** `src/ui/Shell.tsx` gives every route a header (title, back on inner screens, one
  action; the log route gets an empty slot that the log screen fills with its **Day
  options** menu through `HeaderAction`), the tab bar with icons, the toast region inside `<main>` (decision 0047), and
  scroll memory (`src/ui/scrollMemory.ts`): the tabs' own screens keep their position for
  the session, and inner screens open at the top. It also holds the leave guards
  (`src/ui/leaveGuard.tsx`, decision 0051): a form with unsaved changes asks before a link,
  browser back or forward, or a reload takes you away. The Settings list and the account
  section, which the shell draws itself, live in `src/ui/settings/`.

### Interface conventions

Rules that the kit and the theme tests don't enforce by themselves:
- **Sizes:** Tailwind's own text sizes (`text-sm` and the rest) don't exist; use the type
  scale. `src/index.css` carries a Biome suppression for the `--text-*: initial` reset that
  removes them. The page's padding is in rem, so content is under 328 pixels wide at large
  text (318 at a 21-pixel root); a fixed-pixel layout must fit that.
- **Colors:** `bg-accent` is allowed only in `src/ui/kit/`, and `variant="danger"` only for
  confirming what can't be undone. Red is for errors and destructive buttons, never for
  food (decision 0066).
- **Dialogs:**
  - A dialog that holds a flow is the kit's `Sheet`. Pass it an `opener`, since Safari
    doesn't focus a tapped button, and a `view`, so focus moves to its title when a view
    change removes the focused control. Other dialogs still use `src/ui/Modal.tsx`, which
    has Chrome's second-Escape gap until they move.
  - React's `autoFocus` does nothing in a field present when a `Sheet` first opens, since it
    runs while the dialog is still shut. Focus such a field in the owner's effect, as
    `WeighInForm` does.
  - When an action takes the opener away, move focus in the owner's effect once the sheet is
    shut, as `WeightView` does after a remove.
- **Feedback and menus:** confirm a success with `useToast().show(...)`, and keep errors
  inline (decision 0047). A menu is the kit's `Menu`. Copy an icon from Lucide into
  `src/ui/kit/icons.tsx` when a screen first needs it (decision 0045).
- **Overlays:** axe's target-size rule (axe-core 4.14) keeps `position: fixed` elements in a
  grid apart from the page's, so a fixed layer doesn't count as covering what's under it.
  Keep an overlay and its panel both fixed, as the kit's `Menu` does (decision 0048).
- **Names:** axe refuses an `aria-label` that differs from a button's visible text. New text
  follows decision 0064's verb table.
- **Keys:** two kit buttons at the same spot in a ternary are one DOM button to React, so
  give them keys when a quick second tap must not reach the other.
- **Forms:** a form that stays shown after its save runs it through
  `guardSave(save, { staysShown: true })` (decision 0052). The profile and units saves go to
  the server, so they return `offline` or `signed_out`; the weigh-in and check-in saves are
  local. A profile form saves only the fields it changed, merged onto the stored row, so an
  older open form can't undo another device's change; a device without a profile fetches the
  server's copy before showing the form (`loadProfile`), since a form started from defaults
  would overwrite it. Birth dates stop at yesterday, because the database checks them against
  the server's UTC date.
- **Settings values** read only this device's profile (`useLocalProfile`), so a device that
  hasn't pulled one shows the old descriptions. A new setting in a plan section needs its
  value in `src/ui/profile/summary.ts`.
- **The check-in:** Plan's cards and the guided steps share `src/ui/checkin/parts.tsx`, so
  change a check-in's wording there. The guided sheet holds the check-in it opened with, and
  closes once that check-in stops being the due one. The **Plan** tab's dot stays hidden
  until this device has pulled check-ins once (`sync_state.lastPullAt`).
- **Backup reminder:** the shell reads it through `useBackupDue`, which catches errors, and
  the backup screen through `useExportReminder`, which doesn't.
- **The picker:** its links that leave it (**Manage foods**, **About**) show only while the
  plate is empty.
- **Claims in text:** each line of `strings.about.privacy` is a claim about the code. A
  change that sends data somewhere new, adds a script, or changes export, sign-out, or
  deletion must change it (decision 0089). CoFID's Open Government Licence needs its
  attribution statement wherever its values show; the picker and the food editor carry it.
- **First load:** the budget is 250 kB (decision 0044), and `npm run bundle:check` reports
  what's used. A new screen of any size loads on demand, as the log, food, and backup screens, the barcode scanner, and
  the built-in food list do.
- **Known limit:** at a reached goal, the switch to maintenance writes the whole local
  profile row, as every profile save does (phase 18).

## Hosting and environments

| Environment | Front end | Database |
|---|---|---|
| Local | `npm run dev` | Local Supabase in Docker |
| CI | Production build served by Playwright | Local Supabase in the CI runner |
| Production | GitHub Pages, `/calorithm/` base path, hash routes | Hosted Supabase free plan |

A staging Supabase project and a host that can send security headers come later. See the growth
checklists in `PLAN.md`.

## Failure modes

| Failure | Effect | Handling |
|---|---|---|
| No connection | Nothing visible | Writes queue in the outbox and sync later. |
| Supabase paused or down | Sync fails | The app keeps working; a quiet status shows the last sync time. |
| Constraint or policy rejects a write | One entry can't sync | Marked failed and shown to the user with the reason. |
| Local storage evicted | Local data lost | Pulled again from Supabase after sign-in; unsent writes are lost, which `storage.persist()` guards against. |
| Two devices edit one row offline | One edit lost | The later `client_updated_at` wins. |
| Device offline more than 90 days | Missed deletes | Full resync before the next sync. |
| Sign-out with unsent changes | Changes lost | Warning and an export offer first. |
| App too old | Sync stops | A required **Update** screen. |
