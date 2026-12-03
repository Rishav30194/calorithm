# 0045. Icons copied from Lucide into the repository

- **Status:** Accepted
- **Date:** 2026-12-03
- **Supersedes:** none

## Context

Phase 23 needs about 15 icons (chevrons, plus, close, check, search, barcode, menu,
calendar, and one per tab), and the later UI phases a few more. They must look like one
set, stay sharp at any size, follow the theme's text color, and cost little: first-load
JavaScript is 191.8 kB of a 250 kB budget (decision 0044). The app has no icons today.

## Decision

Copy the SVG paths of the needed Lucide icons into one file in `src/ui/kit/`, each icon a
small component drawn with `currentColor`, and add no package. Lucide is under the ISC
licence; the icons it lists as derived from Feather (among them chevrons, plus, x, check,
search, and calendar) are also under Feather's MIT licence. The file carries both notices,
as both licences require (checked against Lucide's `LICENSE` on 2026-12-03).

## Alternatives

| Option | Why not |
|---|---|
| The `lucide-react` package | A new dependency and its updates, for icons that never change once drawn; slightly heavier per icon |
| Draw our own | Slower, and hard to keep looking like one set; no gain over a permissive set |
| Icon font or sprite sheet | One more file to cache and load before any icon shows; color and size handling is clumsier |

## Consequences

- No dependency, and each icon costs only its path (about 0.2 kB gzipped, estimate).
- Adding an icon means copying its path and checking whether it's one of the Feather-derived
  ones; the file's notices already cover both.
- Worth revisiting if the app needs dozens of icons, when the package's tooling would save
  time.
