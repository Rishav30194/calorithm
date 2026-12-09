# 0079. The picker's title is a menu that switches the meal

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 33 asks for the meal to change without leaving the picker. Until 0.73.0 the picker's
title, "Add to Dinner", was plain text: a food meant for lunch, opened from the wrong meal's
**+**, meant closing the sheet, losing the search and the plate, and opening it again from
the right meal. The day menu and each meal's **…** already use the kit's `Menu` (decision
0048), a disclosure of ordinary buttons.

## Decision

- The sheet's title becomes a menu button: its text, "Add to Dinner", then a chevron in the
  accent that turns while the menu is open. Its choices are the four meals, with the current
  one marked by a check and `aria-current`. The button sits inside the sheet's heading, which
  still names the dialog, and its hint says **Change meal**.
- Choosing a meal changes the title, the **Usually for…** list, and where every source logs:
  a pick, the plate, the amount step, scanning, a label, and quick add. The search, the
  plate, and an open panel stay as they are.
- `Menu` gains a text trigger, a hint, a panel lined up with the button's start edge, and a
  wrapper for the button; `MenuButton` gains `current`; `Sheet` gains `titleMenu`.
- Escape with the menu open closes only the menu: the menu cancels that keydown, which stops
  the browser's close request for the dialog around it (checked in Chromium by the browser
  tests; not checked in Safari, where the iPhone has no Escape key).
- Android's back gesture, a close request with no keydown, also closes only an open menu:
  the sheet closes a menu inside it before itself.
- At large text the title wraps rather than truncating, so it still names the meal, and every
  menu's panel stays on the screen: its widths stop at the screen's width less 1rem, and it
  moves in from the edge when wider than the room beside its button. This also fixes the day
  and meal menus, whose panels ran off the left edge at 200% text before.
- A text menu is named by its text alone, so what a speech control user sees is its name.

## Alternatives

| Option | Why not |
|---|---|
| A transparent native `<select>` over the title, showing the iPhone's wheel | A second pattern beside the kit's menus; a wheel for four choices is slower than one tap |
| A segmented control of the four meals under the search | Takes a row on every visit for a change made rarely; four segments are tight at 360 pixels and large text |
| A meal choice in the amount step only | Doesn't cover the plate, scanning, a label, or quick add |

## Consequences

- A wrong meal costs two taps, not a close and a reopen, and nothing typed is lost.
- Focus still returns to the **+** the picker was opened from, even after a switch, so it may
  land on a different meal's **+** than the one logged to.
- At 200% text the header takes two or three lines in place of one truncated line, pushing
  the sheet's content down; revisit if the user's iPhone check finds it too tall.
- Revisit Escape if a browser test in WebKit shows the dialog closing with the menu.
- A menu opened during the sheet's 200 ms entrance is placed against the moving sheet, which
  has a transform then, and lands up to 1.5rem off until the entrance ends. Opening it that
  fast is unlikely; measuring again at the animation's end would fix it.
