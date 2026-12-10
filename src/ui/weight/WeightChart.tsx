import { useId, useMemo } from 'react'

import { formatWeight } from '@/domain/format'
import type { TrendPoint } from '@/domain/trend'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { nearestAt } from '../chart/readout'
import { useChartReadout } from '../chart/useChartReadout'
import { CHART, chartGeometry } from './chart'
import { dayFormatter, formatDay } from './days'

type Props = {
  points: readonly TrendPoint[]
  from: string
  to: string
  unit: WeightUnit
  locale: string
}

const latestWeighIn = (points: readonly TrendPoint[]): number => {
  for (let i = points.length - 1; i >= 0; i--) if (points[i]?.weighInKg !== null) return i
  return points.length - 1
}

// Zero-length segments with round caps draw as dots. Circles would stretch into ovals with the
// drawing, while a non-scaling stroke keeps its shape.
const dotsPath = (dots: readonly { x: number; y: number }[]): string =>
  dots.map((dot) => `M${dot.x} ${dot.y}h0`).join(' ')

// The trend as a line over the weigh-ins as dots, with labelled gridlines. The chart is a slider
// over the days (decision 0057): a tap, drag, click, or arrow key picks one, which the line
// above the chart shows and screen readers hear as the slider's value. The summary gives the
// range, and the weigh-ins list holds the same values.
export const WeightChart = ({ points, from, to, unit, locale }: Props) => {
  const text = strings.weight
  const titleId = useId()
  const { width, height, top, bottom, left, right } = CHART
  // The axis starts at the first point, so a short history fills the chart.
  const first = points[0]?.date ?? from
  // A drag re-renders on every move, and the longest range holds years of days, so the
  // drawing and every day's line are worked out once per range.
  const geometry = useMemo(() => chartGeometry(points, first, to, unit), [points, first, to, unit])
  const { sentences, lines, holders } = useMemo(() => {
    const day = dayFormatter(locale)
    const weight = (kg: number) => formatWeight(kg, unit, locale)
    const parts = (point: TrendPoint) =>
      [point.weighInKg === null ? null : weight(point.weighInKg), weight(point.trendKg)] as const
    const sentences = points.map((point) => text.readout(day(point.date), ...parts(point)))
    // One line at 360 pixels in either unit, with the weekday (e2e/weight.spec.ts).
    const lines = points.map((point) => text.readoutLine(day(point.date), ...parts(point)))
    // The longest line with a weigh-in and the longest without hold the readout's height, so
    // the chart stays put during a drag, even where large text wraps them.
    const longest = (weighed: boolean) =>
      lines
        .filter((_, i) => (points[i]?.weighInKg !== null) === weighed)
        .reduce((a, b) => (b.length > a.length ? b : a), '')
    return {
      sentences,
      lines,
      holders: [...new Set([longest(true), longest(false)])].filter(Boolean),
    }
  }, [points, unit, locale])
  const { index, handlers } = useChartReadout({
    dates: points.map((point) => point.date),
    initial: latestWeighIn(points),
    indexAt: (fraction) => nearestAt(fraction, points.length, CHART),
  })
  if (!geometry) return null

  // The summary names the real lowest and highest weigh-in, not the chart's widened bounds;
  // with no weigh-in in the window, the carried trend.
  const weighed = points.flatMap((point) => (point.weighInKg === null ? [] : [point.weighInKg]))
  const shown = weighed.length > 0 ? weighed : points.map((point) => point.trendKg)
  const lowest = formatWeight(Math.min(...shown), unit, locale)
  const highest = formatWeight(Math.max(...shown), unit, locale)
  const start = formatDay(first, locale)
  const end = formatDay(to, locale)

  const readout = sentences[index] ?? ''
  const shownLine = lines[index] ?? ''
  const picked = geometry.days[index]
  // Gridline values are round, so one decimal shows each exactly.
  const label = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format
  const widest = geometry.grid
    .map((line) => label(line.value))
    .reduce((a, b) => (b.length > a.length ? b : a), '')

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-heading font-semibold">
        {text.chartTitle}
      </h2>
      <p className="sr-only">{text.chartSummary(start, end, lowest, highest)}</p>
      {/* Shown for sighted users; screen readers hear it as the slider's value. */}
      <div aria-hidden="true" className="grid font-medium">
        {holders.map((line) => (
          <p key={line} className="invisible [grid-area:1/1]">
            {line}
          </p>
        ))}
        <p className="[grid-area:1/1]">{shownLine}</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-caption text-muted">
        <div
          role="slider"
          tabIndex={0}
          aria-label={text.chartDay}
          aria-orientation="horizontal"
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={index + 1}
          aria-valuetext={readout}
          {...handlers}
          // pan-y leaves vertical swipes to the page, so a sideways drag reads days.
          className="cursor-pointer touch-pan-y rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {/* A height in rem grows with the text size, as the labels beside it do; the drawing
              stretches to fit, and its lines keep their width. */}
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="block h-56 w-full"
            role="presentation"
          >
            {geometry.grid.map((line) => (
              <line
                key={line.value}
                x1={left}
                x2={width - right}
                y1={line.y}
                y2={line.y}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
                className="stroke-border"
              />
            ))}
            {/* The picked day: a rule in the muted color, under the weigh-ins and the trend,
                so it doesn't compete with the trend's text color (decision 0065). */}
            {picked !== undefined && (
              <line
                x1={picked.x}
                x2={picked.x}
                y1={top}
                y2={height - bottom}
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
                className="stroke-muted"
              />
            )}
            <path
              d={dotsPath(geometry.dots)}
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-muted"
            />
            <path
              d={geometry.trendPath}
              fill="none"
              strokeWidth="2.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-text"
            />
            {/* The picked day's trend, marked in the text color over a halo in the card's. */}
            {picked !== undefined && (
              <>
                <path
                  d={dotsPath([picked])}
                  fill="none"
                  strokeWidth="12"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-surface"
                />
                <path
                  d={dotsPath([picked])}
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-text"
                />
              </>
            )}
          </svg>
        </div>
        {/* The labels are text, so they grow with the text size; the widest sets the column. */}
        <div aria-hidden="true" className="relative tabular-nums">
          <span className="invisible">{widest}</span>
          {geometry.grid.map((line) => (
            <span
              key={line.value}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(line.y / height) * 100}%` }}
            >
              {label(line.value)}
            </span>
          ))}
        </div>
        <div aria-hidden="true" className="flex justify-between">
          <span>{start}</span>
          <span>{end}</span>
        </div>
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-x-4 text-caption text-muted">
        <span className="flex items-center gap-1">
          <span className="inline-block size-2.5 rounded-full bg-muted" />
          {text.legendWeighIns}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-text" />
          {text.legendTrend}
        </span>
      </div>
    </section>
  )
}
