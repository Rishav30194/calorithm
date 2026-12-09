# 0069. A softer dark palette on the page's hue, a track token, and colors for increased contrast

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** none

## Context

Phase 30's last part asks for softer dark fills of similar saturation and lightness, grays
that match the tinted page, and `prefers-contrast: more` overrides with `theme-color` kept in
step (decision 0063). Measured in OKLCH before this change:

- **Grays:** the dark page, surface, and raised colors sit at hue 215 to 226 (a faint
  blue-green), but every dark gray (`text`, `muted`, `border`, `control`, `divider`, `kcal`)
  was Tailwind's zinc, at hue 286 (a faint violet).
- **Fills:** the dark fills ran from chroma 0.13 (accent) to 0.22 (carbs `#2563eb`), so carbs
  and the bright teal stood out from the rest.
- **Track:** bars and rings drew their empty part in `border`, and protein reached only 2.77
  to 1 against it in light and 2.84 in dark, under the 3 to 1 a graphic needs (WCAG 1.4.11).
  Carried from PR 1.
- **Increased contrast:** the app ignored it. Safari has matched `prefers-contrast: more` to
  the iPhone's **Increase Contrast** setting since iOS 14.5.

## Decision

- **Dark grays** take the page's hue (about 220) at their old lightness. **Dark fills** share
  a chroma of about 0.12 to 0.13 at their old hues, and carbs, protein, and fat still run
  dark to light, so the split bar keeps its greyscale and color-blindness check (decision
  0068). Light is unchanged apart from the track.

  | Token | Dark before | Dark after |
  |---|---|---|
  | `text` | `#f4f4f5` | `#f1f5f6` |
  | `muted` | `#a1a1aa` | `#9aa4a7` |
  | `border` | `#52525b` | `#4b5558` |
  | `control` | `#71717a` | `#6c777a` |
  | `divider` | `#27272a` | `#242a2c` |
  | `kcal` | `#d4d4d8` | `#d0d5d7` |
  | `accent` | `#2dd4bf` | `#49d2bf` |
  | `danger` | `#f87171` | `#eb817f` |
  | `protein` | `#a78bfa` | `#a994ee` |
  | `carbs` | `#2563eb` | `#567ecd` |
  | `fat` | `#fcd34d` | `#f0d273` |

- **A `--track` token** (`#b4b4bb` light, `#41494c` dark) for the empty part of a bar or
  ring, which `ProgressBar`, the week strip's ring, and the check-in's goal line use (the
  goal line was on `divider`). Every fill drawn on a track (kcal, protein, the text color
  past a target, and the goal line's `muted`) reaches 3 to 1 on it. Chart gridlines and
  outlines keep `border`, and skeletons keep `divider`.
- **Increased contrast:** one `@media (prefers-color-scheme: …) and (prefers-contrast: more)`
  block per theme overrides the inks, lines, and fills, never the page, surface, raised, or
  track colors, so bars don't fade against the card. There, text reaches 7 to 1 (WCAG
  1.4.6), graphics and control edges 4.5 to 1, outlines and dividers 3 to 1, and fills on
  the track 4.5 to 1 (the user's choice, 2026-12-08). The macro colors keep at least 8
  apart under each deficiency; light protein darkens to `#5320a8` to reach 4.5 to 1 on the
  track.
- **Theme color:** since the page colors don't change, the two `theme-color` tags, the first
  frame, and the manifest need no variant.
- **Checks:** `src/ui/theme.node.test.ts` runs every contrast and color-blindness check on
  four token sets (light, dark, and each with increased contrast), fails if an
  increased-contrast block sets a page color or the track, fails on a bar track in `border`
  or `divider`, and allows `stroke-border` only in the two charts' gridlines.
  `e2e/contrast.spec.ts` emulates increased contrast in both themes, checks that a token
  changes and the page color doesn't, and runs axe on the log, progress, check-in, and
  weight screens.

## Alternatives

| Option | Why not |
|---|---|
| Darken `border` in light and lighten it in dark to fix the track | `border` also outlines containers and draws gridlines; one value can't suit both, and a lighter outline weakens cards |
| Change protein to reach 3 to 1 on `border` | Protein would lose its 8-apart margin from carbs or fat under a deficiency |
| Equal lightness for the dark fills | Fails greyscale; the split bar's segments would merge without color |
| A darker page under increased contrast | Needs two more `theme-color` tags and inline first-frame colors per contrast mode, for little gain over stronger inks |
| Hold increased contrast to the usual 4.5 and 3 | Nothing to test that the setting does anything |

## Consequences

- Dark mode reads as one tint, and the bright teal and blue no longer stand out from the
  other fills.
- Skeletons draw in `divider`, so with increased contrast they're mid-gray blocks rather
  than faint ones (3.4 to 1 on white in light). They show only while a screen loads; kept,
  since a stronger placeholder matches what the setting asks for.
- A new color token needs a value in four places: light, dark, and both increased-contrast
  blocks where it should strengthen. The test names the set and pair that fall short.
- What iOS draws with **Increase Contrast** is unverified until the user's iPhone check;
  Safari's support is documented (MDN, Can I use), and the browser test emulates it.
- Revisit if the user finds the dark fills too dull, or if increased contrast needs a
  darker page.

Sources: [prefers-contrast (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast),
[prefers-contrast support (Can I use)](https://caniuse.com/wf-prefers-contrast),
[WebKit bug 215507](https://bugs.webkit.org/show_bug.cgi?id=215507),
[Using the Increased Contrast Mode CSS media query (tempertemper)](https://tempertemper.net/blog/using-the-increased-contrast-mode-css-media-query).
