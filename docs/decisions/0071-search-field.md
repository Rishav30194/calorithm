# 0071. A search field with a magnifier, a placeholder for its label, and its own clear button

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** none

## Context

Phase 31 asks for a `SearchField` in the picker, Foods, Recipes, and the ingredient picker.
Until now each was a `TextField` with `type="search"`: a visible label above a plain box, so
it read as one more form field rather than a search, and it took a row for the label. The
only way to empty it was to delete the text by hand, or to tap the browser's own cancel
button, which Safari and Chrome draw at about 16 pixels and Firefox doesn't draw at all.

## Decision

- **Magnifier and placeholder:** Lucide's `search` icon sits inside the field on the left,
  and the field's name is its placeholder, in `text-muted`. A `<label>` for screen readers
  only (`sr-only`) keeps the accessible name, so the field is still "Search foods", and so on.
- **At large text** (the field under 16rem wide, decision 0061), the placeholder would be
  cut off, so the label shows above the field and the placeholder goes transparent.
- **Clear button:** a 44-pixel **Clear search** button with Lucide's `x` icon, inside the
  field on the right, shown only while there's text. It empties the field and puts focus
  back in it. The browser's own cancel button is hidden (`::-webkit-search-cancel-button`).
- **Only the kit:** `TextField` no longer takes `type="search"`, and a theme test fails on
  `type="search"` outside `src/ui/kit`.

## Alternatives

| Option | Why not |
|---|---|
| Keep the visible label above the field | A row taller in the picker, and the field reads as a form field; a search with a magnifier is recognized without it (Apple, "Search fields") |
| The browser's own cancel button | About 16 pixels in Safari and Chrome, under the 44-pixel minimum, and absent in Firefox |
| Placeholder only, at every text size | At 200 percent text "Search foods" is cut to "Search fc", with nothing else saying what the field searches |
| `role="search"` around the field | Each screen has one search box next to its results; a landmark per sheet adds a stop for screen readers without helping find it |

## Consequences

- The picker, Foods, and Recipes are 28 pixels shorter above their lists at normal text.
- A placeholder vanishes once something is typed; the screen's title and results say what's
  being searched, and screen readers keep the label.
- A label longer than its field at large text wraps above it, as other fields' labels do.

Source: [Search fields (Apple Human Interface Guidelines)](https://developer.apple.com/design/human-interface-guidelines/search-fields).
