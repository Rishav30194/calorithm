# 0060. Entrances only, as CSS keyframes behind reduced motion

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29 asks for short transitions for sheets, menus, and toasts, turned off under
`prefers-reduced-motion`. Sheets and the other dialogs are `<dialog>` elements opened with
`showModal()`, which puts them in the browser's top layer. Animating one out needs the
`overlay` property and a discrete `display` transition; Safari supports `@starting-style`
(17.5) and `transition-behavior: allow-discrete` (17.4), but WebKit doesn't implement
`overlay` (WebKit bug 276727; Chrome's guide on top-layer animation names Safari among the
browsers that need a script workaround). The app's only device is an iPhone. Adding a
dependency for motion needs the user's approval and first-load room.

## Decision

- **Entrances only:** sheets rise 1.5 rem and fade in (200 ms), other dialogs scale from 97%
  and fade in (150 ms), menus drop 0.25 rem and fade in (120 ms), toasts rise 0.5 rem and
  fade in (200 ms), and a dialog's backdrop fades in (200 ms). Leaving is instant.
- **CSS keyframes** in `src/index.css`'s `@theme`, used as Tailwind's `animate-*` classes. A
  keyframe animation starts when a dialog goes from hidden to shown, so it needs neither
  `@starting-style` nor `overlay`.
- **Reduced motion:** every animation and transition class carries `motion-safe:`;
  `src/ui/theme.node.test.ts` fails on one without it, and `e2e/motion.spec.ts` checks that
  nothing starts with reduced motion on and that each entrance plays with it off.

## Alternatives

| Option | Why not |
|---|---|
| Exit animations, closing after the animation ends in script | Every dialog's close would wait on an event, delaying focus return and the cancel handling in `Sheet` and `Modal` for a 200 ms effect. |
| `@starting-style` transitions | The same entrances, but they need Safari 17.5; keyframes work on any version. |
| A motion library | A dependency and first-load cost for five entrances. |

## Consequences

- Opening anything feels lighter; closing stays as fast as before.
- A new animated element needs a `motion-safe:` class, or the class-name test fails.
- A test that clicks inside a sheet right after it opens can hit rows mid-rise; the
  screenshot script waits for the sheet's animations to finish first.
- After Chrome's second Escape (or Android back), `Sheet` and `Modal` reopen a dialog the
  owner kept open, which plays its entrance again; accepted, since it's rare and Android
  only, and the iPhone never does it.
- Mid-entrance, a dialog is scaled to 97% and a panel is part transparent, so a browser
  test that measures a target's size or runs axe waits for `entrancesDone` (in
  `e2e/helpers.ts`) first; `expectNoAxeViolations` calls it itself. The first full run
  measured a 44-pixel choice in the entry dialog at 42.7 pixels before this.
- Revisit exits once WebKit ships `overlay`.
