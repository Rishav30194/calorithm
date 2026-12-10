# 0083. The Check-in tab becomes Plan, with a badge while a check-in is due

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

The **Check-in** tab was named for one weekly action, but it's also where the targets, the
maintenance estimate, and the goal live, and phase 35 turns it into an overview with the
check-in as a guided step. Nothing outside the tab said a check-in was due: the user found
out only by opening it. Phase 35 asks for the tab to become **Plan**, with a badge while a
check-in is due, named for screen readers, and for the old address to keep working.

## Decision

- **Name and address:** the tab, its header, and the links to it say **Plan**, at `#/plan`.
  `#/checkin` opens Plan and is replaced in the address bar with `#/plan`
  (`history.replaceState`), so back never returns to the old address. Only the bare address
  moves; anything under it falls back to the log, as any unknown address does. A query on the
  old address isn't kept; the app makes none.
- **When the badge shows:** whenever a check-in is due by date, that is, there's none yet or
  the latest is 7 or more days old (`isCheckinDue`). That includes a due check-in that can't
  run for want of a weigh-in or a complete profile; Plan says what's missing, so the badge
  leads the user to it (the user's choice). Saving the check-in clears it.
- **How it's worked out:** the signed-in app reads only the latest check-in's date from the
  local database (`checkinDue`, through `useCheckinDue`), not the whole check-in, which
  reads weeks of weigh-ins and intake on every change. The badge waits for this device's
  first pull of check-ins (`sync_state.lastPullAt`), so a new device doesn't say "due" for
  check-ins it hasn't fetched yet. The shell reads it above every screen's error boundary,
  so a failed read hides the badge instead of failing the app.
- **How it looks:** a 10-pixel accent dot at the top right of the tab's icon, ringed in the
  bar's or the selected pill's color so it stays apart from the icon. It's the kit's
  `BadgeDot`, since decision 0065 keeps `bg-accent` inside `src/ui/kit/`. Accent, not red:
  decision 0065 gives teal to what's there to act on, and a due check-in is, while red in
  this app marks errors and removals.
- **How it reads:** while due, the link's `aria-label` is "Plan, check-in due". It starts
  with the visible "Plan", so axe's label and content check passes, and voice control still
  finds the tab by its label. At large text, where the labels are hidden (decision 0061), the
  name is the same.

## Alternatives

| Option | Why not |
|---|---|
| Badge only when the check-in is ready to save | A blocked check-in would stay silent; the user would never learn a weigh-in or profile field is missing. |
| A count or "1" badge | There's only ever one check-in due; a number adds nothing to a dot. |
| A red dot, as iOS does | Red marks errors and removals here, and a due check-in is neither. |
| A visually hidden ", check-in due" after the label | The link's children are flex items, so Chrome joins them with a space: "Plan , check-in due". |
| Run `useCheckinState` in the shell | It runs the whole check-in on every log or weigh-in change, on every screen. |
| Keep `#/checkin` as Plan's address | The address would name what the tab no longer is, and links would spread both. |

## Consequences

- The check-in is announced on every screen, and the old address and saved links still open.
- The shell now loads the check-in data module up front: first-load JavaScript grows from
  198.5 to 206.8 kB gzipped, within the 250 kB budget. The log, the first screen, loaded the
  same module on opening anyway.
- Once check-ins are pulled, the badge's "due" and Plan's come from the same function and the
  same latest check-in, so they can't disagree; a test holds this. Before the first pull,
  Plan can say a check-in is due while the tab doesn't.
- A check-in saved by a newer app version in a shape this one can't read is skipped, so both
  can call an older week due; that was so before this change.
- Revisit if Plan gains other things to announce, such as a backup that's due, which would need
  a badge that says which.
