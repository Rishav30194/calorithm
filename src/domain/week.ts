import { addDays, weekStart } from './dates'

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

// How much of a ring a day fills: the share of its target eaten, full and marked over past it.
export const ringShare = (
  eatenKcal: number,
  targetKcal: number,
): { share: number; over: boolean } => ({
  share: Math.min(1, Math.max(0, eatenKcal / targetKcal)),
  over: eatenKcal > targetKcal,
})
