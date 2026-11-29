import { addDays, weekStart } from './dates'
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
  // The check-in's maintenance estimate in effect that day; null before the first.
  maintenanceKcal: number | null
  // Marked complete on the log, and weighed in, for the habits grids.
  complete: boolean
  weighedIn: boolean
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

export type Difference = {
  // The average of eaten minus the line, in whole kcal: below 0 is under it.
  kcal: number
  // The logged days that had the line.
  days: number
}

export type IntakeSummary = {
  loggedDays: number
  averageKcal: number | null
  vsTarget: Difference | null
  vsMaintenance: Difference | null
}

const difference = (pairs: readonly (readonly [number, number | null])[]): Difference | null => {
  const gaps = pairs.flatMap(([eaten, line]) => (line === null ? [] : [eaten - line]))
  return gaps.length === 0 ? null : { kcal: roundKcal(mean(gaps)), days: gaps.length }
}

// The logged days before today (decision 0037: a half-logged today would pull the averages
// down): their average kcal, and each day's difference from its own target and maintenance,
// averaged over the days that had one. Each difference pairs a day with its own line, so
// days without one are left out rather than hiding the comparison.
export const intakeSummary = (days: readonly DayProgress[], today: string): IntakeSummary => {
  const counted = days.filter((day) => day.logged && day.date < today)
  return {
    loggedDays: counted.length,
    averageKcal: counted.length === 0 ? null : roundKcal(mean(counted.map((day) => day.kcal))),
    vsTarget: difference(counted.map((day) => [day.kcal, day.targetKcal] as const)),
    vsMaintenance: difference(counted.map((day) => [day.kcal, day.maintenanceKcal] as const)),
  }
}

const SCALE_STEP = 500

// The top of the intake chart: the highest kcal, target, or maintenance shown, rounded up to
// the next 500, and never 0, so an empty range still has a scale.
export const intakeScaleTop = (days: readonly DayProgress[]): number => {
  const highest = Math.max(
    0,
    ...days.flatMap((day) => [day.kcal, day.targetKcal ?? 0, day.maintenanceKcal ?? 0]),
  )
  return Math.max(SCALE_STEP, Math.ceil(highest / SCALE_STEP) * SCALE_STEP)
}

// The days from first to last as weeks, Monday to Sunday, with null for the days of the first
// and last weeks outside the range. Empty when last is before first.
export const calendarWeeks = (first: string, last: string): (string | null)[][] => {
  if (last < first) return []
  const start = weekStart(first)
  const weeks: (string | null)[][] = []
  for (let monday = start; monday <= last; monday = addDays(monday, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i)
        return date < first || date > last ? null : date
      }),
    )
  }
  return weeks
}

export type HabitCount = {
  // Days from Monday of today's week up to today: "n of 7 this week".
  week: number
  // Days in the range up to today.
  range: number
}

export type HabitCounts = { weighedIn: HabitCount; complete: HabitCount }

// How often each habit happened, counting no day after today.
export const habitCounts = (days: readonly DayProgress[], today: string): HabitCounts => {
  const monday = weekStart(today)
  const past = days.filter((day) => day.date <= today)
  const count = (done: (day: DayProgress) => boolean): HabitCount => ({
    week: past.filter((day) => day.date >= monday && done(day)).length,
    range: past.filter(done).length,
  })
  return {
    weighedIn: count((day) => day.weighedIn),
    complete: count((day) => day.complete),
  }
}
