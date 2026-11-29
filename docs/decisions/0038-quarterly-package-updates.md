# 0038. Package updates every 3 months, with a monthly audit of shipped packages

- **Status:** Accepted
- **Date:** 2026-11-29
- **Supersedes:** none

## Context

Every dependency is pinned to an exact version, and each upgrade needs the user's approval.
On 2026-11-29, `npm outdated` listed 15 newer versions, but only two of those packages ship
to the phone (`@supabase/supabase-js` and `barcode-detector`); the rest are build and test
tools. None of the upgrades was needed for a feature or a known bug. Reviewing each release
as it appears costs a session every week or two for little gain. CI, which runs
`npm audit --omit=dev`, is paused, so nothing checks the shipped packages for advisories on
its own.

## Decision

Routine package updates happen every 3 months, starting in early March 2027, in a few PRs:
minor and patch versions together, and each major version on its own. Between those,
`npm audit --omit=dev` runs once a month; a finding in a shipped package is updated at once,
outside the schedule. An update is also made early when a feature or a bug fix needs it, or
when the hosted Supabase service needs a newer client. Every upgrade still needs the user's
approval, and a release must be at least 7 days old before it's proposed.

## Alternatives

| Option | Why not |
|---|---|
| Update as releases appear | Constant small sessions; most releases are test tools that never reach users |
| Every 3 months with no check between | A security fix in a shipped package could wait up to 3 months, while the app holds health data |
| Update only when something breaks | Versions drift far apart, so one later upgrade carries many breaking changes at once |

## Consequences

- A long `npm outdated` list between updates is expected, not overdue work.
- Each quarterly update is larger: more release notes to read, and more changes in one
  `check:full` run.
- The monthly audit takes seconds and changes nothing; it depends on a session running it
  while CI is paused.
- Revisit when CI is turned back on (its audit then runs on every PR), or when friends start
  using the app, when a faster security cadence may be worth it.
