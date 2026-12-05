import { formatCount, formatKcal, formatProtein } from '@/domain/format'
import { averageIntake, type DayProgress } from '@/domain/progress'
import { ringShare } from '@/domain/week'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'
import { Card, CardHeader } from '../kit/Card'
import { ProgressBar } from '../kit/ProgressBar'

type Props = {
  // Monday to Sunday.
  days: readonly DayProgress[]
  today: string
  locale: string
}

// The bar repeats the cell's text, so it's hidden from screen readers. Only kcal past its
// target is marked; more protein than the target isn't a problem.
// markOver is set for kcal only, so the bar's color also says which nutrient it is.
const Bar = ({ eaten, target, markOver }: { eaten: number; target: number; markOver: boolean }) => {
  const { share, over } = ringShare(eaten, target)
  const tone = markOver ? (over ? 'danger' : 'kcal') : 'protein'
  return (
    <div className="mt-1">
      <ProgressBar share={share} tone={tone} />
    </div>
  )
}

// A day still ahead: its target in muted text over an empty bar. Fading the row instead would
// take its text under 4.5 to 1 contrast (decision 0056).
const Ahead = ({
  target,
  format,
  tone,
}: {
  target: number | null
  format: (value: number) => string
  tone: 'kcal' | 'protein'
}) =>
  target === null ? null : (
    <>
      <span className="block text-caption text-muted">
        {strings.progress.target(format(target))}
      </span>
      <div className="mt-1">
        <ProgressBar share={0} tone={tone} />
      </div>
    </>
  )

const Amount = ({
  eaten,
  target,
  format,
  markOver,
}: {
  eaten: number
  target: number | null
  format: (value: number) => string
  markOver: boolean
}) => (
  <>
    <span className="block">{format(eaten)}</span>
    {target !== null && (
      <>
        <span className="block text-caption text-muted">
          {strings.progress.ofTarget(format(target))}
        </span>
        {target > 0 && <Bar eaten={eaten} target={target} markOver={markOver} />}
      </>
    )}
  </>
)

// Each day's kcal and protein against that day's targets, Monday to Sunday, and the average
// of the logged days so far (decision 0037). The table is the chart's text, so screen readers
// hear each value with its day and column (decision 0056).
export const WeekProgress = ({ days, today, locale }: Props) => {
  const text = strings.progress
  const names = weekdayNames(locale, 'short')
  const dayNumber = new Intl.NumberFormat(locale)
  const kcal = (value: number) => formatKcal(value, locale)
  const protein = (value: number) => formatProtein(value, locale)
  const average = averageIntake(days, today)

  return (
    <Card as="section" label={text.week} className="flex flex-col gap-2">
      <CardHeader
        title={text.week}
        level={2}
        detail={
          average === null
            ? days.some((day) => day.logged)
              ? text.nothingSoFar
              : text.nothingThisWeek
            : text.averageOver(formatCount(average.days, locale), average.days === 1)
        }
      />
      <table className="w-full table-fixed text-left">
        <thead className="text-caption text-muted">
          <tr>
            <th scope="col" className="w-20 py-1 pl-1 font-medium">
              {text.day}
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              {text.kcal}
            </th>
            <th scope="col" className="py-1 font-medium">
              {text.protein}
            </th>
          </tr>
        </thead>
        <tbody>
          {days.map((day, weekday) => {
            const isToday = day.date === today
            const ahead = day.date > today
            // Today's cells sit on the page color, a band across the card; each end is rounded.
            const band = isToday ? 'bg-bg first:rounded-l-control last:rounded-r-control' : ''
            return (
              <tr
                key={day.date}
                aria-current={isToday ? 'date' : undefined}
                className={`border-t border-divider align-top ${ahead ? 'text-muted' : ''}`}
              >
                <th scope="row" className={`py-2 pl-1 font-normal ${band}`}>
                  <span className={isToday ? 'font-semibold text-accent' : ''}>
                    {names[weekday]}
                  </span>{' '}
                  {dayNumber.format(Number(day.date.slice(8)))}
                </th>
                {day.logged ? (
                  <>
                    <td className={`py-2 pr-3 tabular-nums ${band}`}>
                      <Amount eaten={day.kcal} target={day.targetKcal} format={kcal} markOver />
                    </td>
                    <td className={`py-2 pr-1 tabular-nums ${band}`}>
                      <Amount
                        eaten={day.proteinG}
                        target={day.targetProteinG}
                        format={protein}
                        markOver={false}
                      />
                    </td>
                  </>
                ) : ahead ? (
                  <>
                    <td className="py-2 pr-3 tabular-nums">
                      <Ahead target={day.targetKcal} format={kcal} tone="kcal" />
                    </td>
                    <td className="py-2 pr-1 tabular-nums">
                      <Ahead target={day.targetProteinG} format={protein} tone="protein" />
                    </td>
                  </>
                ) : (
                  <td colSpan={2} className={`py-2 pr-1 text-muted ${band}`}>
                    {text.notLogged}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
        {average !== null && (
          <tfoot>
            <tr className="border-t-2 border-divider align-top">
              <th scope="row" className="py-2 pl-1 font-semibold">
                {text.average}
              </th>
              <td className="py-2 pr-3 font-semibold tabular-nums">
                <Amount eaten={average.kcal} target={average.targetKcal} format={kcal} markOver />
              </td>
              <td className="py-2 pr-1 font-semibold tabular-nums">
                <Amount
                  eaten={average.proteinG}
                  target={average.targetProteinG}
                  format={protein}
                  markOver={false}
                />
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </Card>
  )
}
