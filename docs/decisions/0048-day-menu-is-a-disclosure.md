# 0048. The day menu is a disclosure in the header

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

The log screen showed **Select**, **Copy a day from…**, **Foods**, and **Recipes** as four
buttons spread down the page, each used a few times a week at most. Phase 25 gathers them
into one menu so the day's numbers and meals come first. The kit has no menu yet, and the
choice of pattern sets what keyboard and screen reader users can expect from every menu
built later.

## Decision

The kit's `Menu` is a disclosure: a named button with `aria-expanded` and `aria-controls`
that shows ordinary buttons and links under it. Escape, a tap outside, focus moving out, its
own button, or a choice closes it; Escape and a choice put focus back on the
button. While it's open, a clear layer covers the page, so a tap outside only closes the menu
instead of also acting on what's under it; the layer closes it on the tap's click, which comes
after its pointerdown on a touchscreen. The panel is fixed to the viewport under the button,
like the layer, and moves with the button on a scroll; where it would run off the bottom of
the screen and fits above, it opens above the button instead (added in phase 25, PR 3, for
the meals' menus). On the log screen it
sits in the header's action slot (an ellipsis, named **Day options**), which the shell
leaves empty for the log screen to fill through a portal, since the menu depends on the day.

## Alternatives

| Option | Why not |
|---|---|
| ARIA `menu` and `menuitem` roles | They promise arrow keys, Home, End, and type-ahead, and screen readers switch modes for them; four choices don't need that, and a half-built menu is worse than a disclosure |
| The `popover` attribute | jsdom doesn't support it, so the unit tests couldn't cover it, and Safari has no anchor positioning to place it under its button |
| The menu in the date row | Four 44-pixel controls leave about 196 pixels for the date at 360 pixels (estimate), so long dates wrap, and the title sits off-centre |

## Consequences

- Every choice is reached with Tab and named as what it is: a button or a link.
- axe's target-size rule keeps fixed elements in a grid apart from the page's (`getGrid` in
  axe-core 4.14), so it doesn't see the fixed layer covering the date button. An absolute
  panel read as partly covering it, and failed whenever a short date left under 24 pixels
  uncovered. With the panel fixed too, axe matches what a reader can tap.
- Tests that used a moved control open **Day options** first.
- A screen that wants its own header action uses `HeaderAction`; the shell must give that
  route a slot.
- Worth revisiting if a menu grows past about seven choices, where arrow-key movement
  starts to pay for itself.
