# Calorithm

A calorie and macro tracker (kcal, protein, carbs, and fat) that installs on your phone and
works offline. Every week it estimates your maintenance calories from what you ate and how
your weight trended, then sets your kcal and protein targets for the next week.

**Status:** live at [rishav30194.github.io/calorithm](https://rishav30194.github.io/calorithm/)
for invited accounts; sign-ups are off. Phases 1 to 11 and 13 to 37 are done, cleanup phases
38 to 41 come next, and phase 12 (a review against MacroFactor) is on hold; see
[the phase plan](docs/phases.md).

## Features

- **Food log:** log foods and recipes with kcal, protein, carbs, and fat, by serving or by
  weight in g or oz (ml or fl oz for drinks), with a preview of what each amount comes to
  and what's left of today's targets after it. Change an amount with − and +, by half a
  serving, 10 g or ml, or half an oz or fl oz, or type it. Re-log recent and frequent foods with one
  tap, and copy meals from earlier days. The day's total shows each macro's share of
  energy, which opens to a split bar, when every food has carbs and fat set.
- **Meals at once:** put several foods on a plate, adjust each amount, and log them together;
  the picker offers what you usually eat for that meal, and its title switches the meal
  without closing it.
- **Quick add:** log a one-off meal by its kcal and protein without saving a food, or swap a
  recipe on the plate for its ingredients to adjust them for one meal.
- **Built-in foods:** common Indian home foods, gym staples, groceries, and spices, ready to
  pick without typing numbers. Values come from USDA FoodData Central and CoFID, and the
  few estimates are labelled.
- **Barcode scanning:** scan a packaged food to fill it in from Open Food Facts, in g or ml.
- **Nutrition labels:** copy a label, or a photo of one, with the iPhone's Live Text and tap
  Paste to fill in the food form.
- **Week strip:** the log shows the week, each day's kcal against its target as a ring and a
  dot under each day you logged; tap a day or swipe to move between days, tap the day's
  title to pick any day, and tap **Today** to come back. Feedback stays neutral: never red for food, up to 5%
  over reads as on target, and past that the ring and bars run to the amount eaten with the
  target marked. Protein is a goal: past its target it reads as met, never over.
- **Editing the log:** select entries to copy, move, or remove them, or make a recipe of
  them; copy a whole day into another; see what's left of today's targets.
- **Weight trend:** daily weigh-ins with a smoothed trend line that ignores day-to-day water
  swings, charted over 1 week to all time with the average and change over the range, a
  chart you can tap, drag along, or step through a day at a time; every weigh-in listed by
  month, each opening the weigh-in sheet to change or remove it.
- **Adaptive targets:** a weekly check-in on the Plan tab estimates maintenance from your own
  data and adjusts calorie and protein targets, within safety limits; a dot on the tab says
  when one is due, and it walks through your week, the new estimate, and the new targets
  before you save.
- **Goal weight:** losing or gaining heads for a goal weight, with the daily kcal, a
  projected date, and a line from where the goal began with today's trend on it; keeping a weight holds the trend within 1.5% of it and steers back slowly
  when it drifts out.
- **Higher-calorie days:** pick weekdays that get more kcal; the other days get less, so the
  week's total stays the same.
- **Progress:** a Progress tab shows this week's kcal and protein against each day's
  targets, with the week's average; the last 30 days of kcal against the target and the
  maintenance estimate, as a chart you can tap, drag along, or step through a day at a
  time; and calendars of the days you weighed in and marked complete.
- **Clear to use:** every screen names itself and has a way back, the tabs keep their
  place, saves and copies confirm with a short message, and both themes meet WCAG contrast
  for text and controls, with stronger colors when the device asks for more contrast.
- **Getting started:** a first-run setup walks a new account through units, profile, a
  first weigh-in, a goal, and the first targets. It can be skipped, and reopens from
  Settings.
- **Settings:** grouped lists that show each setting's value, the food library, sync status,
  and **About** with the version, the data credits, and a short privacy note.
- **Offline first:** everything works without a connection and syncs between devices when one
  returns.
- **Your data:** export everything as JSON, with a reminder in Settings once the last export is
  over 30 days old, import it back, or delete your account.

## Tech stack

| Layer | Choice |
|---|---|
| App | React, TypeScript (strict), Vite, Tailwind v4, `vite-plugin-pwa` |
| On the device | Dexie (IndexedDB) as the source of truth, Zod at every boundary |
| Scanning | `barcode-detector` (ZXing WebAssembly) |
| Food data | Built-in list from USDA FoodData Central and CoFID; Open Food Facts for barcodes |
| Backend | Supabase: Postgres with row-level security, and Auth |
| Tests | Vitest, fast-check, pgTAP, Playwright with axe |
| Delivery | GitHub Actions, GitHub Pages |

## Getting started

You need Node.js 26 (see `.nvmrc`), Docker, and Git. Local work needs no `.env` file: the
scripts read the local Supabase URL and key from `supabase status`.

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Start local Supabase. The first start downloads its Docker images:

   ```sh
   npm run db:start
   ```

3. Start the app:

   ```sh
   npm run dev
   ```

4. Open `http://localhost:5173/calorithm/` and sign in as the synthetic seed user:
   `seed.user@calorithm.test` with password `Local-Seed-Pass-2026`.

The package scripts are listed in [CLAUDE.md](CLAUDE.md), "Commands"; [the development
guide](docs/development.md) covers the rest of the workflow.

## Documentation

| Document | What it covers |
|---|---|
| [PLAN.md](PLAN.md) | Product scope, data model, and how the numbers work |
| [docs/architecture.md](docs/architecture.md) | How the app is built, and how sync works |
| [docs/phases.md](docs/phases.md) | Build phases, acceptance criteria, and status |
| [docs/decisions/](docs/decisions/) | Architecture decision records |
| [docs/catalog.md](docs/catalog.md) | How the built-in food list is built, and its sources |
| [docs/development.md](docs/development.md) | Database changes, PRs, releases, and working notes |
| [docs/production.md](docs/production.md) | Hosted setup, deployment, and the live checks |
| [docs/testing.md](docs/testing.md) | Test strategy and the cases each layer covers |
| [docs/security.md](docs/security.md) | Threat model, privacy, and data handling |
| [docs/ai-workflow.md](docs/ai-workflow.md) | How AI-assisted development is run and checked |
| [CLAUDE.md](CLAUDE.md) | Rules for Claude Code in this repository |
| [HANDOVER.md](HANDOVER.md) | Next steps, open questions, and warnings for the next session |

## Health notice

Calorithm gives estimates, not medical advice. Talk to a doctor before large changes to your
diet, especially if you are pregnant, under 18, or have a medical condition or a history of
eating disorders.
