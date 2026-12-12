# Development

Commands, branches, commits, PRs, and releases.

## Prerequisites

- Node.js 26, the LTS line in `.nvmrc`
- Docker, for local Supabase
- Git and the GitHub CLI (`gh`)
- `jq`, used by the Claude Code hooks

## Commands

| Command | Does |
|---|---|
| `npm ci` | Install exact dependency versions from the lockfile |
| `npm run dev` | Start the app at `http://localhost:5173/calorithm/` against local Supabase |
| `npm run build:local` | Production build with the local Supabase keys, for the end-to-end tests |
| `npm run db:start` | Start local Supabase in Docker |
| `npm run db:stop` | Stop it |
| `npm run db:reset` | Rebuild the local database from migrations and `seed.sql` |
| `npm run db:types` | Regenerate `src/data/database.types.ts` |
| `npm run test` | Unit tests |
| `npm run test:db` | pgTAP database tests |
| `npm run test:e2e` | Playwright end-to-end tests with axe |
| `npm run check:fast` | Type check, `biome ci`, and unit tests: run before each commit |
| `npm run check:full` | Everything, plus the build and bundle size check: run before each PR |
| `npm run screenshots` | Every screen and main dialog at 360 pixels in both themes, into `screenshots/`, for reviewing UI changes (local Supabase must be running) |
| `node scripts/make-icons.mjs` | Render the PNG app icons from `public/icon.svg` |

## Adding a database change

1. Create the migration:

   ```sh
   npx supabase migration new WHAT_IT_DOES
   ```

   `WHAT_IT_DOES` is a short `snake_case` description, for example `add_days_table`.
2. Write the SQL: table, constraints, `updated_at` trigger, row-level security, and policy.
3. Write pgTAP tests in `supabase/tests/`.
4. Apply it locally:

   ```sh
   npm run db:reset
   ```

5. Regenerate the types:

   ```sh
   npm run db:types
   ```

6. Add the table to the Dexie schema with a new Dexie version and an upgrade test.

Never edit a migration that's on `main`. Fix it with a new one.

## Branches and commits

- Branch from `main` as `feature/`, `fix/`, or `chore/` plus a short slug.
- Commit messages are a short imperative sentence with no period, for example
  `Add pull overlap to sync`.
- Each commit passes `npm run check:fast`.

## Pull requests

- One PR is one phase or a clear part of one, ideally under 400 changed lines excluding
  generated files and lockfiles.
- Fill in `.github/pull_request_template.md`.
- `npm run check:full` must pass; the hook runs it before the PR opens. CI is paused during
  the redesign phases (see `.github/workflows/ci.yml`); when it's on, it must pass too. The
  user reviews and squash-merges.

## Releases

- Every merge to `main` deploys to GitHub Pages; once CI is back on, only after CI passes. The hosted setup is in
  `docs/production.md`.
- The user applies hosted migrations before merging a PR that needs them, and only migrations
  that work with the app version already deployed. See `docs/architecture.md`, "Schema
  versions".
- Raising `min_app_version` is a migration of its own, made after the new app version is live.

### Versions and tags

- A PR that changes what users get bumps `version` in `package.json` with
  `npm version X.Y.Z --no-git-tag-version`, which also updates `package-lock.json`. Docs,
  tests, and CI changes don't bump it, unless the release must deploy for its own sake: 0.2.0
  only changed CI, and was bumped so a new deployment could show the update prompt.
- Before 1.0.0: bump the minor number (`0.2.0` to `0.3.0`) for a feature or a change in
  behavior, and the patch number (`0.2.0` to `0.2.1`) for a fix.
- After a successful deploy, the **Deploy** workflow tags the deployed commit `vX.Y.Z`, so
  `git tag` lists every bumped version that went live. A deploy without a bump leaves the
  existing tag where it is, so that build has no tag, and the run shows a warning.
- The app compares this version with `app_config.min_app_version` before every sync, and
  writes it into each export file.

## Dependency updates

Decision 0038 sets the schedule:

- Routine updates run every 3 months (next: early March 2027): minor and patch versions in
  one PR, and each major version in a PR of its own.
- Once a month, `npm audit --omit=dev` checks the packages that ship. A finding there is
  updated at once.
- Every upgrade needs the user's approval, and a release must be at least 7 days old
  (`npm view PACKAGE time`) before it's proposed.

## Environment variables

| Variable | Holds | Where it's set |
|---|---|---|
| `VITE_SUPABASE_URL` | The Supabase project URL | Read from `supabase status` locally; a GitHub Actions secret for deploys |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key (`sb_publishable_…`) | Same |

`scripts/with-local-env.mjs` passes the local values to `npm run dev` and `npm run build:local`,
so local work needs no `.env` file. `.env.example` lists the names with no values. The secret
and service-role keys are never used by the app.

## Local Supabase

- **Ports:** the API runs on `55321` and Postgres on `55322`, instead of Supabase's defaults
  (`54321` and up), so this project can run beside another local Supabase project.
