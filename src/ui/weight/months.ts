import type { TrendPoint } from '@/domain/trend'

// A day's month as YYYY-MM.
export const monthOf = (date: string): string => date.slice(0, 7)

export type MonthGroup = {
  // YYYY-MM.
  month: string
  // The month's weigh-ins, newest first.
  points: TrendPoint[]
}

// The days with a weigh-in, by month, newest month first. Takes trend points oldest first, as
// `trend` returns them.
export const groupByMonth = (points: readonly TrendPoint[]): MonthGroup[] => {
  const groups: MonthGroup[] = []
  for (let index = points.length - 1; index >= 0; index--) {
    const point = points[index]
    if (point === undefined || point.weighInKg === null) continue
    const month = monthOf(point.date)
    const last = groups.at(-1)
    if (last?.month === month) last.points.push(point)
    else groups.push({ month, points: [point] })
  }
  return groups
}

// A YYYY-MM month as "November 2026", built from the parts so the time zone never moves it.
export const formatMonth = (month: string, locale: string): string => {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
    new Date(year, number - 1, 1),
  )
}
