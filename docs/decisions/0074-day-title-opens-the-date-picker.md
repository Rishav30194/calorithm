# 0074. The log's day title opens the date picker, and a Today pill returns from any day

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 32 asks for any day in one picker step and today in one tap from any day. Until
0.68.0 the log's day title had a dotted underline, the web's sign for an abbreviation, not a
button. Selecting it showed a date field under the title, and a second step, **Show**, loaded
the day. Nothing led back to today except the chevrons or the week strip.

`HTMLInputElement.showPicker()` opens a date input's own picker from another control. MDN
lists it in Safari from 16.4, but whether it opens from a button in a home-screen app on iOS
is unverified; the redesign review left it to this phase's iPhone check, with a sheet as the
fallback.

## Decision

The title is a button with the day's name and a down chevron. It calls `showPicker()` on a
date input hidden under the title, and a picked day loads at once on the input's change.
Where `showPicker` is missing or throws, the title opens a kit `Sheet` with the date field
and **Show**. On any day but today, a **Today** pill (a fully rounded `ButtonLink`, the kit's
new `pill` shape) sits in the header beside the day menu.

## Alternatives

| Option | Why not |
|---|---|
| A transparent date input laid over the title | Opens the picker on every iOS version, but the control is then a date field, not a button, and its name and focus ring come from a hidden input |
| Always the sheet | Two steps where one works, which the phase's criterion rules out |
| A calendar of our own in a sheet | More code and tests for what the system picker already does accessibly |
| **Today** in the title row | At 360 pixels a long day name, two chevrons, and a pill don't fit on one row |

## Consequences

- Any day is one picker step away, and today one tap away, from the same place on every day.
- The hidden input is `aria-hidden` and out of the tab order; the button carries the name,
  so screen readers and the keyboard meet one control.
- Browser tests can't reach the browser's own picker window, so they fill the hidden input.
- If the iPhone check finds `showPicker()` does nothing in the installed app without
  throwing, the sheet never shows there; revisit with the overlaid input then. If iOS fires a
  change while the wheels turn rather than on a pick, a day would load too early; the
  iPhone check covers that too.
