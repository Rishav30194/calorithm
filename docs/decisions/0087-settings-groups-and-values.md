# 0087. Settings are grouped lists that show each plan setting's value

- **Status:** Accepted
- **Date:** 2026-12-10
- **Supersedes:** none

## Context

Phase 36's acceptance criteria ask that every setting's current value be visible from the
Settings list or its section without opening a field. The list showed a fixed description
under each row, such as "Height, birth date, sex, and activity", so seeing a value meant
opening its section. Only the Library (decision 0078) had a heading. The user chose option A
when the phase was planned: values on the Settings list's rows, and the section screens stay
forms, not lists that open a sheet per value.

## Decision

- **Groups:** **Library** (Foods, Recipes), **Your plan** (Profile, Goal and targets,
  Higher-calorie days), **App** (Units, Sync, Your data; **About** joins in phase 36's
  fifth PR), and **Account**. Each group is a region named by its heading.
- **Values:** the plan rows and Units show a value before the chevron in place of their
  description:

  | Row | Value |
  |---|---|
  | Profile | Height and activity ("180 cm, Moderate", "5 ft 11 in, Moderate"), or "Incomplete" while any field is missing |
  | Goal and targets | "Lose 0.5 kg a week", "Gain 0.5 lb a week", "Keep 80 kg", or "Keep" before a weight is set |
  | Higher-calorie days | "Off", up to three short day names ("Sat and Sun"), or a count ("4 days") |
  | Units | "kg" or "lb" |

- **Source:** this device's copy of the profile alone (`useLocalProfile`), so the values show
  offline. A device with no copy yet, before its first sync, keeps the descriptions rather
  than show defaults that could contradict the server's copy.
- **Large text:** a row with a value stacks it under the title where the row is narrower
  than 18rem, as `ListRow` does (decision 0082); `LinkRow` gains the same `stack` option.

Sync, Your data, and Account keep their descriptions; Sync's row changes in the next PR
(decision 0088).

## Alternatives

| Option | Why not |
|---|---|
| Section screens as lists, each value opening a sheet (option B) | The user chose A. The forms already validate fields together, such as the goal weight against the trend. |
| Values from the server's copy, as the section forms load it | The list would wait on the network and show nothing offline. |
| Defaults when this device has no copy | A new device would show "Off" and "Keep" for a profile that may have other values on the server. |
| Every profile field in the Profile row | Height, age, sex, and activity don't fit half a 360-pixel row. Height and activity tell the most apart; the section shows the rest. |

## Consequences

- Each plan setting's value shows from the list, offline.
- `src/ui/profile/summary.ts` owns the values' wording, with tests; a new setting in a plan
  section needs its value there.
- The protein and calorie floor settings don't show on the list; Goal and targets shows them
  once opened, which the criteria allow.
