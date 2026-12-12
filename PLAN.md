# Calorithm plan

Calorithm is a personal calorie and macro tracker (kcal, protein, carbs, and fat). It logs
food and weight, and it estimates maintenance calories each week from your intake and weight
trend, then adjusts your kcal and protein targets. Carbs and fat are totals, not targets
(decision 0025).

It starts with one user, but it's built so friends, and later paying customers, can use it
without a rewrite. The work that's cheap now and hard to add later is in this plan's build
steps. The rest waits in the checklists under "Growth checklists".

## Defaults

- **Stack:** Vite, React, TypeScript, Tailwind v4, vite-plugin-pwa, and GitHub Pages. The app installs on a phone.
- **Storage:** IndexedDB on the device through Dexie is the source of truth. Supabase (Postgres)
  is the sync copy, so data reaches other devices. The free plan is enough for one user.
- **Sign-in:** email and password through Supabase Auth. Sign-ups are turned off after your
  account exists, and row-level security limits every table to its owner. No magic links: on
  iOS they open in Safari, which doesn't share storage with the installed app.
- **Development database:** local Supabase in Docker through the Supabase CLI, run with `npx`.
  Schema changes are SQL migrations in `supabase/migrations/`.
- **Food data:** your own foods and recipes, a small built-in list (`docs/catalog.md`),
  barcodes looked up on Open Food Facts, and labels read with Live Text. A shared catalog is
  in the checklist for customers.
- **Units:** kilograms and kilocalories, with pounds available as a setting.
- **Text and formats:** all interface text lives in one file, and numbers and dates are
  formatted with `Intl`, so translation can be added later without touching every screen.
- **Accessibility:** every screen meets WCAG 2.2 AA, checked by axe in the browser tests.

## Front-end libraries

| Concern | Choice | Why |
|---|---|---|
| Local data | Dexie | A small, typed wrapper over IndexedDB, with live queries that refresh the screen on change. |
| Validation | Zod | Checks form input, JSON imports, and rows arriving from sync. |
| Dates | `date-fns` | Local calendar dates are the most common source of bugs in calorie apps. |
| Charts | Hand-written SVG | A trend line and dots don't justify a chart library's bundle size. |
| Routing | Bottom tabs with hash routes | GitHub Pages can't serve paths a single-page app creates, so plain paths break on refresh. |
| Lint and format | Biome | One fast tool instead of ESLint plus Prettier. |
| Accessibility checks | `@axe-core/playwright` | Runs an accessibility scan on each screen in the browser tests. |

TypeScript runs with `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`.

## Local-first sync

The app reads and writes only the local Dexie database, so every screen works the same online
or offline, and a background sync moves changes to and from Supabase. Each user has their own
local database, deleted at sign-out. `docs/architecture.md`, "Sync", explains the outbox,
pulls, conflicts, deletes, and schema versions.

## Data model

| Table | Holds |
|---|---|
| `profile` | Height, birth date, sex, activity level, units, goal rate, protein g per kg, calorie floor, higher-calorie days (decision 0033), and target weight (decision 0035). |
| `foods` | Name, serving size and unit, kcal, protein, carbs, and fat per serving, archived flag, and the built-in item (`catalog_id`) or barcode it came from. |
| `recipes` and `recipe_items` | A recipe's name and serving count, and the foods and amounts in it. |
| `log_entries` | Date, meal, a food or recipe (or neither, for a quick add: decision 0034), servings, the food's serving, and kcal, protein, carbs, and fat copied at log time. |
| `days` | Date and a **day complete** flag, set when you've logged everything you ate that day. |
| `weights` | Date and weight in kg, one row per day. |
| `checkins` | Week start, maintenance estimate, the kcal and protein targets set, the inputs used, and the goal mode with its target weight (decision 0035). |
| `app_config` | The minimum supported app version. Readable by everyone, written only by migrations. |

Log entries copy their values when you log them, so editing a food later doesn't rewrite past
days.

Rules every user table follows:

- **Keys:** a `uuid` primary key created on the device.
- **Owner:** a `user_id` column with a row-level security policy written as
  `user_id = (select auth.uid())`, so the check runs once per query, not once per row.
- **Sync columns:** `updated_at`, set by a trigger to server time and used for pulling;
  `client_updated_at`, set by the device and used for conflicts; `deleted_at` for soft
  deletes, so deletions reach other devices; and `schema_version`, the shape the device wrote.
- **Dates:** food and weight dates are `date` values from the device's local day, never
  `timestamptz`, so a snack at 00:30 or a log made while traveling lands on the right day.
- **Numbers:** kcal is `integer`, protein `numeric(6,1)` (`numeric(7,1)` on log entries,
  which hold many servings), and weight `numeric(5,2)`. No floats.
- **Uniqueness:** `weights` and `days` have a unique index on `(user_id, date)`.
- **Database checks:** `CHECK` constraints, `NOT NULL`, and foreign keys enforce the rules, so a
  modified client can't write bad data. For example: `kcal >= 0`, `protein >= 0`,
  `servings > 0`, and weight between 20 and 400 kg.

TypeScript types for every table come from `supabase gen types typescript`, and CI fails if
they don't match the migrations.

## Features

The user's scope: macros only (kcal, protein, carbs, and fat), no AI logging, no bulk food
database, and Indian foods with no beef or pork.

