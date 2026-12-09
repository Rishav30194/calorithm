# 0070. The segmented control as one track with equal segments and a selected pill

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** [0050](0050-one-amount-field-with-a-unit-choice.md), for the unit choice's
  place only

## Context

Phase 31 asks for a `SegmentedControl` drawn as one track with equal segments and a selected
pill (Apple's Human Interface Guidelines, "Segmented controls"), used for **Eaten** and
**Left**, **Active** and **Archived**, the weight ranges, and the amount's unit choice, that
still wraps at large text (decision 0061). Until now each option was its own outlined
button, sized to its text, so a choice of one looked like a row of separate actions.

## Decision

- **One track:** the options sit in one outlined track (`border-control`, the control
  radius, 2 pixels of padding), and only the selected one is filled, in the accent with
  the accent text, as a pill whose radius (`--radius-segment`, 0.375rem) stays 2 pixels
  inside the track's. The segments have no edges of their own. It's still a radio group.
- **Equal segments that wrap:** without a layout of its own, the track is a wrapping flex
  row, and each segment starts from nothing and grows by the same amount, so they share the
  width equally. Segments have no fixed minimum, so each is at least its text's width, and
  the text is at least 4rem; a segment moves to another row once they don't fit, as at large
  text, where 4rem grows with the text. The fieldset keeps the browser's minimum (its widest
  segment), so a row can't squeeze it. `e2e/text-size.spec.ts` fails if a segment's text
  spills out of it.
- **Many options:** a `layout` prop replaces the track's layout; the weight ranges keep
  their six, three, or two columns (decision 0062). `className` now only places the
  control in its parent.
- **The amount's unit choice** gets a row of its own under the input: three equal segments
  of "servings", "g", and "oz" no longer fit beside it at 360 pixels.

## Alternatives

| Option | Why not |
|---|---|
| Segments sized to their text, in one track | Not equal; "servings" beside "g" looks like a different kind of choice |
| A grid of equal columns (`auto-cols-fr`) | A grid never wraps, so at large text the track overflows a narrow card |
| Each segment from 5rem (`basis-20`), or a fixed 44-pixel minimum on each | Chrome sizes the track from the text's width, smaller than 5rem, so **Eaten** and **Left** wrapped at normal text; a fixed minimum replaces the text's width as the least width, so segments squeeze under their text instead of wrapping |
| A container query that stacks the segments | The control's size would need to be set by every parent; a flex item inside a row has no width of its own to query |
| The unit choice still beside the input | Equal segments wrap two and one beside it at 360 pixels |

## Consequences

- Choices of one look like one control on every screen, and the selected option is the
  only filled part.
- The day summary's header is 6 pixels taller (the track's padding and border around a
  44-pixel segment), which comes out of phase 25's first-screen fit margin.
- The amount sheet is one row taller, with the unit choice under the input.
- A label longer than its share makes its segment wider than the others; the options in
  use are short.

Source: [Segmented controls (Apple Human Interface Guidelines)](https://developer.apple.com/design/human-interface-guidelines/segmented-controls).
