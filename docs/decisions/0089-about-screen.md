# 0089. About holds the version, the data credits, and a short privacy note

- **Status:** Accepted
- **Date:** 2026-12-11
- **Supersedes:** none

## Context

Phase 36's criteria ask that the data-source credits be reachable from Settings. Until now
they showed only where the data did: the picker's **Sources** note (USDA and CoFID) and the
food form (Open Food Facts). Nothing showed the app's version, and nothing told a new user
where their data goes. When the phase was planned, the user chose a short factual privacy note,
not a legal privacy policy.

## Decision

- **Where:** `#/settings/about`, the last row of the **App** group, with the version as its
  value. The shell draws the screen, as it does Account's: it's static and needs no data, so
  it works offline and before the first sync.
- **Version:** "Calorithm 0.89.0", from `package.json` through `__APP_VERSION__`.
- **Food data:** each source with what it supplies, a link to it, and its licence:
  - USDA FoodData Central: the built-in foods and the estimates worked out from them;
    CC0 1.0 Universal, public domain.
  - CoFID 2021: a few built-in foods; the Open Government Licence v3.0 attribution statement,
    word for word.
  - Open Food Facts: foods found by barcode; the existing `OpenFoodFactsCredit` (decision 0029).

  The addresses were checked against each source's official page on 2026-12-11. The Open
  Government Licence page refuses automated fetches, so its address is the one GOV.UK's CoFID
  page links to.
- **Privacy:** five facts, each matched to the code: where data is stored (this device and
  the database, readable only by the account through row-level security), the email as the
  sign-in, no ads, analytics, or trackers, only a barcode sent to Open Food Facts and nothing
  for a label, and export, sign-out, and deletion. A last line says it isn't a legal policy.
- **The picker:** **Sources** keeps its attribution statement and adds a link to About, at
  least 44 pixels tall. The plate lives only in the open picker, so the link shows only while
  the plate is empty, as **Manage foods** does (decision 0078); the attribution itself always
  shows.

## Alternatives

| Option | Why not |
|---|---|
| A legal privacy policy | The user chose a factual note. A policy needs legal review before other people use the app. |
| Credits only where the data shows | The phase's criteria ask for them in Settings, and a user looking for them wouldn't know to search the picker. |
| About as a page outside the app | It wouldn't work offline, and it would need to stay in step with each version by hand. |
| The link drops the plate without asking | Losing picks silently; **Close** asks before discarding them. |
| The plate registers with the leave guard (decision 0051), so the link asks | It also asks on every back swipe and reload with the generic form wording, beside the plate's own discard prompt, and **Manage foods** would follow a different rule. |

## Consequences

- Each privacy fact is a claim about the code. A change that sends data somewhere new, adds a
  third-party script, or changes what export, sign-out, or deletion do must change
  `strings.about.privacy` in the same PR.
- A new data source needs its credit here as well as where its data shows.
