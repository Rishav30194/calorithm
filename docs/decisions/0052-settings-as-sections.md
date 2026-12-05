# 0052. Settings as sections, each saving its own fields

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Phase 27 makes settings a list of sections, each its own screen and each saving on its own,
with **Delete account** last and set apart. The profile was one form with one save for
everything the check-in reads. Split three ways, two of its checks span sections: a new
calorie floor can leave the saved higher-calorie days' extra too large, and a new extra is
limited by the saved floor. A section also stays on screen after its save, where the food and
recipe editors move on, which decision 0051's `guardSave` didn't cover.

## Decision

- **Routes:** `#/settings` lists seven sections; each opens at `#/settings/<section>`
  (`profile`, `goal`, `higher-days`, `units`, `sync`, `data`, `account`), an inner screen
  with **Back to settings** in its header. The account's row shows the email.
- **Profile split:** Profile (height, birth date, sex, activity), Goal and targets (goal,
  goal weight, protein, calorie floor), and Higher-calorie days. Each form parses only its
  own fields, through `sectionValues`, which keeps every other field as shown, so a save can
  change nothing outside its section; a property test checks this for any input.
- **Checks across sections:** each section checks against the other's **saved** value. A new
  floor that leaves the saved extra too large is refused on the floor field, saying how much
  extra the floor allows and pointing to Higher-calorie days; the extra is still checked
  against the saved floor, as before.
- **Leaving after a save:** a section compares with what it last saved. The permission a
  save gives (decision 0051) ends after any render where the form holds no changes, so an
  edit after a save asks again, even when the save stored a value the form filled in by
  itself (the trend weight as the weight to keep).
- **Account:** **Sign out**, then a divider, a line on what deleting does, and **Delete
  account** in the danger tone; the confirming step stays in its dialog.

## Alternatives

| Option | Why not |
|---|---|
| One settings page with collapsible sections | One long page again, and one form's changes would block leaving all the others. |
| Saving every section's changes together | The phase asks that each section saves on its own and never changes another's values. |
| Trimming the saved extra when a new floor leaves it too large | Changes a setting the user didn't touch, in a section they aren't on. |
| Moving the floor into Higher-calorie days | The floor bounds every day's target, not only the higher days; it belongs with the targets. |

## Consequences

- No stored data, schema, or calculation changes: the same profile row and the same
  `profileErrors`, `maxExtraKcal`, and `weekTargets` checks.
- Raising the floor past what the saved extra allows takes two saves: lower the extra first,
  then the floor.
- Links that sent users to settings now open the section: the check-in's missing-profile
  prompt opens Profile, and the export reminder opens Your data.