| Area | What it does |
|---|---|
| Food log | Add foods with kcal, protein, carbs, and fat per serving, and log them by serving or by weight. Re-log from **Recent**, **Most used**, and what you usually eat for the meal. Build a meal on a plate and log it at once, or quick add a one-off meal by its numbers. Copy a whole meal from an earlier day. Mark a day complete. |
| Finding foods | A built-in list of Indian home foods, gym staples, groceries, and spices (USDA FoodData Central and CoFID). Barcode scanning with Open Food Facts. Nutrition labels copied with the iPhone's Live Text and pasted in. |
| Recipes | Build a recipe from foods and set how many servings it makes. Log a fraction of it, or swap it on the plate for its ingredients. Totals come from the ingredients. |
| Weight | One weigh-in per day. The chart shows raw weigh-ins and a smoothed trend line. |
| Targets | Daily kcal and protein targets with progress bars. You set a goal rate, for example −0.5 kg a week, within the safety limits, and a goal weight with a projected date; keeping a weight holds the trend inside a band around it (decision 0035). Higher-calorie days give chosen weekdays more kcal, with the same weekly total (decision 0033). |
| Weekly check-in | Every 7 days the app estimates maintenance calories, shows how the estimate changed, and updates your targets. |
| Export and import | Download all your data as JSON, as a backup that doesn't depend on Supabase, and restore it from that file. The file carries a format version, and a Zod schema checks it on import. Settings reminds you when the last export is more than 30 days old. |
| Delete account | Deletes every row you own, your local database, and your sign-in account, after you enter your password to confirm. GDPR and Apple's App Store both require this. |
| Updates | When a new version is deployed, the app shows an **Update available** prompt and never reloads on its own. Below the minimum supported version, the update is required. |

## How the numbers work

1. **Trend weight:** an exponential moving average. Each weigh-in moves the trend 10% of the
   way toward it. Days without a weigh-in carry the trend forward.
2. **Starting maintenance estimate:** the Mifflin-St Jeor formula from height, weight, age, and
   sex, times an activity factor. Used only until about 2 weeks of your own data exist.
3. **Weekly estimate:** average daily intake over the last 28 days, plus 7,700 kcal for each
   kilogram the trend fell (minus 7,700 kcal for each kilogram gained), spread across the days
   in the window. Only days marked complete count toward the intake average, because a
   partly logged day pulls the estimate down. A week with fewer than 4 complete days skips
   its update.
4. **Smoothing the update:** the new estimate is blended with the previous one and moves at
   most 150 kcal a week, so one off week doesn't swing your targets.
5. **Targets:** calories = maintenance + (goal rate in kg a week × 7,700 ÷ 7). Protein = a
   grams-per-kg setting (1.6 to 2.2) times trend weight.
6. **Safety limits:** the calorie target never goes below the calorie floor (1,200 kcal by
   default, adjustable in the profile), and the goal rate is capped at 1% of trend weight a
   week, for losing or gaining. When a limit changes a target, the check-in says so.
7. **Goal weight and keeping a weight:** the check-in heads for the goal weight at the goal
   rate, and switches to keeping that weight once the trend reaches it. Keeping a weight holds
   the trend within 1.5% of it, at least 1 kg, either side: inside, the rate is 0; outside, it
   steers back at 0.25% of trend weight a week (decision 0035).

All calculations live in `src/domain/` as plain TypeScript functions. The database stores
inputs and results; it doesn't run the calculation.

## Free-plan safeguards

- **Pausing:** a free Supabase project pauses after a week with no requests. The app keeps
  working from local data while it's paused, and sync resumes once you restore the project. A
  weekly GitHub Actions job that reads one row keeps the project awake.
- **Backups:** check in the Supabase dashboard whether the free plan gives you downloadable
  backups. Until that's confirmed, the JSON export and its reminder are the backup.

## Growth checklists

These aren't built now. Each one can be added without changing the data model.

### Before friends join

- [ ] **Invite-only sign-up:** an `invites` table of codes, checked by a Supabase Auth hook or
  Edge Function, replaces turning sign-ups off.
- [ ] **Email sending:** connect a custom SMTP provider such as Resend. Supabase's built-in
  email sends only a few messages an hour (exact limit unverified).
- [ ] **Password reset and email confirmation:** complete flows in the app, with Playwright
  tests.
- [ ] **Error tracking:** Sentry's free plan with source maps, with food names and weights
  removed from reports because they're health data.
- [ ] **Staging:** a second Supabase project. Migrations reach production only through CI
  (`supabase db push`), never by hand.
- [ ] **Dependency and security hygiene:** Dependabot PRs and a `SECURITY.md` file.

### Before customers

- [ ] **Paid Supabase plan:** daily backups and no pausing. The Pro plan was about $25 a month;
  check current pricing.
- [ ] **Hosting with security headers:** move from GitHub Pages to Cloudflare Pages or Vercel
  with a custom domain, so the app can send a Content Security Policy and other headers.
- [ ] **Privacy and legal:** diet and weight data likely count as health data, a special
  category under GDPR. Add a privacy policy, explicit consent, a data region choice, terms of
  service, a medical disclaimer, and an 18+ age check, reviewed by a lawyer.
- [ ] **Shared food catalog:** a read-only `catalog_foods` table filled from Open Food Facts or
  USDA data. Users' own foods stay in `foods`, and log entries already copy their values.
- [ ] **More sign-in options:** Sign in with Apple and Google, and Cloudflare Turnstile on
  sign-up.
- [ ] **Payments:** Stripe, with an `entitlements` table that an Edge Function updates from
  Stripe's webhooks.
- [ ] **App stores:** wrap the PWA with Capacitor. Local-first storage carries over unchanged.
- [ ] **Product analytics:** PostHog, opt-in only.

### Not planned until a real need appears

Teams, sharing between users, an admin panel, a feature-flag service, microservices, and a
custom backend. Supabase with Edge Functions handles thousands of users.

Build phases and their status are in `docs/phases.md`; the README lists every other document.
