import { addDays } from './dates'
import { roundTo } from './nutrition'
import type { TrendPoint } from './trend'

// The weight chart's ranges (phase 20), shortest first.
export const weightRanges = ['1w', '1m', '3m', '6m', '1y', 'all'] as const

export type WeightRange = (typeof weightRanges)[number]

// Each fixed range in days, today included.
const RANGE_DAYS: Record<Exclude<WeightRange, 'all'>, number> = {
  '1w': 7,
  '1m': 30,
  '3m': 90,
  '6m': 182,
  '1y': 365,
}

// The range's first day: all starts at the first weigh-in, or today without one.
export const rangeStart = (
  range: WeightRange,
  today: string,
  firstWeighIn: string | null,
): string => {
  if (range === 'all') return firstWeighIn === null || firstWeighIn > today ? today : firstWeighIn
  return addDays(today, -(RANGE_DAYS[range] - 1))
}

export type RangeStats = {
  weighIns: number
  // The mean of the weigh-ins in the range, in hundredths of a kg; null without one.
  averageKg: number | null
  // The trend at the range's last day minus the trend at its first weigh-in, in hundredths;
  // null with fewer than 2 weigh-ins, since one weigh-in shows no change.
  changeKg: number | null
}

// The average and change over a range, from trend points covering it; points outside the
// range are ignored.
export const rangeStats = (points: readonly TrendPoint[], from: string, to: string): RangeStats => {
  const inRange = points.filter((point) => point.date >= from && point.date <= to)
  const weighed = inRange.flatMap((point) => (point.weighInKg === null ? [] : [point]))
  const first = weighed[0]
  const last = inRange.at(-1)
  if (first === undefined || last === undefined) {
    return { weighIns: 0, averageKg: null, changeKg: null }
  }
  const sum = weighed.reduce((total, point) => total + (point.weighInKg ?? 0), 0)
  return {
    weighIns: weighed.length,
    averageKg: roundTo(sum / weighed.length, 2),
    changeKg: weighed.length < 2 ? null : roundTo(last.trendKg - first.trendKg, 2),
  }
}
