# 0044. First-load JavaScript budget raised to 250 kB

- **Status:** Accepted
- **Date:** 2026-12-03
- **Supersedes:** none

## Context

`scripts/check-bundle.mjs` fails `check:full` when the JavaScript needed for the first
screen passes its budget, gzipped. The budget was 200 kB from phase 1. At 0.34.0 the first
load is 191.8 kB, so 8.2 kB is left, and the UI phases (23 to 29) add shared components,
icons, a header, a tab bar, and toasts that every screen needs at once.

What the first load holds, from the build's source map (2026-12-03; shares of the minified
bytes scaled to the gzip total, so each figure is an estimate):

| Part | About |
|---|---|
| `react-dom`, `react`, and `scheduler` | 64 kB |
| Supabase: auth 29 kB, realtime and phoenix 17 kB, storage 7 kB, PostgREST 5 kB, client 3 kB, iceberg and functions 2 kB | 63 kB |
| Dexie | 29 kB |
| Zod | 9 kB |
| `src/strings.ts` (every screen's text) | 7 kB |
| The app's own code loaded at start (`src/data`, sync, domain, shell) | 14 kB |

The screens themselves already load on demand. The app never calls Supabase's realtime,
storage, or functions clients, but `createClient` bundles them: about 26 kB of the first
load is code that never runs.

## Decision

The budget is 250 kB gzipped. The UI phases build within it, and each PR still reports its
size change.

## Alternatives

| Option | Why not |
|---|---|
| Keep 200 kB and fit the UI work in 8 kB | Too tight for a component kit and icons; every UI PR would turn into size work |
| Keep 200 kB and first drop the unused Supabase clients (use `@supabase/auth-js` and `@supabase/postgrest-js` directly) | Saves about 26 kB, but changes dependencies and the sign-in and sync clients, which needs its own plan, tests, and approval; it can still follow |
| 300 kB or no budget | Removes the pressure that keeps big libraries loading on demand |

## Consequences

- The UI phases have about 58 kB of room.
- The first visit and each update download and parse a little more. The service worker
  caches the files, so later launches don't download them again.
- Worth revisiting when the first load passes 230 kB, or if dropping the unused Supabase
  clients is planned: that would bring it back near 166 kB.
