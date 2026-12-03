import { useId } from 'react'

import { formatCount, formatKcal } from '@/domain/format'
import { type DayProgress, type Difference, intakeScaleTop, intakeSummary } from '@/domain/progress'
import { strings } from '@/strings'

import { formatDay } from '../weight/days'
import { INTAKE_CHART, intakeGeometry } from './intakeChart'

type Props = {
  // The 30 days before today, oldest first.
  days: readonly DayProgress[]
  today: string
  locale: string
  // Whether any check-in exists, including one dated today, after the range.
  checkedIn: boolean
}

const differenceText = (
  difference: Difference,
  line: string,
  loggedDays: number,
  locale: string,
): string => {
  const text = strings.progress
  const amount = formatKcal(Math.abs(difference.kcal), locale)
  const main =
    difference.kcal === 0
      ? text.on(line)
      : difference.kcal < 0
        ? text.under(amount, line)
        : text.over(amount, line)
  return difference.days < loggedDays
    ? main + text.onSomeDays(formatCount(difference.days, locale), formatCount(loggedDays, locale))
    : main
}

// The 30 days before today as bars, with each day's target and maintenance as stepped lines,
// and the averages beside them (decision 0037). The chart is hidden from screen readers; its
// summary and the table under "Show each day" hold the same values.
export const IntakeView = ({ days, today, locale, checkedIn }: Props) => {
  const text = strings.progress
  const titleId = useId()
  const summary = intakeSummary(days, today)
  const first = days[0]?.date ?? today
  const last = days.at(-1)?.date ?? today

  if (summary.averageKcal === null) {
    return (
      <section aria-labelledby={titleId} className="flex flex-col gap-2">
        <h2 id={titleId} className="text-heading font-semibold">
          {text.intake}
        </h2>
        <p className="text-muted">{text.intakeNone}</p>
      </section>
    )
  }

  const topKcal = intakeScaleTop(days)
  const geometry = intakeGeometry(days, topKcal)
  const count = (value: number | null) =>
    value === null ? text.noValue : formatCount(value, locale)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-heading font-semibold">
        {text.intake}
      </h2>
      <div className="rounded-card bg-surface p-3">
        <p className="font-semibold">
          {text.intakeAverage(
            formatKcal(summary.averageKcal, locale),
            formatCount(summary.loggedDays, locale),
            summary.loggedDays === 1,
          )}
        </p>
        {summary.vsTarget === null && summary.vsMaintenance === null ? (
          <p className="text-muted">{checkedIn ? text.noLinesYet : text.noCheckinYet}</p>
        ) : (
          <ul className="text-muted">
            {summary.vsTarget && (
              <li>
                {differenceText(summary.vsTarget, text.targetLine, summary.loggedDays, locale)}
              </li>
            )}
            {summary.vsMaintenance && (
              <li>
                {differenceText(
                  summary.vsMaintenance,
                  text.maintenanceLine,
                  summary.loggedDays,
                  locale,
                )}
              </li>
            )}
          </ul>
        )}
      </div>

      <p className="sr-only">
        {text.intakeChartSummary(
          formatDay(first, locale),
          formatDay(last, locale),
          geometry.targetPath !== '',
        )}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-1 text-caption text-muted">
        <span>{formatKcal(topKcal, locale)}</span>
        <svg
          viewBox={`0 0 ${INTAKE_CHART.width} ${INTAKE_CHART.height}`}
          className="h-auto w-full rounded-card bg-surface"
          role="presentation"
        >
          {geometry.bars.map((bar) => (
            <rect
              key={bar.date}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx="1"
              className="fill-accent"
            />
          ))}
          {geometry.maintenancePath !== '' && (
            <path
              d={geometry.maintenancePath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="5 4"
              className="text-muted"
            />
          )}
          {geometry.targetPath !== '' && (
            <path
              d={geometry.targetPath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-text"
            />
          )}
        </svg>
        <div className="flex justify-between">
          <span>{formatDay(first, locale)}</span>
          <span>{formatDay(last, locale)}</span>
        </div>
        <div className="flex flex-wrap gap-x-4">
          <span className="flex items-center gap-1">
            <span className="inline-block size-2.5 rounded-sm bg-accent" />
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

      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{text.showDays}</summary>
        <table className="w-full text-left text-caption">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1 font-medium">
                {text.date}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {text.eatenColumn}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {text.targetColumn}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {text.maintenanceColumn}
              </th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((day) => (
              <tr key={day.date} className="border-t border-divider">
                <th scope="row" className="py-1 font-normal">
                  {formatDay(day.date, locale)}
                </th>
                <td className="py-1 text-right tabular-nums">
                  {day.logged ? formatCount(day.kcal, locale) : text.notLogged}
                </td>
                <td className="py-1 text-right tabular-nums text-muted">{count(day.targetKcal)}</td>
                <td className="py-1 text-right tabular-nums text-muted">
                  {count(day.maintenanceKcal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
