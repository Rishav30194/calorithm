# 0091. The setup is done at the first check-in, and a skip stays on the device

- **Status:** Accepted
- **Date:** 2026-12-12
- **Supersedes:** none

## Context

The first-run setup (decision 0090) needs to know whether it's still needed, and whether the
user has already said no to it. The redesign phases (30 to 37) add no stored data. The user
chose both answers on 2026-12-12, each the recommended option, and allowed one exception to the
no-new-stored-data rule for the skip.

## Decision

- **Done** means the first check-in is saved. It's worked out from the check-ins, with no flag
  stored. A complete profile alone isn't done: without a check-in, the app still has no
  targets.
- **Skip** is remembered as `setupSkipped`, the local day of the skip, in the device-only Dexie
  `meta` table beside `lastExportDay`. It isn't synced and needs no schema change, since `meta`
  is keyed by any string. A skip only stops the setup from opening by itself; Settings still
  offers it until the first check-in.

## Alternatives

| Option | Why not |
|---|---|
| Done when the profile is complete | Leaves the user without targets, the dead end the setup exists to remove. |
| A stored "setup done" flag | Can disagree with the data, such as after an import, and would need a synced column. |
| Skip in the profile, synced | A schema change in a phase that adds none; and skipping on one device needn't skip on another. |
| Skip in `localStorage` | Not per user, so a second account on the device would inherit it; `meta` is in the user's own database. |
| No skip remembered | The setup would open at every start until the first check-in. |

## Consequences

- Signing out deletes this device's database, so a skip is forgotten with it, and the setup
  opens again after the next sign-in if there's still no check-in.
- A new device opens the setup again for a user who skipped it elsewhere.
- Importing a backup with check-ins ends the setup, since the check-ins are what count.
