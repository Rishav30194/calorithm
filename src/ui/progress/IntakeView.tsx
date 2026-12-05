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
                  <td className="py-1 text-right tabular-nums text-muted">
                    {count(day.targetKcal)}
                  </td>
                  <td className="py-1 text-right tabular-nums text-muted">
                    {count(day.maintenanceKcal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Disclosure>
      </Card>
    </section>
  )
}
