# 0085. The backup reminder lives in Settings, on the Your data row and screen

- **Status:** Accepted
- **Date:** 2026-12-10
- **Supersedes:** the export reminder's place in 0055 (a quiet card under the check-in)

## Context

Since phase 6, the reminder to export a backup sat under the check-in. Once the last export
from this device is more than 30 days old, or a device that never exported has data that old,
it showed as a quiet card with a link to **Your data** (decision 0055). Phase 35 makes Plan
about the targets and the weekly check-in, and the reminder had nothing to do with either.
Phase 35's scope moves it to Settings, **Your data**. The rule for when it shows doesn't
change (`src/domain/backup.ts`).

## Decision

The reminder shows in two places in Settings, the user's choice:

- **The Settings list:** while a backup is due, the **Your data** row's detail says so in
  place of "Export and import": "Not exported yet", or "Last exported" with the last export's
  date.
- **The Your data screen:** the full note sits in a card above **Export data**, in place of
  the last-export line, and has no link, since **Export data** is under it.

Plan no longer shows it. The shell reads the reminder from `SignedIn`, as it reads whether a
check-in is due for the Plan badge (decision 0083), and a failed read there counts as no
reminder. On the **Your data** screen a failed read reaches the screen's error boundary.

## Alternatives

| Option | Why not |
|---|---|
| Keep it on Plan | It interrupts the targets and the check-in with something unrelated to them. |
| Only the **Your data** screen | Nobody opens the screen without a reason, so the reminder would go unseen. |
| Only the row's detail | The row has room for a few words; the reason to export, a backup that's yours, needs the note. |
| A badge on the Settings tab | One badge already means a check-in is due; a second, for something monthly, would dilute it. |

## Consequences

- Plan shows only the targets and the check-in.
- The reminder now appears only when someone opens Settings, so it's easier to miss than on
  Plan, which is opened every week. The row's changed detail is the cue.
- The reminder's code (`src/data/backup/reminder.ts` and `src/domain/backup.ts`) moves from
  Plan's chunk into the first load, which is small next to the 250 kB budget.
- Revisit if exports go stale for long stretches: a badge on Settings, or a prompt after a
  check-in, would be louder.
