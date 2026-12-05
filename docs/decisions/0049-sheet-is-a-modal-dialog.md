# 0049. The sheet is a modal dialog

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Phase 26 moves the food picker into a sheet: full height on phones, with the search at the
top and a bar fixed to its bottom (the plate, from PR 2). The kit has no sheet; `Modal` is a
centred `<dialog>` no taller than 85% of the screen, whose content and actions scroll
together. The sheet is meant to replace `Modal` later, so its pattern sets how every dialog
in the app handles focus, Escape, and the content under it.

## Decision

The kit's `Sheet` is a native `<dialog>` opened with `showModal()`. On phones it fills the
screen, inside the safe areas; from 640 pixels wide (Tailwind's `sm`) it's a centred panel
at most `max-w-sm` wide and 85% of the screen tall. It has three parts: a header with an
optional back chevron, the title, and **Close**; a body that scrolls; and an optional footer
that stays put. Escape and **Close** both call the owner's `onClose`, so the owner can ask
first, as the picker does with a full plate.

A view inside the sheet puts its back chevron into the header through `SheetBack`, which
portals into a slot there, as `HeaderAction` does for screens. Outside a sheet, as in a
panel's own unit tests, it renders in place. Only one view shows at a time, so only one back
control does.

When the sheet unmounts, it gives focus back to the element that had it when it opened,
such as a meal's **+**. The browser's own return of focus doesn't happen here: React's effect
cleanup runs after the dialog has left the page, and a dialog removed from the page isn't
closed in a way that returns focus. A browser test fails without the explicit return.

## Alternatives

| Option | Why not |
|---|---|
| A `div` with its own focus trap and `inert` on the page | Repeats what `showModal()` already does (top layer, inert page, Escape, focus inside), with more code to get wrong |
| The `popover` attribute | Not modal: the page under it stays reachable by Tab and screen readers. jsdom doesn't support it either |
| Make `Modal` taller | Its actions scroll away with its content, so the plate bar couldn't stay at the bottom, and its title row has no place for a back control |

## Consequences

- Focus moves into the sheet on open and back to its opener on close; Tab stays inside.
- The picker's panels no longer draw their own **Back to search** button; the name stays the
  same, so tests find it as before.
- The sheet's title stays the same across its views ("Add to Dinner"), so browser tests can
  hold one locator for it; each view names itself with its own heading.
- `Modal` stays for the other dialogs until a later phase moves them.
