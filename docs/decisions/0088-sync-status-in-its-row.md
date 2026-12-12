# 0088. Sync's Settings row shows the status and opens the screen only for a problem

- **Status:** Accepted
- **Date:** 2026-12-11
- **Supersedes:** none

## Context

Phase 36 asks that Sync's status show in its Settings row and that the Sync screen open only
for problems. Since decision 0087, the row has been a link with a fixed description, "What has
synced and what's waiting", so seeing whether anything was waiting meant opening the screen.
The header badge (`SyncBadge`) already shows a short note while something needs attention,
and nothing while all is well.

## Decision

- **Text:** the row shows one status on its trailing side, the first that applies:

  | State | Row text | Row |
  |---|---|---|
  | Refused changes | "2 sync problems" | Link to the Sync screen |
  | Session expired | "Sync paused" | Link |
  | Waiting changes couldn't be read | "Sync status unknown", or "Offline" while offline, as the badge says | Link |
  | Offline | "Offline", or "Offline · 3 waiting" | Plain |
  | Changes waiting, even while a sync sends them | "3 waiting" | Plain |
  | Syncing with nothing waiting | "Syncing…" | Plain |
  | Never synced | "Not synced yet" | Plain |
  | Waiting changes still loading | "Checking…" | Plain |
  | All synced | "Synced 5 minutes ago" | Plain |

  The problems use the badge's wording, so the header and the row agree. Under a minute the
  row says "Synced just now", since the time alone reads "now" and "Synced now" reads as a
  command.
- **Link or plain:** the row links to the Sync screen only for the three problems, which the
  screen explains or fixes: it lists refused changes to discard, says to sign in again, and
  offers **Try again** for an unreadable outbox. Otherwise the row is the kit's new `InfoRow`:
  a list item with the title and value, nothing to tap, and no chevron. `#/settings/sync`
  still opens the screen.
- **Before the counts load:** the row shows only what needs no count (offline, syncing, or
  never synced), and "Checking…" in place of the last sync, since changes may still be
  waiting. Once a refused change loads, the row becomes a link.
- **Waiting over syncing:** the count shows until the changes go, as the Sync screen's does;
  "Syncing…" alone would hide them for the length of the push, and the header badge already
  says "Syncing".
- **Time:** the row re-renders every 30 seconds, as the Sync screen does, in its own component
  (`SettingsSyncRow` in `SignedIn`), so the clock doesn't re-render the whole app.
- **Announcements:** the row isn't a live region. The badge, a status region, already announces
  problems; a live row would read out "Synced 1 minute ago" every 30 seconds.

## Alternatives

| Option | Why not |
|---|---|
| The row always links to the Sync screen | The scope asks for the screen only for problems; while all is well the screen adds nothing the row doesn't say. |
| The status as the row's description, under the title | Decision 0087 puts each setting's current value on the trailing side; the status is Sync's value. |
| A live region on the row | It would repeat the badge's announcements and read the time every 30 seconds. |
| Hide the row while all is well | Settings would lose the one place that says when this device last synced. |

## Consequences

- While all is well, the waiting count and the last sync show on the row without opening a
  screen; "Everything is synced" shows only on the Sync screen itself.
- Browser tests open the Sync screen through `openSyncScreen` (`e2e/helpers.ts`), a hash
  change, since the row is no longer a link while all is well.
- The row can turn from plain to a link just after the app opens, once refused changes load.
