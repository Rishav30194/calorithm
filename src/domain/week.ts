import { addDays, weekStart } from './dates'
import { kcalBand } from './targets'

// The seven days of the day's week, Monday to Sunday.
export const weekDays = (day: string): string[] => {
  const start = weekStart(day)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

// The latest check-in dated on or before the day: the one whose targets applied that day
// (decision 0036). Null before the first.
export const checkinInEffect = <Checkin extends { date: string }>(
  checkins: readonly Checkin[],
  day: string,
): Checkin | null => {
  let found: Checkin | null = null
  for (const checkin of checkins) {
    if (checkin.date <= day && (found === null || checkin.date > found.date)) found = checkin
  }
  return found
}

// How a day's bar or ring is drawn, in the same bands as its words (decision 0066): the share
// of the target eaten, full on target, or past it a scale that ends at the amount eaten, with
// the target at targetShare along it.
export type Meter =
  | { kind: 'under'; share: number }
  | { kind: 'on' }
  | { kind: 'over'; targetShare: number }

export const meter = (eatenKcal: number, targetKcal: number): Meter => {
  // Targets come from a calorie floor of at least 1,000 kcal; without one, nothing is drawn.
  if (!(targetKcal > 0)) return { kind: 'under', share: 0 }
  const result = kcalBand(eatenKcal, targetKcal)
  switch (result.band) {
    case 'under':
      return { kind: 'under', share: Math.max(0, eatenKcal / targetKcal) }
    case 'on':
      return { kind: 'on' }
    case 'over':
      return { kind: 'over', targetShare: targetKcal / eatenKcal }
  }
}