- **Seed users:** `supabase/seed.sql` creates `seed.user@calorithm.test`,
  `second.user@calorithm.test`, and the other synthetic users it lists, all with password
  `Local-Seed-Pass-2026`. They exist only in local databases. `screens.user` belongs to
  `npm run screenshots`, which replaces its history on each run; no test uses it.
  `layout.user` has one seeded check-in (2000-01-01), so the log screen's fit test sees
  target bars on any later day.
- **Auth settings:** `supabase/config.toml` turns sign-ups off and requires passwords of at
  least 12 characters with upper case, lower case, and digits, matching the hosted project.

## Working notes

Lessons from earlier phases that still apply.

### Git and pull requests

- **Pushing:** git has no stored GitHub credentials, and the global git config stays
  untouched, so push and fetch with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push` (or
  `fetch`). Push in a command of its own: the Bash guard reads a space and a plus after a
  push as a forced refspec.
- **Committing:** the commit hook checks the whole command before it runs, so a command that
  edits files and then commits runs nothing when the hook blocks. Edit in one command, and
  commit in the next.
- **Before a PR:** run `npm run db:reset`, then `check:full`. The browser tests' random days
  collide after many local runs, and `check:full` compares the generated types and the pgTAP
  tests with the branch's migrations.
- **Waiting for checks:** don't end a turn while `check:full` runs in the background. The
  stop hook's own `check:fast` then collides with it on Vitest's coverage folder and reports
  a failure that isn't one.
- **Stacked PRs:** build each PR on its own branch on top of the last, and open and merge
  them in order. After each squash merge, rebase the next branch with
  `git rebase --onto main OLD_TIP NEXT_BRANCH`. `OLD_TIP` is the commit the next branch was
  built on: `gh pr merge --delete-branch` deletes the local branch, so note each branch's tip
  with `git log --oneline` before starting. Once a branch is rebased, the branch after it
  still sits on its old tip; rebasing onto the wrong one replays the earlier PRs and
  conflicts everywhere. Run `npm run db:reset` on each branch before `gh pr create`.
- **After a merge:** the newest run in `gh run list` can still be the previous deploy; wait
  for the run titled with the merged PR.
- **`/security-review`** needs `origin/HEAD`; in a fresh clone, run
  `git remote set-head origin main`.

### Hosted Supabase

- **Migrations:** a PR with a migration waits until the user applies it to the hosted
  project (`docs/production.md`, step 6, with the VPN off). The user runs the commands Claude
  gives, from the branch that holds the migration, since every push to `main` deploys.
- **Checking an applied migration:** read the columns through the public API with the
  publishable key (the URL and key are in the live bundle). A missing column returns 42703
  ("does not exist"), and an existing one 42501 (permission denied for anonymous requests).
  A migration that only changes a constraint can't be confirmed this way; rely on the user's
  `migration list --remote`.
- **The CLI targets local by default:** Supabase CLI 3.x commands such as `db push` and
  `migration list` act on the local database unless given `--remote`, even with a project
  linked. The first hosted push (2026-11-21) went to local Docker for this reason.
- **Keys:** local Supabase accepts a wrong publishable key, and hosted refuses it with
  `Invalid API key` (checked 2026-11-21). Test key handling against hosted.
- **The hosted test account** (the user knows which) holds the user's phone entries and a
  few test foods. Never delete it or its data without the user's approval.

### Local environment

- **Local Supabase** must be running (`npm run db:start`) for `npm run dev`, `check:full`,
  the browser tests, and `npm run screenshots`.
- **Service workers:** another project's service worker at `localhost:4173/` can take over
  the page. Use a private window, or unregister it in the browser's developer tools.
- **React's development double-run** isn't covered by the browser tests, which run a
  production build. After changing `DataProvider`, also check `npm run dev` for console
  errors.
- **Open Food Facts** allows 15 product reads a minute per IP address; probing it by hand
  hits that quickly.
- **npm 11** holds back `fsevents`'s install script; it's optional and not needed.

### Screenshots

`npm run screenshots` shoots every screen into `screenshots/`:
- It writes `screens.user`'s history through `docker exec` by the database's UTC date, so
  runs either side of UTC midnight differ in data. Compare before and after on the same UTC
  day, and only the shots a change touches.
- It runs a development server on port 5199 from the live source, so don't edit while it
  runs; for before shots on a branch, stash the changes first. It refuses to run while
  something serves that port, and stops the server on exit and on Ctrl+C.
- It empties `screenshots/` first, even when it stops early. A failed shot is reported, and
  the rest still run.
- The history has no day over its target, no day past its protein target, and no check-ins
  before today, and the gallery's goal line always sits at its start. To check such states,
  insert synthetic rows for `screens.user` on the device's local date through
  `docker exec supabase_db_calorithm psql`, then shoot from a development server on another
  port with a scratch Playwright script. The next `npm run screenshots` rewrites those rows.
