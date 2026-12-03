import { useId } from 'react'

import { formatCount, formatKcal, formatProtein } from '@/domain/format'
import { averageIntake, type DayProgress } from '@/domain/progress'
import { ringShare } from '@/domain/week'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'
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
      <ProgressBar share={share} tone={tone} thin />
    </div>
  )
}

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
// of the logged days so far (decision 0037). The table is the chart's text.
export const WeekProgress = ({ days, today, locale }: Props) => {
  const text = strings.progress
  const titleId = useId()
  const names = weekdayNames(locale, 'short')
  const dayNumber = new Intl.NumberFormat(locale)
  const kcal = (value: number) => formatKcal(value, locale)
  const protein = (value: number) => formatProtein(value, locale)
  const average = averageIntake(days, today)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-heading font-semibold">
        {text.week}
      </h2>
      <p className="text-muted">
        {average === null
          ? days.some((day) => day.logged)
            ? text.nothingSoFar
            : text.nothingThisWeek
          : text.averageOver(formatCount(average.days, locale), average.days === 1)}
      </p>
      <table className="w-full table-fixed text-left">
        <thead className="text-caption text-muted">
          <tr>
            <th scope="col" className="w-20 py-1 font-medium">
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
            return (
              <tr
                key={day.date}
                aria-current={isToday ? 'date' : undefined}
                className="border-t border-divider align-top"
              >
                <th scope="row" className="py-2 font-normal">
                  <span className={isToday ? 'font-semibold text-accent' : ''}>
                    {names[weekday]}
                  </span>{' '}
                  {dayNumber.format(Number(day.date.slice(8)))}
                </th>
                {day.logged ? (
                  <>
                    <td className="py-2 pr-3 tabular-nums">
                      <Amount eaten={day.kcal} target={day.targetKcal} format={kcal} markOver />
                    </td>
                    <td className="py-2 tabular-nums">
                      <Amount
                        eaten={day.proteinG}
                        target={day.targetProteinG}
                        format={protein}
                        markOver={false}
                      />
                    </td>
                  </>
                ) : day.date > today ? (
                  <>
                    <td className="py-2 pr-3 text-caption text-muted tabular-nums">
                      {day.targetKcal !== null && text.target(kcal(day.targetKcal))}
                    </td>
                    <td className="py-2 text-caption text-muted tabular-nums">
                      {day.targetProteinG !== null && text.target(protein(day.targetProteinG))}
                    </td>
                  </>
                ) : (
                  <td colSpan={2} className="py-2 text-muted">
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
              <th scope="row" className="py-2 font-semibold">
                {text.average}
              </th>
              <td className="py-2 pr-3 font-semibold tabular-nums">
                <Amount eaten={average.kcal} target={average.targetKcal} format={kcal} markOver />
              </td>
              <td className="py-2 font-semibold tabular-nums">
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
    </section>
  )
}
