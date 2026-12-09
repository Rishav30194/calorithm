# 0077. Select mode's actions in a bar above the tab bar, and Done in the header

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 32 asks for Select mode's actions in a bar fixed at the bottom with the count, and
**Done** in the header. Until 0.71.1 the actions sat in a card under the day's summary, with
**Done** beside the count. Ticking an entry in Dinner or Snacks scrolled that card out of
view, so each action meant scrolling back up.

The bar's height varies: the count or the hint, two rows of actions at 360 pixels, the remove
confirmation, and any message. **Make a recipe** was disabled with a two-line note under it
whenever a quick add or a recipe was ticked, so the first such tick grew the bar about 50
pixels upward, over the row just ticked.

## Decision

- **Position:** the bar comes last on the log screen and is `position: sticky` at the tab
  bar's top edge, with `FormActions`' offset (now shared as `aboveTabBar`). While the page
  scrolls, it stays above the tab bar; at the page's end it sits under **Day complete** and
  covers nothing.
- **Large text:** it sticks only while it takes at most a third of the window, measured with
  a `ResizeObserver` and the window's height. At 200% text it took about 90% of a 360 by 780
  screen; past a third it sits in place at the page's end.
- **Layout:** the count or the hint on one line, then **Copy to…**, **Move to…**,
  **Remove**, and **Make a recipe** two by two; four in a row don't fit at 360 pixels.
- **Make a recipe** stays enabled while any entry is ticked; with a quick add or a recipe
  among them, a tap shows "Only foods can go in a recipe…" in the bar instead of opening the
  dialog (the user's choice). Ticking never changes the bar's height: the note goes once
  only foods are ticked and doesn't return on a later tick. Remove's errors stay until the
  next try, as before.
- **Done** replaces the header's **Today** pill and **Day options** while selecting, in the
  header's one slot. The chevrons, the date field, and the week strip still move to another
  day, which ends selecting, as before 0.72.0. Starting **Select** moves focus to **Done**,
  and **Done** moves it back to **Day options**, since the control focus was on goes away
  each time. An action that ends selecting leaves focus alone: moving it to the header would
  scroll a long day to its top. The kit's `Menu` takes a `ref` to its button for this.

## Alternatives

| Option | Why not |
|---|---|
| `position: fixed` above the tab bar | Covers the last card unless the page gets bottom padding as tall as the bar, which changes as it wraps, confirms, or shows a message |
| Container queries in rem for large text (decision 0061) | The bar needs a container ancestor; whether one changes where the meal menus' fixed panels sit isn't settled across browsers |
| Actions behind one **Actions** menu at large text | A second layout, and an extra tap where text is already hard to read |
| Keep the disabled **Make a recipe** and its note | The note grew the bar over the row just ticked |
| Always reserve the note's lines | About 50 pixels taller whenever only foods are ticked |

## Consequences

- The actions stay in view while ticking rows anywhere on the page, at default text sizes.
- At large text, or on a phone turned sideways, the actions are at the page's end, as a
  long form's are.
- A row's lower edge can scroll under the bar, as under the tab bar; a browser test ticks
  each meal's entry with nothing covering its checkbox.
- When selecting ends through **Move to…** or another dialog, the dialog gives focus back to
  a button that's gone, as before 0.72.0.
