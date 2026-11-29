import { addDays } from './dates'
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
  switch (range) {
    case 'all':
      return firstWeighIn === null || firstWeighIn > today ? today : firstWeighIn
    case '1w':
    case '1m':
    case '3m':
    case '6m':
    case '1y':
      return addDays(today, -(RANGE_DAYS[range] - 1))
    default: {
      const unknown: never = range
      return unknown
    }
  }
}

export type RangeStats = {
  weighIns: number
  // The mean of the weigh-ins in the range, in kg; null without one. Unrounded: the screen
  // rounds once, in the unit it shows.
  averageKg: number | null
  // How far the trend moved over the range, in kg and unrounded: from the day before the range
  // when earlier weigh-ins give it a trend, otherwise from the first weigh-in in it. Null with
  // no earlier trend and fewer than 2 weigh-ins, since one weigh-in shows no change.
  changeKg: number | null
}

// The average and change over the range from `from` to `to`, given the trend points of the
// whole history.
export const rangeStats = (points: readonly TrendPoint[], from: string, to: string): RangeStats => {
  const inRange = points.filter((point) => point.date >= from && point.date <= to)
  const weighed = inRange.flatMap((point) => (point.weighInKg === null ? [] : [point.weighInKg]))
  const last = inRange.at(-1)
  if (weighed.length === 0 || last === undefined) {
    return { weighIns: 0, averageKg: null, changeKg: null }
  }
  const before = points.filter((point) => point.date < from).at(-1)
  const firstWeighIn = inRange.find((point) => point.weighInKg !== null)
  const startKg = before?.trendKg ?? (weighed.length >= 2 ? firstWeighIn?.trendKg : undefined)
  return {
    weighIns: weighed.length,
    averageKg: weighed.reduce((total, kg) => total + kg, 0) / weighed.length,
    changeKg: startKg === undefined ? null : last.trendKg - startKg,
  }
}
