# 0059. Skeletons after a short delay, and empty states without their own button

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29 asks for skeletons in place of "Loading…" on every screen, and empty states with
one line and one action, both through the kit. Before this, 17 places showed a bare
**Loading…** (or **Loading built-in foods…**): the boot screen, each lazy screen's fallback,
the screens waiting on the local database, the picker, and the two copy dialogs. Most of
those loads finish within a frame or two, since the data is local; only a screen's first
visit, which fetches its code, and the built-in food list take longer.

Every empty state already sits beside the control that fills it: **Add food** and **Add
recipe** in the header, the weigh-in form on **Weight**, the search field and the tiles in
the pickers, and **Add an ingredient** in the recipe editor.

## Decision

- **Skeleton:** the kit's `Skeleton` takes one of four layouts: `screen` (a summary card over
  three cards), `list` (rows), `form` (labels over fields), and `line` (one line of text in a
  dialog). It shows its shapes only after 150 ms, keeps the loading text for screen readers
  only, pulses only when reduced motion is off, and is built from spans so it fits inside a
  paragraph.
- **Empty state:** the kit's `EmptyState` is the one line in the muted color. It has no
  button of its own: the one action is the screen's existing control beside it.
- `src/ui/theme.node.test.ts` fails if the loading text appears anywhere but as a
  `Skeleton`'s label.

## Alternatives

| Option | Why not |
|---|---|
| Show the skeleton at once | Local loads would flash shapes for a frame on every tab switch. |
| A spinner | Says nothing about what's coming; a skeleton keeps the layout from jumping. |
| A skeleton drawn to match each screen exactly | Four layouts cover every screen's shape; exact copies would drift as screens change. |
| An action button in each empty state | Each would repeat a control already on the screen, two controls with the same job, and break tests that find the control by name. |

## Consequences

- Fast loads show nothing for 150 ms, then the content; slow ones show shapes in the
  screen's layout.
- A screen with a new loading state must use `Skeleton`, or the class-name test fails.
- If an empty state ever lacks its action on screen (for example a new screen with its add
  control in a menu), `EmptyState` gains an `action`.
