import { addDays } from './dates'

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
