import { addDays } from './dates'
import { KCAL_PER_KG, targets } from './targets'

// The rules in decision 0035. Weights and rates are worked in whole hundredths, as stored.
const BAND_SHARE = 0.015
const MIN_BAND_HALF_WIDTH = 100
const RETURN_RATE_SHARE = 0.0025

export const goalModes = ['toward_goal', 'goal_reached', 'maintaining', 'returning'] as const

export type GoalMode = (typeof goalModes)[number]

const hundredths = (value: number): number => Math.round(value * 100)

export type Band = { lowKg: number; highKg: number }

export const maintenanceBand = (targetWeightKg: number): Band => {
  const target = hundredths(targetWeightKg)
  const half = Math.max(Math.round(target * BAND_SHARE), MIN_BAND_HALF_WIDTH)
  return { lowKg: (target - half) / 100, highKg: (target + half) / 100 }
}

// At least 0.01 kg a week, so a trend outside the band always moves back.
export const returnRate = (trendWeightKg: number): number =>
  Math.max(Math.floor(hundredths(trendWeightKg) * RETURN_RATE_SHARE), 1) / 100

export type GoalInput = {
  trendWeightKg: number
  goalRateKgPerWeek: number
  targetWeightKg: number | null
}

// The rate a check-in requests, before the rate cap and the floor apply.
export type GoalPlan = { mode: GoalMode | null; rateKgPerWeek: number }

export const planGoal = ({
  trendWeightKg,
  goalRateKgPerWeek,
  targetWeightKg,
}: GoalInput): GoalPlan => {
  if (targetWeightKg === null) return { mode: null, rateKgPerWeek: goalRateKgPerWeek }

  const trend = hundredths(trendWeightKg)
  const target = hundredths(targetWeightKg)
  const rate = hundredths(goalRateKgPerWeek)

  if (rate !== 0) {
    // At or past the goal in the direction of travel.
    const reached = rate < 0 ? trend <= target : trend >= target
    return reached
      ? { mode: 'goal_reached', rateKgPerWeek: 0 }
      : { mode: 'toward_goal', rateKgPerWeek: goalRateKgPerWeek }
  }

  const { lowKg, highKg } = maintenanceBand(targetWeightKg)
  if (trend > hundredths(highKg))
    return { mode: 'returning', rateKgPerWeek: -returnRate(trendWeightKg) }
  if (trend < hundredths(lowKg))
    return { mode: 'returning', rateKgPerWeek: returnRate(trendWeightKg) }
  return { mode: 'maintaining', rateKgPerWeek: 0 }
}

export type GoalCheckin = {
  date: string
  goalMode: GoalMode | null
  targetWeightKg: number | null
  trendWeightKg: number
}

export type GoalStart = { date: string; trendWeightKg: number }

// Where the shown check-in's goal began (decision 0055): the trend at the earliest check-in in
// the latest unbroken run heading for the same goal weight, counting back from the shown one.
// A check-in with another goal weight, or one that had reached the goal or was keeping a
// weight, ends the run. Null unless the shown check-in heads for a goal.
export const goalStart = (
  shown: GoalCheckin,
  earlier: readonly GoalCheckin[],
): GoalStart | null => {
  if (shown.targetWeightKg === null || shown.goalMode !== 'toward_goal') return null
  const target = hundredths(shown.targetWeightKg)
  const before = earlier
    .filter((checkin) => checkin.date < shown.date)
    .sort((a, b) => b.date.localeCompare(a.date))
  let start: GoalCheckin = shown
  for (const checkin of before) {
    const sameRun =
      checkin.goalMode === 'toward_goal' &&
      checkin.targetWeightKg !== null &&
      hundredths(checkin.targetWeightKg) === target
    if (!sameRun) break
    start = checkin
  }
  return { date: start.date, trendWeightKg: start.trendWeightKg }
}

// The first day the trend, moving at the applied rate, reaches the goal weight; null when it
// never would.
export const projectedGoalDate = (
  today: string,
  trendWeightKg: number,
  goalWeightKg: number,
  appliedRateKgPerWeek: number,
): string | null => {
  const remaining = hundredths(goalWeightKg) - hundredths(trendWeightKg)
  const rate = hundredths(appliedRateKgPerWeek)
  if (rate === 0 || remaining === 0 || Math.sign(remaining) !== Math.sign(rate)) return null
  // Multiplied first, so a whole number of days stays exact.
  return addDays(today, Math.ceil((remaining * 7) / rate))
}

// Whether a goal weight lies ahead of the trend in the rate's direction. One that doesn't would
// read as already reached at the next check-in, so the profile refuses it.
export const goalAhead = (
  trendWeightKg: number,
  goalRateKgPerWeek: number,
  targetWeightKg: number,
): boolean => {
  const rate = hundredths(goalRateKgPerWeek)
  const gap = hundredths(targetWeightKg) - hundredths(trendWeightKg)
  return rate === 0 || Math.sign(gap) === Math.sign(rate)
}

// The rate a daily kcal target gives at a maintenance estimate, in hundredths rounded toward
// zero. Below the applied rate when the calorie floor raised the target, so a projection from it
// isn't too early.
export const effectiveRate = (kcalTarget: number, maintenanceKcal: number): number => {
  const rate = Math.trunc(((kcalTarget - maintenanceKcal) * 7 * 100) / KCAL_PER_KG)
  return rate / 100 + 0
}

export type GoalPreviewInput = {
  today: string
  maintenanceKcal: number
  trendWeightKg: number
  goalRateKgPerWeek: number
  targetWeightKg: number
  calorieFloorKcal: number
}

export type GoalPreview = { mode: GoalMode; kcal: number; projectedDate: string | null }

// What a goal would give at the latest maintenance estimate, for the profile form: the daily
// kcal after the rate cap and the floor, and the projected date toward a goal weight.
export const goalPreview = (input: GoalPreviewInput): GoalPreview => {
  const plan = planGoal(input)
  const result = targets({
    maintenanceKcal: input.maintenanceKcal,
    goalRateKgPerWeek: plan.rateKgPerWeek,
    trendWeightKg: input.trendWeightKg,
    // Protein isn't part of the preview; any allowed setting gives the same kcal.
    proteinGPerKg: 1.8,
    calorieFloorKcal: input.calorieFloorKcal,
  })
  // A target weight always gives a mode.
  const mode = plan.mode ?? 'maintaining'
  const projectedDate =
    mode === 'toward_goal'
      ? projectedGoalDate(
          input.today,
          input.trendWeightKg,
          input.targetWeightKg,
          result.floorApplied
            ? effectiveRate(result.kcal, input.maintenanceKcal)
            : result.appliedRateKgPerWeek,
        )
      : null
  return { mode, kcal: result.kcal, projectedDate }
}
