# 0061. Follow the iPhone's text size, and switch layouts by width in rem

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29 asks that the layout hold at the iPhone's larger text settings and at 200% zoom.
The installed app has no text-size control of its own: Safari's page zoom isn't offered in a
home-screen app, and every size in the app is in rem, which Safari keeps at 16 pixels
whatever the user's setting (WebKit bug 260880). Safari sizes the root from the setting only
through the `-apple-system-body` font keyword. At 200% text, the tab bar's labels, the week
strip's rings, **Eaten** and **Left**, the meal cards' totals, the paired form fields, the
screen header's title, radios, and the account's email collided or overflowed a 360-pixel
screen.

What each iPhone setting gives with the keyword, whether the Accessibility sizes reach it,
and whether a home-screen app follows it aren't documented anywhere found (WebKit's bug,
Craig Hockenberry's and Colin Gourlay's write-ups, and Michael Tsai's summary leave them
open); the user's iPhone check settles them.

## Decision

- **Dynamic Type:** `html { font: -apple-system-body }` inside `@supports (font:
  -apple-system-body)` and `@media (hover: none)`, so only touch devices whose Safari knows the
  keyword get it; macOS Safari has no Dynamic Type and would shrink the root. Line height goes
  back to 1.5, and body keeps the font family. Fields stay at `max(1rem, 16px)`, unlayered so
  it wins over `text-body`, since iPhone zooms into a field under 16 pixels, as a smaller
  setting would make 1rem. The user chose this, accepting that the default setting (likely
  17 pixels) makes everything about 6% larger.
- **Layouts switch by width in rem**, through Tailwind's container queries (`@container`
  and `@max-[…rem]:`): a width in rem shrinks as text grows, so normal text never triggers
  them. The tab bar shows icons only below 17.5 rem, its labels kept for screen readers
  (the user's choice); the week strip's rings share the width and its names drop to one
  letter below 16 rem; paired fields stack below 16 rem; the day title drops to body size below
  12 rem. Elsewhere, wrapping does it: segmented choices wrap, a screen header's action and
  a card header's actions wrap under the title, and an email breaks anywhere. Radios and
  checkboxes no longer shrink.
  The thresholds keep labels and short day names at Apple's default text (17 pixels) on a
  320-pixel Display Zoom screen, and switch from about 21 pixels on a 360-pixel one; a
  segmented choice's row and the amount's unit choice wrap too.
- `e2e/text-size.spec.ts` loads the log, check-in, foods, new food, settings, profile,
  account, and data screens and the picker with the root at 16, 17, 19, 21, 23, and 32
  pixels, and fails when anything in the content crosses its padding, anything in the header
  or a dialog crosses its edges, two controls overlap, or tab labels or week rings overlap;
  it also checks that 17-pixel text keeps the labels and short names at 320 and 360 pixels.
  The amount sheet isn't in it (its user has no food that opens one); the screenshot gallery
  shows it at 200%.

## Alternatives

| Option | Why not |
|---|---|
| Not following Dynamic Type, testing 200% zoom only | The installed app would ignore the user's text size, which is what larger text exists for. |
| Reading the setting in script and setting the root size | Reacts only on reload; the keyword follows a change at once. |
| Media queries on the viewport | Don't change with text size: a 360-pixel phone is the same width at every setting. |
| Tab labels shrinking or wrapping | At 200% even one word per tab doesn't fit five across. |
| A scrolling week strip | Hides days; the rings fit once they share the width. |

## Consequences

- Text follows the iPhone's setting; the layout holds at least to 32-pixel text.
- Progress and weight still overflow at large text until PR 4; the test covers them from then.
- A new component in a narrow space needs a width switch or wrapping, and a screen added to
  the test's list.
- If the iPhone check shows the Accessibility sizes going far past 32 pixels, the switches
  may need lower thresholds, or the root a cap.
