import { roundProtein } from './nutrition'

// A kilogram of body weight is about 7,700 kcal, so 1 kg a week is 1,100 kcal a day.
export const KCAL_PER_KG = 7700
const KCAL_PER_DAY_PER_KG_PER_WEEK = KCAL_PER_KG / 7

// The goal rate is capped at this share of trend weight a week (decision 0009).
const RATE_CAP_SHARE = 0.01

export type TargetInput = {
  maintenanceKcal: number
  goalRateKgPerWeek: number
  // Rounded to hundredths, as stored, so the cap matches the database's check exactly.
  trendWeightKg: number
  proteinGPerKg: number
  calorieFloorKcal: number
}

export type Targets = {
  kcal: number
  proteinG: number
  appliedRateKgPerWeek: number
  rateCapped: boolean
  floorApplied: boolean
}

const hundredths = (value: number): number => Math.round(value * 100)

export const targets = (input: TargetInput): Targets => {
  const requested = hundredths(input.goalRateKgPerWeek)
  // Rounded down, so the applied rate never exceeds 1% of trend weight.
  const cap = Math.floor(hundredths(input.trendWeightKg) * RATE_CAP_SHARE)
  const applied = Math.sign(requested) * Math.min(Math.abs(requested), cap)
  const appliedRateKgPerWeek = applied / 100 + 0

  const unfloored = Math.round(
    input.maintenanceKcal + appliedRateKgPerWeek * KCAL_PER_DAY_PER_KG_PER_WEEK,
  )
  const floorApplied = unfloored < input.calorieFloorKcal

  return {
    kcal: floorApplied ? input.calorieFloorKcal : unfloored,
    proteinG: roundProtein(input.proteinGPerKg * input.trendWeightKg),
    appliedRateKgPerWeek,
    rateCapped: applied !== requested,
    floorApplied,
  }
}

export type ProteinGoal = { met: true } | { met: false; left: number }

// Protein is a goal to reach, not a limit: at or past the target it's met, never "over", and
// there's no band below it (decision 0067). Compared at the one decimal shown, so a day never
// reads as 0 g left.
export const proteinGoal = (eaten: number, target: number): ProteinGoal => {
  const tenths = (value: number) => Math.round(value * 10)
  const left = tenths(target) - tenths(eaten)
  return left > 0 ? { met: false, left: left / 10 } : { met: true }
}

// Up to this share of the target past it, a day's kcal reads as on target (decision 0066):
// a few kcal over isn't worth a warning.
const ON_TARGET_PERCENT = 105

export type KcalBand =
  | { band: 'under'; left: number }
  | { band: 'on' }
  | { band: 'over'; over: number }

// Where a day's kcal sits against its target, in the whole kcal shown.
export const kcalBand = (eaten: number, target: number): KcalBand => {
  const e = Math.round(eaten)
  const t = Math.round(target)
  if (e < t) return { band: 'under', left: t - e }
  if (e * 100 <= t * ON_TARGET_PERCENT) return { band: 'on' }
  return { band: 'over', over: e - t }
}
