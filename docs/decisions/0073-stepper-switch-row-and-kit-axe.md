# 0073. A stepper, a switch row, row values, and axe on the kit in the unit tests

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** none

## Context

Phase 31 asks for three kit pieces the later phases build with: a `Stepper` (− and + beside
a field) for the amount sheet in phase 33, a `Switch` in a list row for **Day complete** in
phase 32, and `ListRow` with a trailing value. Each new piece needs unit tests for its states,
name, and 44-pixel target, and must pass axe in both themes. Until now axe ran only in the
browser tests, on whole screens, so a kit piece was checked only once a screen used it.

## Decision

- **`Stepper`:** a label, then − field + in one row, with the hint and error as in
  `TextField`. The field is a decimal input; − and + are 44-pixel `IconButton`s named by the
  screen. The screen works out each step and says when a button is at its end, so the kit
  holds no arithmetic. A button at its end is `aria-disabled` and ignores taps but keeps
  focus (`keepFocus`), since a disabled button would drop the keyboard's focus to the page. No live region repeats the value after each tap. At large text (under
  16rem wide), the field takes its own row with − and + under it (decision 0061).
- **`SwitchRow`:** a `<label>` row at least 56 pixels tall, with a title, an optional detail,
  and a switch at its end; a tap anywhere on the row toggles it. The switch is a real
  checkbox with `role="switch"`, hidden visually, named by the title (`aria-labelledby`, so
  the label around the row doesn't add the detail to its name) and described by the detail.
  A drawn track beside it shows the state and focus: on is a teal track with the knob on the
  right; off is an outlined track (`border-control`) with a muted knob on the left.
- **Row values:** `ListRow` and `LinkRow` take a `value`, in muted text at the row's end
  (before `LinkRow`'s chevron), at most half the row, and read last in the row's name.
- **Axe in the unit tests:** `axe-core` 4.14.1 is a development dependency, the version
  `@axe-core/playwright` already installed, so there's one copy (the user's choice,
  2026-12-08, over the 4.14.0 first planned). `src/test/axe.ts` runs the
  same WCAG tags as the browser tests, with color contrast off, since jsdom computes no colors.
  `src/ui/kit/axe.test.tsx` runs it on every kit piece in its main states, and checks that it
  fails on an unnamed button.

## Alternatives

| Option | Why not |
|---|---|
| A switch drawn on the checkbox itself (`appearance: none` and a pseudo-element knob) | CSS leaves pseudo-elements on form controls undefined, so a knob drawn that way may differ between browsers |
| A filled gray track for off | `--track` is about 2 to 1 against the page, under the 3 to 1 a control's state needs (WCAG 1.4.11); the outline (`control`) and the muted knob already reach it in every theme |
| A live region that reads the stepper's value after each tap | Repeats on every tap; the value is on the field, where VoiceOver reads it |
| The stepper working out its own step | Servings step by halves and grams by a step suited to the unit; the screen knows which |
| Axe in the unit tests through `vitest-axe` or `jest-axe` | Another dependency for a matcher that a few lines over `axe-core` give |
| `axe-core` 4.14.0, as first planned | 4.14.1 was already installed for the browser tests; a second copy adds nothing |

## Consequences

- Phases 32 to 37 can use these pieces knowing they pass axe and hold their layout at large
  text.
- Axe in jsdom checks names, roles, states, and structure, not color, overlap, or clipping;
  the theme tests and the browser tests keep those.
- A screen that uses a `Stepper` must name its buttons for what they change, such as "Fewer
  servings", since − and + alone say nothing.

Source: [Toggles (Apple Human Interface Guidelines)](https://developer.apple.com/design/human-interface-guidelines/toggles).
