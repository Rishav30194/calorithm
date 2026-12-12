# 0092. The setup asks for a weigh-in before the goal, and only the goal's own fields

- **Status:** Accepted
- **Date:** 2026-12-12
- **Supersedes:** none

## Context

Phase 37's scope lists the setup's steps as units, profile, goal, first weigh-in, and first
targets. The goal form checks a goal weight against today's trend weight, and starts **Keep my
weight** at it; before the first weigh-in there's no trend, so the form can do neither. The
goal form in Settings also holds protein, the calorie floor, and a preview of the daily
calories, which before the first check-in can only say it shows later. The user chose both
answers on 2026-12-12, each the recommended option.

## Decision

- **The weigh-in comes before the goal:** units, profile, weigh-in, goal, then (PR 3) the first
  targets. The weigh-in step is the weigh-in sheet's form on the page, whose button saves
  without the toast and moves on. With a weigh-in already saved, a line names the latest, and
  an empty field keeps it; with none, an empty field is an error, since the first check-in
  needs one. A save clears the field, so going back and on again saves nothing twice.
- **The goal step shows only the goal type, goal weight, and rate.** Protein and the calorie
  floor keep their values, and a line says where to set them: Settings, **Goal and targets**. The preview
  is left out, since the first targets are the next step.

## Alternatives

| Option | Why not |
|---|---|
| The scope's order, goal before weigh-in | The goal weight can't be checked against a trend, and Keep has nothing to start at; the goal would need checking again after the weigh-in. |
| The whole goal form, with protein and the floor | Two more fields most new users leave alone, on a form that already needs the keyboard; the defaults suit a start, and Settings has them. |
| The preview in the goal step | Before a first check-in it can only say it shows later; the next step shows the targets themselves. |
| A sheet for the weigh-in, as on Weight | A sheet over a full-screen step adds a layer for one field. |

## Consequences

- A new user's goal is checked against their own trend from the start, and Keep starts at it.
- The goal step starts again when the trend changes, after going back to change the weigh-in,
  so Keep starts at the new trend; anything typed in the goal step is then dropped.
- `WeighInForm` and `GoalForm` each gain a `next` option, which Settings and Weight don't use.
