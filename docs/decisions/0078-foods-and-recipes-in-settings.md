# 0078. Foods and Recipes belong to Settings, in a Library group

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** none

## Context

Phase 32 asks for **Foods** and **Recipes** to leave the log's day menu for a **Library**
group in Settings, with **Manage foods** in the picker. Until 0.72.0 they were links in
**Day options** (decision 0048), screens under the Log tab whose back went to today's log.
The day menu otherwise held actions on the day shown; the lists of foods and recipes aren't
about any day. Phase 36 had planned the Library group as part of its Settings work.

The user chose, on 2026-12-09, that the screens belong to the Settings tab and that back goes
to Settings.

## Decision

- **Settings** opens with a **Library** heading over **Foods** and **Recipes** rows, each
  with a one-line description, then the settings sections as before. Phase 36 groups the
  rest.
- The four food screens' routes keep their addresses (`#/log/foods`, `#/log/recipes`, and
  the editors under them), so saved links and bookmarks still open, but their `tab` is
  `settings`: the tab bar marks **Settings**, and the lists' back reads **Back to settings**.
  The editors still go back to their list.
- **Day options** keeps **Select** and **Copy a day from…**.
- The picker's list ends with **Manage foods**, a link to Foods. It's hidden while the plate
  holds items, since following it would drop the plate without the question closing the
  picker asks.

## Alternatives

| Option | Why not |
|---|---|
| New addresses under `#/settings/` | Saved links to the old ones would fall back to the log; the address isn't shown in the installed app, so nothing is gained |
| Keep the screens in the Log tab, linked from Settings | Back would lead to a tab other than the one opened from, and the tab bar would mark Log while in Settings |
| Keep Foods and Recipes in the day menu as well | Two ways in for a list that isn't about the day; the menu stays about the day shown |
| **Manage foods** always shown, asking about the plate first | The plate's question lives in the picker; a link out of it would need the same question at a second place |

## Consequences

- Reaching Foods from the log takes the picker's **Manage foods** or two taps through
  Settings, one more than the day menu's two.
- The log's scroll position no longer comes into play on the way to Foods, and Settings
  keeps its own.
- A recipe made from selected entries opens in the recipe editor under Settings; back goes to
  Recipes, then Settings.
- From **Manage foods**, back also goes to Settings, not to the log or the picker; the Log
  tab returns there. A search typed in the picker isn't carried to Foods or a new food's
  name; carrying it would be a feature of its own.
