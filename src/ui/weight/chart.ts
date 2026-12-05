import type { TrendPoint } from '@/domain/trend'
import { fromKg, type WeightUnit } from '@/domain/weight'

import { ticks } from '../chart/ticks'

export const CHART = { width: 320, height: 220, left: 8, right: 8, top: 8, bottom: 8 }

// Few enough lines that their labels never touch at 14 rem tall.
const GRID_LINES = 4
// Weights show one decimal, so a 0.25 step would label 79.75 as 79.8.
const GRID_MIN_STEP = 0.5

export type ChartGeometry = {
  dots: { date: string; x: number; y: number }[]
  // An SVG path through the trend, one point per day; empty without points.
  trendPath: string
  // Each point's place on the trend, in the points' order, for the readout.
  days: { date: string; x: number; y: number }[]
  // Each gridline's weight in the shown unit, and its height.
  grid: { value: number; y: number }[]
  lowKg: number
  highKg: number
}

const DAY_MS = 86_400_000
const dayIndex = (from: string, date: string): number =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)

// Places the days from `from` to `to` across the chart, and the weights from the lowest to the
// highest value shown, weigh-in or trend, down it. A range under 1 kg is widened to 1 kg so a
// steady weight doesn't fill the chart with noise. Gridlines fall on round values of `unit`.
export const chartGeometry = (
  points: readonly TrendPoint[],
  from: string,
  to: string,
  unit: WeightUnit,
): ChartGeometry | null => {
  if (points.length === 0) return null
  const values = points.flatMap((point) =>
    point.weighInKg === null ? [point.trendKg] : [point.trendKg, point.weighInKg],
  )
  let low = Math.min(...values)
  let high = Math.max(...values)
  if (high - low < 1) {
    const middle = (high + low) / 2
    low = middle - 0.5
    high = middle + 0.5
  }

  const span = Math.max(1, dayIndex(from, to))
  const plotWidth = CHART.width - CHART.left - CHART.right
  const plotHeight = CHART.height - CHART.top - CHART.bottom
  const x = (date: string) => CHART.left + (dayIndex(from, date) / span) * plotWidth
  // The share of the way down from the top, the same in kg and lb, since one is a multiple of
  // the other.
  const share = (value: number, lowest: number, highest: number) =>
    (highest - value) / (highest - lowest)
  const y = (kg: number) => CHART.top + share(kg, low, high) * plotHeight
  const round = (value: number) => Math.round(value * 10) / 10
  const lowShown = fromKg(low, unit)
  const highShown = fromKg(high, unit)

  return {
    dots: points.flatMap((point) =>
      point.weighInKg === null
        ? []
        : [{ date: point.date, x: round(x(point.date)), y: round(y(point.weighInKg)) }],
    ),
    trendPath: points
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${round(x(point.date))} ${round(y(point.trendKg))}`,
      )
      .join(' '),
    days: points.map((point) => ({
      date: point.date,
      x: round(x(point.date)),
      y: round(y(point.trendKg)),
    })),
    grid: ticks(lowShown, highShown, GRID_LINES, GRID_MIN_STEP).map((value) => ({
      value,
      y: round(CHART.top + share(value, lowShown, highShown) * plotHeight),
    })),
    lowKg: low,
    highKg: high,
  }
}
