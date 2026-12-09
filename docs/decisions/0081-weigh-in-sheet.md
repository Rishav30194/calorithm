# 0081. The weigh-in opens as a sheet from the header's + and a card for today

- **Status:** Accepted
- **Date:** 2026-12-09
- **Supersedes:** the weigh-in row of decision 0054

## Context

Phase 34 asks for the daily weigh-in to start from the first screen without scrolling. Since
decision 0054 the weigh-in was a one-row form (the weight, a day button, and **Save**) under
the trend card and chart, below the fold at 360 pixels. The review of 2026-12-05 named this
as an action out of reach, and the user chose a sheet for it. The log screen already puts its
own action in the header (decision 0048), and the picker shows how a flow sits in the kit's
`Sheet` (decision 0049).

## Decision

- **Two ways in:** a **+** in the screen header, always there, and a **Today's weigh-in** card
  at the top of the screen while today has no weigh-in. Both are named **Weigh in**. The card
  goes away once today has a weigh-in, so the trend stays first on most days.
- **The sheet:** the kit's `Sheet`, titled **Weigh in**. It holds the weight field, focused
  as it opens with the decimal keypad, then a **Day** row showing **Today** or the picked day.
  The row's chevron turns down while the day field under it is open. Then come the note that
  a save replaces the day's weigh-in, and **Save**. A save closes the sheet, shows **Saved.**,
  and opens the saved day's month, as before. A failed save keeps the sheet open with the
  weight.
- **Save under the fields:** **Save** is part of the form, not in the sheet's footer. The
  iPhone's decimal keypad has no return key and covers the bottom of the screen, so a footer
  button would sit under it.
- **No leave check:** **Close** and Escape discard a typed weight without asking. The modal
  sheet covers the tab bar, so the form's leave check (decision 0052) had nothing left to
  guard, and one number is quick to type again.
- **The header slot:** the shell gives the weight screen the header slot the log has, and
  the kit's `IconButton` gains a `plain` look (the accent alone, as the header's `IconLink`)
  for a header action that opens a sheet rather than a page.
- **Unchanged:** the parsing and rules of a weigh-in, the day field's behavior across
  midnight, and the edit dialog (phase 34's PR 2 moves editing into this sheet).

## Alternatives

| Option | Why not |
|---|---|
| Keep the inline form and move it above the chart | It pushes the trend and chart down on every visit, including the days already weighed in. |
| Only the header's + | The + is small and easy to miss on the one day-to-day task of this screen; the card says what's missing today. |
| Save in the sheet's footer | Hidden under the iPhone's decimal keypad, which has no return key to submit with. |
| A half-height sheet | The kit has one sheet; a second size is a kit change for one screen, and the keypad takes the lower half anyway. |

## Consequences

- Weighing in is one tap from the first screen, on every phone size: the browser test checks
  that the card and the + are in the viewport on the phone project.
- The weight screen no longer has a form on the page, so nothing there asks before leaving.
- Browser tests and the screenshot script weigh in through the sheet
  (`weighInThroughSheet` in `e2e/helpers.ts`).
- Revisit if the user wants the card on days already weighed in, for example to show
  today's weight.
