# 0051. Asking before leaving a changed form

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Phase 27 asks that a form with unsaved changes asks before you leave it, and that an
unchanged one doesn't. The app routes by the address's hash (`#/log/foods/new`), so a
screen changes on `hashchange`. You leave a form in three ways: a tap on a link (the tab
bar, the header's back), browser back or forward (or a back swipe), and a reload or closing
the tab. A `hashchange` can't be cancelled: when it fires, the address has already moved.

## Decision

The shell holds the guards (`src/ui/leaveGuard.tsx`); a form registers whether it holds
changes with `useLeaveGuard(changed)`. Each way out is caught where it can be:

- **Links:** a click listener in the capture phase stops a tap on an in-app link before the
  address changes, and the dialog asks. **Leave** then sets the address; **Keep editing**
  leaves everything as it was, with no history entry added.
- **Back and forward:** `useRoute` asks the guards on each `hashchange`. If a form holds
  changes, the screen stays, the form's own address goes back as a new history entry
  (`history.pushState`, which fires no `hashchange`), and the dialog asks.
- **Reload and closing:** `beforeunload` asks with the browser's own question.

A save that moves on by itself calls `allowLeave()` once it succeeds, so its own navigation
passes. The confirm is a small dialog: **Keep editing**, and **Leave** in the danger style,
since what was typed is lost. It applies to the food and recipe editors and the settings
sections; the weigh-in row and the sheets don't ask, since closing a sheet is already a
choice.

## Alternatives

| Option | Why not |
|---|---|
| Links only | Browser back and a back swipe would still drop typed changes without asking. |
| `hashchange` only | Every declined tap would add a history entry: the link's, then the form's again. |
| Routes on the History API (`navigation` events or a router) | A rewrite of the shell's routing for one rule, and the Navigation API's support on the user's iPhone isn't checked. |

## Consequences

- One hook per form; the shell does the rest, and screens without forms are untouched.
- After a declined back, the entry you came from is replaced by the form's, so the forward
  history is gone. Pressing back again asks again.
- iOS Safari mostly ignores `beforeunload`, so a reload or closing the app there doesn't
  ask (unverified on the device). Revisit if the app moves to History API routes.
