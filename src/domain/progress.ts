import { roundKcal, roundProtein } from './nutrition'

// One day on the progress views (phase 20). Targets come from the check-in in effect that day
// (decision 0036), and are null before the first.
export type DayProgress = {
  date: string
  // Something logged, or the day marked complete; an unlogged day's kcal and protein are 0.
  logged: boolean
  kcal: number
  proteinG: number
  targetKcal: number | null
  targetProteinG: number | null
}

export type AverageIntake = {
  // The logged days averaged.
  days: number
  kcal: number
  proteinG: number
  // The average target over the same days; null unless every one of them has a target, since
  // some days' target against all days' intake would mislead.
  targetKcal: number | null
  targetProteinG: number | null
}

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length

// The mean of the logged days up to and including today (decision 0037): an unlogged day
// would read as eating nothing. Null when no day counts.
export const averageIntake = (
  days: readonly DayProgress[],
  today: string,
): AverageIntake | null => {
  const counted = days.filter((day) => day.logged && day.date <= today)
  if (counted.length === 0) return null
  const kcalTargets = counted.flatMap((day) => (day.targetKcal === null ? [] : [day.targetKcal]))
  const proteinTargets = counted.flatMap((day) =>
    day.targetProteinG === null ? [] : [day.targetProteinG],
  )
  const all = counted.length
  return {
    days: counted.length,
    kcal: roundKcal(mean(counted.map((day) => day.kcal))),
    proteinG: roundProtein(mean(counted.map((day) => day.proteinG))),
    targetKcal: kcalTargets.length < all ? null : roundKcal(mean(kcalTargets)),
    targetProteinG: proteinTargets.length < all ? null : roundProtein(mean(proteinTargets)),
  }
}
