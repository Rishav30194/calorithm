# 0054. Weight screen: a trend card, a one-row weigh-in, and weigh-ins by month

- **Status:** Accepted; its one-row weigh-in became a sheet in 0081, and its tables list rows in 0082
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 27 asks for the weight screen to show the trend as a card, the weigh-in form as one
compact row with today as the default day and the date one tap away, and the weigh-ins
grouped by month with the latest month open and the rest loaded on demand. At 360 pixels the
screen was 2,774 pixels tall with the seeded history, most of it the weigh-ins table. The
form took four rows (heading, day field, weight field, Save), and the table followed the
chosen range, so a weigh-in saved for a day before the range moved the range to show it
(phase 20).

## Decision

- **Trend card:** one card holds the trend and its 7-day change, then the range choice, the
  range's average and change, and the chart, which now sits on the page color to stand out
  from the card. The card comes first; the user chose this order on 2026-12-04.
- **Weigh-in row:** the weight field, a day button, and **Save** on one row. The button
  reads **Today** or the day picked (for example "Wed 2 Dec"), and its name says what it
  sets ("Day: Today"). Tapping it opens the date field under the row and scrolls the field
  above the tab bar. A day error opens the day field. The "replaces" hint
  and the weight error show under the row, at full width. A typed weight that isn't saved
  asks before leaving, as the other phase 27 forms do (decision 0051).
- **Weigh-ins by month:** the list covers the whole history, newest month first. Each month
  is a heading button with its name and count ("November 2026, 26 weigh-ins"). The latest
  month starts open, and a closed month draws no rows. Saving a weigh-in opens its month, so
  the range no longer moves after a save.

## Alternatives

| Option | Why not |
|---|---|
| The weigh-in row first, then the trend card | Puts the daily action first, but the phase's scope leads with the trend; the user chose the trend first. |
| A clear date input over the day button, or `showPicker()` | On desktop Chrome a click on a clear date input doesn't open its picker, and `showPicker()` isn't verified on iOS Safari. |
| The date field always shown | Takes a second row for a field that is today nearly every time. |
| The weigh-ins list following the range, with a "Show more" button | Keeps the range moving after an earlier save, and paging by count splits months. |
| A month average in each heading | A new number on the screen; UI phases add no calculations. |

## Consequences

- No stored data, schema, or calculation changes.
- The weight screen at 360 pixels is about 1,360 pixels tall with the seeded history, and the
  weigh-in row shows on the first screen.
- Picking another day takes two taps (the day button, then the date field).
- Browser tests open the day field through the button named "Day: …" before filling it.
- Months opened or closed by hand aren't remembered between visits.
