# 0064. One verb per action across screens

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29 asks for a pass over `src/strings.ts` so each action uses one verb on every screen.
A review of the strings at 0.59.0 found the same action worded in different ways:

- Taking a weigh-in off the list was **Delete**, while a log entry, a recipe's ingredient,
  and a food on the plate were **Remove**.
- Throwing away unsaved work was **Discard change** in Sync but **Throw it away** for the
  plate.
- Choosing a value was "Pick" in most messages, "Choose" in three, and "select" in one
  Live Text step whose neighbours say "tap".
- Opening the label reader was **Read nutrition label** in the picker and **Read the label**
  after a barcode Open Food Facts doesn't have.
- A failed save was "Couldn't save that." in most places, and "Couldn't save." or
  "Couldn't save that change." in three.
- Back buttons were "Back to log" and "Back to search", but "Back to the form" and "Back to
  the plate".

## Decision

Each action has one verb:

| Action | Verb |
|---|---|
| Take a stored item off a list (an entry, a weigh-in, an ingredient, a food on the plate) | **Remove** |
| Erase the account and everything in it, which can't be undone | **Delete** |
| Throw away work that isn't saved yet (the plate, a change the server refused) | **Discard** |
| Choose a value in a message | "Pick" |
| Press a button, in a step-by-step instruction | "tap" |
| Return to the previous view | "Back to" and the view's name, without "the" |

A failed save reads "Couldn't save that. Try again." everywhere.

## Alternatives

| Option | Why not |
|---|---|
| **Delete** for every stored item, entries included | Changes the log's selection bar, its confirm, and its toasts ("Removed 2 entries."), the most used wording, to match one dialog. **Remove** also reads right for a synced item that can still be restored from an export. |
| **Select** for choosing a value, as in desktop guides | The log already has a **Select** mode for ticking entries; "Pick" keeps the two apart. |
| Leave the variants | Each was small, but together they make the app read as built in pieces, which phase 29 exists to fix. |

## Consequences

- New text follows the table, so a reviewer can check a new string against it.
- Browser tests that found the weigh-in's **Delete** button now find **Remove**.
- Revisit if a later feature needs a verb the table doesn't cover, such as archiving from a
  list; add a row rather than a new variant.
