# 0047. Toasts confirm; errors stay inline; no undo

- **Status:** Accepted
- **Date:** 2026-12-03
- **Supersedes:** none

## Context

Saving a weigh-in, the profile, or a check-in showed "Saved." in a line under the form,
which stayed until something else changed it, and its reserved space pushed the page
around. Copying, moving, and removing entries, copying a meal or a day, and making a
recipe confirmed nothing: the dialog closed and the log changed. Phase 24 asks for one way
to confirm that something worked, without moving the page.

## Decision

A toast confirms a change that worked: a short sentence above the tab bar, announced
through a `role="status"` region that is always on the page, gone after 4 seconds, and
replaced by a newer one. It holds no buttons. Errors stay inline, next to what failed,
with their retry. Results someone may want to reread, such as an import's counts, stay
inline too.

## Alternatives

| Option | Why not |
|---|---|
| Toasts with **Undo** | Undoing a sync write needs its own design (an inverse write through the outbox, and what to do when another device changed the rows meanwhile); a button that vanishes after seconds is also hard to reach for screen reader and switch users (WCAG 2.2.1) |
| Keep the inline lines | They stay after they stop being true, take space, and sit far from where log actions happen |
| Errors as toasts too | An error that disappears before it's read leaves no way to retry |

## Consequences

- Every success reads the same, and the page doesn't shift.
- A message shown while a modal dialog is open sits behind it; every action that toasts
  closes its dialog first, so none is hidden today.
- Worth revisiting if undo is wanted: it would come with its own sync design, not as a
  toast button.
