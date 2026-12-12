import { useState } from 'react'

import type { GoalBasis } from '@/data/checkins'
import { higherDayCount, maxExtraKcal, type WeekPlan } from '@/domain/calorieDays'
import { formatKcal, formatWeight } from '@/domain/format'
import { goalPreview, maintenanceBand } from '@/domain/goal'
import {
  CALORIE_FLOOR_MAX,
  CALORIE_FLOOR_MIN,
  type GoalDirection,
  type ProfileSettings,
  proteinOptions,
} from '@/domain/profile'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { SegmentedControl } from '../kit/SegmentedControl'
import { SelectField } from '../kit/SelectField'
import { TextField } from '../kit/TextField'
import { targetWeightText, typedGoal } from './parse'
import { SectionActions, type SectionProps, useSectionForm } from './useSectionForm'

type Props = SectionProps & {
  // The latest check-in's targets, for checking a new floor against the saved higher-calorie
  // days; null before the first check-in.
  plan: WeekPlan | null
  // The latest estimate and today's trend weight, for the goal preview (decision 0035).
  basis: GoalBasis
  // In the first-run setup: the step's button, and what follows a save. Only the goal's own
  // fields show (decision 0092); protein and the floor keep their values, and the first
  // targets follow as the next step, so there's no preview.
  next?: { label: string; onDone: () => void } | undefined
}

const directions = ['lose', 'maintain', 'gain'] as const

