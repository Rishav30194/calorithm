# 0090. The first-run setup is a full screen that opens once after the first pull

- **Status:** Accepted
- **Date:** 2026-12-12
- **Supersedes:** none

## Context

Phase 37 adds a guided setup so a new user reaches their first targets in one pass, before
friends join. Until now a new account opened on Log, whose only hint was "Save a weekly
check-in…", and the user had to find Units, Profile, Weight, and Plan alone. The setup needs a
place in the app, a moment to open, and a way out. The profile and goal forms are long and use
the keyboard, and Apple's onboarding guidance describes onboarding as fast, fun, and optional.

## Decision

- **Where:** a route of its own, `#/setup`, drawn by the shell without its header and tab bar.
  The setup draws its own header: **Back** (to the step before, from the second step), the
  title, **Skip**, and the sync badge, as the shell's header has it. Under it, the progress dots with a hidden "Step 1 of 2", as the guided
  check-in has (the dots are now the kit's `StepDots`, shared by both).
- **When:** once per start of the app, after that start's first pull of check-ins finds none,
  and only while today's log is shown, the screen the app starts on, with no sheet or dialog
  open on it. A link to another screen is never replaced, and neither is anything being typed
  in a sheet. A device of a user who has check-ins never sees it: the decision waits for this
  start's pull, since an earlier one may predate a check-in saved on another device. Offline,
  there's no pull, so the setup doesn't open; Settings still offers it.
- **Steps:** one at a time, each with one button. Units save as they're chosen, as in
  Settings; the profile form saves with **Next** and moves on, without the toast, and needs
  every field. Steps already seen stay mounted, hidden, so **Back** keeps what was typed, except
  that a change of units clears the profile step's typed values, as in Settings, since text
  typed in one unit means something else in another. Moving on waits until the save's values
  are applied, so the leave guard (decision 0051) no longer counts them as changes.
- **Leaving:** the automatic open, **Skip**, and **Done** each replace the current history
  entry, so browser back never returns to a setup that was skipped or finished. A skip is
  remembered only once the setup is left: with typed changes the leave guard asks first, and
  **Keep editing** stays in the setup with nothing remembered.
- **Way back in:** a **Set up Calorithm** row at the top of Settings while the setup is
  needed, skipped or not.
- **PR 1 ends on Plan:** with units and profile only, the last step's button reads **Done**
  and opens Plan, and is remembered as a skip, so the setup doesn't open again at every start
  while the user finds the weigh-in and check-in on their own. PRs 2 and 3 add the weigh-in,
  the goal, and the first targets.
- **Loading:** the setup's code loads on demand, as other screens' does.

## Alternatives

| Option | Why not |
|---|---|
| A sheet over Log | The profile and goal forms are long and need the keyboard; a sheet leaves less room, and Apple's onboarding is full-screen. |
| Open at every start until done | Without a remembered skip, a user who skips would see it every time (decision 0091). |
| Open from any screen | Replacing a screen opened from a link, or one with a form being filled in, loses the user's place. |
| Open before the first pull | An empty table on a new device doesn't mean there are no check-ins; a returning user would see the setup by mistake. |
| The step in the address (`#/setup/2`) | Lets a link start halfway, past steps the later ones need; Back in the header covers going back. |

## Consequences

- A new account lands in the setup about a second after its first sign-in, and every later
  start of the app opens it again until it's skipped or a check-in is saved.
- Browser tests sign in through `signInAs`, which waits for the app's decision and skips the
  setup unless the test asks to keep it; the setup's own tests use the new seed user
  `setup.user@calorithm.test`.
- Offline, the profile step can't move on, since the profile saves to the server; it shows the
  form's offline message and keeps **Skip**.
- Worth revisiting if users skip it more often than they finish it.
