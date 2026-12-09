# 0072. Add as a header plus, and disclosures with a chevron

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** none

## Context

Phase 31 asks for **Add food** and **Add recipe** as a named **+** in the header, and for
**How this was worked out** and **Show each day** to use the kit's `Disclosure`. The two
header actions were filled text buttons that took a second header row at large text. The
kit's `Disclosure` drew the browser's triangle, which differs between Safari and Chrome,
while the picker's **Sources** note was a hand-built `<details>` with a teal chevron.

## Decision

- **Header plus:** **Add food** and **Add recipe** are the kit's `IconLink` with the `+`
  icon, in the accent color like the back chevron. They open a screen, so they're links;
  their accessible names stay "Add food" and "Add recipe".
- **Chevron disclosure:** the kit's `Disclosure` hides the native marker and draws a
  leading chevron that turns to point down when open, its turn animated only behind
  `motion-safe:`. It turns only with its own `<details>` (`details[open]>summary>`), so an
  open disclosure or other open `group` around it can't turn it.
- **One look:** the **Sources** note moves onto `Disclosure` at caption size, muted, like
  the other disclosures, so it loses its teal. Its summary grows from `text-small` to
  `text-caption`; the note under it stays `text-small`.
- **Only the kit:** `src/ui/theme.node.test.ts` fails on `<details` or `<summary` outside
  `src/ui/kit`.

## Alternatives

| Option | Why not |
|---|---|
| A trailing chevron | Reads as "go to another screen", like the rows in Foods and Recipes, and moves with the summary's length |
| The native triangle | Drawn differently by each browser, and can't take the theme's size and turn |
| The **Sources** line kept teal | Teal is for actions, links, and selection (decision 0065); the other disclosures are ink or muted, and one disclosure would look like a link |
| **Add food** kept as a text button | A second header row at large text, and a filled button competes with the screen's title |

## Consequences

- Foods and Recipes keep a one-row header at 200 percent text.
- The day summary's share line starts 24 pixels further in; it still fits one line at 360
  pixels, and the first-screen fit test passes.
- A **+** alone relies on its accessible name for screen readers and on its place in the
  header for sight; it's the same symbol as each meal's add button.

Source: [Disclosure controls (Apple Human Interface Guidelines)](https://developer.apple.com/design/human-interface-guidelines/disclosure-controls).