// The Goal and targets section: the goal, protein, and the calorie floor.
export const GoalForm = ({ plan, basis, next, ...props }: Props) => {
  const text = strings.profile
  const { settings, unit, today, locale } = props
  // Keeping a weight with none saved (a profile from before phase 18) starts at today's trend
  // weight, which a save then stores.
  const { values, setValues, edited, shown, errors, status, set, submit } = useSectionForm({
    ...props,
    section: 'goal',
    trendWeightKg: basis.trendWeightKg,
    next: next?.onDone,
    opening: (saved) =>
      saved.goalDirection === 'maintain' &&
      saved.targetWeight === '' &&
      basis.trendWeightKg !== null
        ? { ...saved, targetWeight: targetWeightText(basis.trendWeightKg, unit, locale) }
        : saved,
  })
  // Set when a new floor leaves the saved higher-calorie days' extra too large.
  const [daysLimit, setDaysLimit] = useState<number | null>(null)

  // Keeping a weight starts at today's trend weight; a goal starts empty, to be typed.
  const setGoalDirection = (direction: GoalDirection) => {
    const trendKg = basis.trendWeightKg
    setValues((current) => {
      if (direction === current.goalDirection) return current
      // Back to the saved direction restores its saved weight.
      const targetWeight =
        direction === shown.goalDirection && shown.targetWeight !== ''
          ? shown.targetWeight
          : direction === 'maintain'
            ? trendKg === null
              ? current.targetWeight
              : targetWeightText(trendKg, unit, locale)
            : current.goalDirection === 'maintain'
              ? ''
              : current.targetWeight
      return { ...current, goalDirection: direction, targetWeight }
    })
    edited()
  }

  // A weight shown as saved or as the trend, untouched, keeps its exact value: pounds round to
  // a tenth, which would move it by up to 0.03 kg.
  const exactTarget = (kg: number): number => {
    for (const known of [settings.targetWeightKg, basis.trendWeightKg]) {
      if (known !== null && values.targetWeight === targetWeightText(known, unit, locale)) {
        return known
      }
    }
    return kg
  }

  // The higher-calorie days are saved in their own section, so a new floor is checked against
  // their saved extra: the most the floor allows at the latest target, before the first
  // check-in nothing.
  const checkFloor = ({ calorieFloorKcal }: Partial<ProfileSettings>) => {
    const days = settings.calorieDays
    // A floor no higher than the saved one leaves at least as much room, so it's never
    // refused, even when a check-in has already left the saved extra over its limit.
    if (
      calorieFloorKcal === undefined ||
      calorieFloorKcal <= settings.calorieFloorKcal ||
      plan === null ||
      !days ||
      days.days === 0
    ) {
      return null
    }
    const floor = Math.max(plan.floorKcal, calorieFloorKcal)
    const allowed = maxExtraKcal(plan.kcalTarget, floor, higherDayCount(days.days))
    if (days.extraKcal <= allowed) return null
    setDaysLimit(allowed)
    return { calorieFloorDays: true as const }
  }

  const exact = (changes: Partial<ProfileSettings>): Partial<ProfileSettings> =>
    typeof changes.targetWeightKg === 'number'
      ? { ...changes, targetWeightKg: exactTarget(changes.targetWeightKg) }
      : changes

  const typed = typedGoal(values, unit)
  const goal = typed && { ...typed, targetWeightKg: exactTarget(typed.targetWeightKg) }
  // A valid floor typed in the form is the one the next check-in would use.
  const typedFloor = Number(values.calorieFloorKcal)
  const previewFloor =
    Number.isInteger(typedFloor) &&
    typedFloor >= CALORIE_FLOOR_MIN &&
    typedFloor <= CALORIE_FLOOR_MAX
      ? typedFloor
      : basis.floorKcal
  const outlook =
    goal !== null && basis.maintenanceKcal !== null && basis.trendWeightKg !== null
      ? goalPreview({
          today,
          maintenanceKcal: basis.maintenanceKcal,
          trendWeightKg: basis.trendWeightKg,
          calorieFloorKcal: previewFloor,
          ...goal,
        })
      : null
  const band =
    goal !== null && goal.goalRateKgPerWeek === 0 ? maintenanceBand(goal.targetWeightKg) : null
  const weight = (kg: number) => formatWeight(kg, unit, locale)
  const targetError = errors.targetWeight
    ? text.errors.targetWeight[unit]
    : errors.targetWeightBehind && basis.trendWeightKg !== null
      ? values.goalDirection === 'gain'
        ? text.errors.targetWeightAbove(weight(basis.trendWeightKg))
        : text.errors.targetWeightBelow(weight(basis.trendWeightKg))
      : undefined
  const floorError = errors.calorieFloor
    ? text.errors.calorieFloor
    : errors.calorieFloorDays && daysLimit !== null
      ? daysLimit === 0
        ? text.errors.calorieFloorDaysNone
        : text.errors.calorieFloorDays(formatKcal(daysLimit, locale))
      : undefined
  const decimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

  return (
    <form
      onSubmit={(event) => {
        // Set again by the check, so a refusal for another reason doesn't name a stale limit.
        setDaysLimit(null)
        void submit(event, { check: checkFloor, prepare: exact })
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <SegmentedControl
        legend={text.goal}
        showLegend
        hint={text.goalHint}
        name="goal"
        options={directions.map((direction) => ({
          value: direction,
          label: (
            <>
              <span aria-hidden="true">{text.goalShort[direction]}</span>
              <span className="sr-only">{text[direction]}</span>
            </>
          ),
        }))}
        value={values.goalDirection}
        onChange={setGoalDirection}
      />
      {values.goalDirection !== 'maintain' && (
        <TextField
          label={text.goalAmount(unit)}
          value={values.goalAmount}
          onChange={(value) => set('goalAmount', value)}
          inputMode="decimal"
          error={errors.goalRate ? text.errors.goalRate[unit] : undefined}
        />
      )}
      <TextField
        label={values.goalDirection === 'maintain' ? text.keepWeight(unit) : text.goalWeight(unit)}
        {...(values.goalDirection === 'maintain' && { hint: text.keepWeightHint })}
        value={values.targetWeight}
        onChange={(value) => set('targetWeight', value)}
        inputMode="decimal"
        error={targetError}
      />
      {!next && (
        <>
          <section aria-label={text.goalPreview} className="flex flex-col gap-1">
            <h2 className="font-medium">{text.goalPreview}</h2>
            {basis.maintenanceKcal === null ? (
              <p className="text-caption text-muted">{text.previewLater}</p>
            ) : outlook === null ? (
              <p className="text-caption text-muted">
                {basis.trendWeightKg === null ? text.previewNoTrend : text.previewIncomplete}
              </p>
            ) : (
              <>
                <p>{text.previewKcal(formatKcal(outlook.kcal, locale))}</p>
                {outlook.projectedDate !== null && goal !== null && (
                  <p>
                    {text.previewDate(
                      weight(goal.targetWeightKg),
                      longDate(outlook.projectedDate, locale),
                    )}
                  </p>
                )}
                {band && <p>{text.previewBand(weight(band.lowKg), weight(band.highKg))}</p>}
              </>
            )}
          </section>

          <SelectField
            label={text.protein}
            value={values.proteinGPerKg}
            onChange={(value) => set('proteinGPerKg', value)}
            options={proteinOptions.map((option) => ({
              value: String(option),
              label: decimal.format(option),
            }))}
            error={errors.protein ? text.errors.protein : undefined}
          />

          <TextField
            label={text.calorieFloor}
            hint={text.calorieFloorHint}
            value={values.calorieFloorKcal}
            onChange={(value) => set('calorieFloorKcal', value)}
            inputMode="numeric"
            error={floorError}
          />
        </>
      )}

      <SectionActions status={status} nextLabel={next?.label} />
    </form>
  )
}
