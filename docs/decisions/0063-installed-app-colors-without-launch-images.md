# 0063. The installed app takes the page color for its bar and launch, without launch images

- **Status:** Accepted
- **Date:** 2026-12-05
- **Supersedes:** none

## Context

Phase 29 asks for a `theme-color` per light and dark that matches the header, and a launch
look that matches the first screen, using iOS launch images or colors only once Apple's
documentation has been checked. Before this, `index.html` had one teal `theme-color`
(`#0f766e`) and the manifest used the same teal, while the header sits on the page color
(white in light, `#0b0f10` in dark). Wherever a browser used `theme-color`, its bar was teal
above a white or near-black header. Before the stylesheet arrived, the first frame was the
browser's default white in both themes.

What Apple documents, and what is reported:

- Launch images (`apple-touch-startup-image`) appear only in Apple's archived "Configuring
  Web Applications" guide. They need an image of the exact screen size for each iPhone, and
  a second set for dark mode. A thread on Apple's developer forums reports that they stopped
  working in iOS 16.4.
- Reports on Safari 26 conflict. Some say it ignores `theme-color` and colors the status bar
  from the page's background or a fixed bar at the top; others say a home-screen app still
  uses it. No current Apple documentation settles it.

## Decision

- **Theme color per theme:** two `theme-color` tags, one for each `prefers-color-scheme`,
  each set to that theme's page color (`--bg`), which the header sits on. Browsers that use
  `theme-color` color their bar to match the header; Safari versions that sample the page
  get the same color from `html`'s background.
- **Launch, colors only:** `<meta name="color-scheme" content="light dark">` and a few lines
  of inline CSS in `index.html` set `html`'s background to the page color of each theme. The
  first frame is the right color before the stylesheet arrives, and the boot skeleton then
  shows on the same color.
- **Manifest:** `theme_color` and `background_color` take the light page color, since a
  manifest can't vary by theme. They matter for Android and Chrome installs, which no one
  uses yet.
- `src/ui/theme.node.test.ts` fails if the tags, the inline colors, or the manifest stop
  matching `--bg` in `src/index.css`.

## Alternatives

| Option | Why not |
|---|---|
| Launch images for each iPhone size, light and dark | Documented only in an archived guide, reported not to work since iOS 16.4, and several MB of images in the offline cache |
| Keep the teal theme color | Doesn't match the header, which sits on the page color |
| `apple-mobile-web-app-status-bar-style` | Takes effect only after reinstalling, and `black-translucent` moves the header under the status bar; kept for the case where the iPhone check still shows a mismatch |
| One theme color for both themes | A white bar over the dark theme, or a dark one over the light theme |

## Consequences

- The status bar and the launch take the page color in each theme, wherever the browser
  follows `theme-color` or the page background. What iOS 26 does in a home-screen app is
  unverified until the user's iPhone check.
- A change to `--bg` needs the same change in `index.html` and `vite.config.ts`; the test
  names the place that's out of step.
- A sheet on a phone fills the screen with the raised color, which in dark (`#1c2326`) differs
  from the page color the bar takes (`#0b0f10`); in light both are white. Swapping the tag
  while a sheet is open was left out until the iPhone check shows whether iOS follows the tag
  at all.
- An Android or Chrome install in dark mode shows a white splash at launch, from the
  manifest's light `background_color`, before the page paints. No one uses one yet.
- If the iPhone check shows a teal or white status bar, or a white flash at launch in dark
  mode, revisit `apple-mobile-web-app-status-bar-style` and the launch.

Sources: [Configuring Web Applications (Apple, archived)](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html),
[iOS web app splash screens (Apple Developer Forums)](https://developer.apple.com/forums/thread/733490),
[theme color and status bar notes (joe-bell/skills)](https://github.com/joe-bell/skills/blob/main/skills/apple-web-app/references/theme-color-and-status-bar.md),
[Safari 26 toolbar tinting (1ar.io)](https://1ar.io/updates/safari-26-liquid-glass-web/).
