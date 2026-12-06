// biome-ignore-all lint/a11y/noRedundantRoles: at large text the day table's rows are drawn as blocks, and Safari before late 2023 dropped a table's meaning under a display change (Adrian Roselli's tests); the roles put it back (decision 0062)
import { useId } from 'react'

import { formatCount, formatKcal } from '@/domain/format'
import { type DayProgress, type Difference, intakeSummary } from '@/domain/progress'
import { strings } from '@/strings'

import { Card } from '../kit/Card'
import { Disclosure } from '../kit/Disclosure'
import { EmptyState } from '../kit/EmptyState'
import { formatDay } from '../weight/days'
import { IntakeBars } from './IntakeBars'

type Props = {
  // The 30 days before today, oldest first.
  days: readonly DayProgress[]
  today: string
  locale: string
  // Whether any check-in exists, including one dated today, after the range.
  checkedIn: boolean
}

// A value cell: right-aligned in the table, and its own line under the date when stacked.
const cell =
  'py-1 text-right tabular-nums @max-[14rem]:flex @max-[14rem]:flex-wrap @max-[14rem]:justify-between @max-[14rem]:gap-2 @max-[14rem]:py-0'

// A column's name beside its value, shown only when the header row is hidden; screen readers
// get the column header.
const CellLabel = ({ children }: { children: string }) => (
  <span aria-hidden="true" className="hidden text-muted @max-[14rem]:inline">
    {children}
  </span>
)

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

// The 30 days before today as a chart, with the averages over it (decision 0037). Screen
// readers get the chart's summary, its slider's day-by-day values (decision 0057), and the
// table under "Show each day".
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
        <EmptyState message={text.intakeNone} />
      </section>
    )
  }

  const count = (value: number | null) =>
    value === null ? text.noValue : formatCount(value, locale)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-heading font-semibold">
        {text.intake}
      </h2>
      <Card>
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
      </Card>

      <Card className="flex flex-col gap-2">
        <p className="sr-only">
          {text.intakeChartSummary(
            formatDay(first, locale),
            formatDay(last, locale),
            days.some((day) => day.targetKcal !== null || day.maintenanceKcal !== null),
          )}
        </p>
        <IntakeBars days={days} locale={locale} />
        <Disclosure summary={text.showDays}>
          {/* Below 14rem, at large text, each day becomes a block: the date, then one line per
              column with its name (decision 0062). The explicit roles keep it a table for
              screen readers once its rows are no longer drawn as one. */}
          <div className="@container">
            <table role="table" className="w-full text-left text-caption @max-[14rem]:block">
              <thead role="rowgroup" className="text-muted @max-[14rem]:sr-only">
                <tr role="row">
                  <th role="columnheader" scope="col" className="py-1 font-medium">
                    {text.date}
                  </th>
                  <th role="columnheader" scope="col" className="py-1 text-right font-medium">
                    {text.eatenColumn}
                  </th>
                  <th role="columnheader" scope="col" className="py-1 text-right font-medium">
                    {text.targetColumn}
                  </th>
                  <th role="columnheader" scope="col" className="py-1 text-right font-medium">
                    {text.maintenanceColumn}
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="@max-[14rem]:block">
                {[...days].reverse().map((day) => (
                  <tr
                    key={day.date}
                    role="row"
                    className="border-t border-divider @max-[14rem]:block @max-[14rem]:py-1"
                  >
                    <th
                      role="rowheader"
                      scope="row"
                      className="py-1 font-normal @max-[14rem]:block @max-[14rem]:font-medium"
                    >
                      {formatDay(day.date, locale)}
                    </th>
                    <td role="cell" className={cell}>
                      <CellLabel>{text.eatenColumn}</CellLabel>
                      {day.logged ? formatCount(day.kcal, locale) : text.notLogged}
                    </td>
                    <td role="cell" className={`${cell} text-muted`}>
                      <CellLabel>{text.targetColumn}</CellLabel>
                      {count(day.targetKcal)}
                    </td>
                    <td role="cell" className={`${cell} text-muted`}>
                      <CellLabel>{text.maintenanceColumn}</CellLabel>
                      {count(day.maintenanceKcal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </Card>
    </section>
  )
}
