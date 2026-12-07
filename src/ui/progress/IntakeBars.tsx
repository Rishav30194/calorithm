import { formatCount, formatKcal } from '@/domain/format'
import { type DayProgress, intakeScaleTop } from '@/domain/progress'
import { strings } from '@/strings'

import { slotAt } from '../chart/readout'
import { ticks } from '../chart/ticks'
import { useChartReadout } from '../chart/useChartReadout'
import { formatDay } from '../weight/days'
import { INTAKE_CHART, intakeGeometry } from './intakeChart'

// Enough lines to read a day's kcal off the chart, few enough that their labels never touch.
const GRID_LINES = 5

type Props = {
  // The 30 days before today, oldest first; at least one logged.
  days: readonly DayProgress[]
  locale: string
}

const latestLogged = (days: readonly DayProgress[]): number => {
  for (let i = days.length - 1; i >= 0; i--) if (days[i]?.logged) return i
  return days.length - 1
}

// The days as bars, with the target and maintenance as stepped lines and labelled gridlines.
// The chart is a slider over the days (decision 0057): a tap, drag, click, or arrow key picks
// one, which the line above the chart shows and screen readers hear as the slider's value.
export const IntakeBars = ({ days, locale }: Props) => {
  const text = strings.progress
  const { width, height, top, bottom, left, right } = INTAKE_CHART
  const topKcal = intakeScaleTop(days)
  const geometry = intakeGeometry(days, topKcal, ticks(0, topKcal, GRID_LINES))
  const { index, handlers } = useChartReadout({
    dates: days.map((day) => day.date),
    initial: latestLogged(days),
    indexAt: (fraction) => slotAt(fraction, days.length, INTAKE_CHART),
  })
  const kcal = (value: number | null) => (value === null ? null : formatKcal(value, locale))
  const readoutOf = (day: DayProgress) =>
    text.readout(
      formatDay(day.date, locale),
      day.logged ? kcal(day.kcal) : null,
      kcal(day.targetKcal),
      kcal(day.maintenanceKcal),
    )
  const day = days[index]
  const readout = day === undefined ? '' : readoutOf(day)
  // The longest line holds the readout's height, so the chart stays put during a drag.
  const longest = days.map(readoutOf).reduce((a, b) => (b.length > a.length ? b : a), '')
  const picked = geometry.centers[index]
  const slot = (width - left - right) / Math.max(1, days.length)
  const first = days[0]?.date
  const last = days.at(-1)?.date
  const label = (value: number) => formatCount(value, locale)

  return (
    <div className="flex flex-col gap-2">
      {/* Shown for sighted users; screen readers hear it as the slider's value. */}
      <div aria-hidden="true" className="grid font-medium">
        <p className="invisible [grid-area:1/1]">{longest}</p>
        <p className="[grid-area:1/1]">{readout}</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-caption text-muted">
        <div
          role="slider"
          tabIndex={0}
          aria-label={text.chartDay}
          aria-orientation="horizontal"
          aria-valuemin={1}
          aria-valuemax={days.length}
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
            {geometry.bars.map((bar) => (
              <rect
                key={bar.date}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx="1"
                className="fill-kcal"
              />
            ))}
            {/* The picked day: its slot outlined in the text color, as today is in the habit
                grids, over the bars and under the lines. The outline runs over a halo in the
                card's color, since the ink bars are close to the text color (decision 0065). */}
            {picked !== undefined && (
              <>
                <rect
                  x={picked - slot / 2}
                  y={top}
                  width={slot}
                  height={height - top - bottom}
                  rx="2"
                  fill="none"
                  strokeWidth="4.5"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-surface"
                />
                <rect
                  x={picked - slot / 2}
                  y={top}
                  width={slot}
                  height={height - top - bottom}
                  rx="2"
                  fill="none"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-text"
                />
              </>
            )}
            {/* Each line runs over a halo in the card's color, so it shows across the bars. */}
            {geometry.maintenancePath !== '' && (
              <>
                <path
                  d={geometry.maintenancePath}
                  fill="none"
                  strokeWidth="5"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-surface"
                />
                <path
                  d={geometry.maintenancePath}
                  fill="none"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-muted"
                />
              </>
            )}
            {geometry.targetPath !== '' && (
              <>
                <path
                  d={geometry.targetPath}
                  fill="none"
                  strokeWidth="5"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-surface"
                />
                <path
                  d={geometry.targetPath}
                  fill="none"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-text"
                />
              </>
            )}
          </svg>
        </div>
        {/* The labels are text, so they grow with the text size; the widest sets the column. */}
        <div aria-hidden="true" className="relative tabular-nums">
          <span className="invisible">{label(topKcal)}</span>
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
          {first !== undefined && <span>{formatDay(first, locale)}</span>}
          {last !== undefined && <span>{formatDay(last, locale)}</span>}
        </div>
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-x-4 text-caption text-muted">
        <span className="flex items-center gap-1">
          <span className="inline-block size-2.5 rounded-sm bg-kcal" />
          {text.legendEaten}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-text" />
          {text.legendTarget}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-4 border-t-2 border-dashed border-muted" />
          {text.legendMaintenance}
        </span>
      </div>
    </div>
  )
}
