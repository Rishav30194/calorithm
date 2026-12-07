// biome-ignore-all lint/a11y/noRedundantRoles: at large text the table's rows are drawn as blocks, and Safari before late 2023 dropped a table's meaning under a display change (Adrian Roselli's tests); the roles put it back (decision 0062)
import { formatCount, formatKcal, formatProtein } from '@/domain/format'
import { averageIntake, type DayProgress } from '@/domain/progress'
import { meter } from '@/domain/week'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'
import { Card, CardHeader } from '../kit/Card'
import { meterBar, ProgressBar } from '../kit/ProgressBar'

type Props = {
  // Monday to Sunday.
  days: readonly DayProgress[]
  today: string
  locale: string
}

// The bar repeats the cell's text, so it's hidden from screen readers. Only kcal past its
// target is marked, never in red: the bar runs to the amount eaten with the target marked
// (decision 0066). More protein than the target isn't a problem, so its bar stays full.
// markOver is set for kcal only, so the bar's color also says which nutrient it is.
const Bar = ({ eaten, target, markOver }: { eaten: number; target: number; markOver: boolean }) => (
  <div className="mt-1">
    {markOver ? (
      <ProgressBar tone="kcal" {...meterBar(meter(eaten, target))} />
    ) : (
      <ProgressBar tone="protein" share={eaten / target} />
    )}
  </div>
)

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

// A column's name over its value, shown only when the header row is hidden; screen readers
// get the column header.
const CellLabel = ({ children }: { children: string }) => (
  <span
    aria-hidden="true"
    className="hidden text-caption font-normal text-muted @max-[14rem]:block"
  >
    {children}
  </span>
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
      {/* Below 14rem, at large text, each day becomes a block: its name on a line, then kcal
          and protein side by side (one under the other below 9rem), each with its column's
          name (decision 0062). The explicit
          roles keep it a table for screen readers once its rows are no longer drawn as one. */}
      <div className="@container">
        <table role="table" className="w-full table-fixed text-left @max-[14rem]:block">
          <thead role="rowgroup" className="text-caption text-muted @max-[14rem]:sr-only">
            <tr role="row">
              <th role="columnheader" scope="col" className="w-20 py-1 pl-1 font-medium">
                {text.day}
              </th>
              <th role="columnheader" scope="col" className="py-1 pr-3 font-medium">
                {text.kcal}
              </th>
              <th role="columnheader" scope="col" className="py-1 font-medium">
                {text.protein}
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="@max-[14rem]:block">
            {days.map((day, weekday) => {
              const isToday = day.date === today
              const ahead = day.date > today
              // Today's cells sit on the page color, a band across the card; each end is
              // rounded. Stacked, the band is the whole block.
              const band = isToday
                ? 'bg-bg first:rounded-l-control last:rounded-r-control @max-[14rem]:bg-transparent'
                : ''
              return (
                <tr
                  key={day.date}
                  role="row"
                  aria-current={isToday ? 'date' : undefined}
                  className={`border-t border-divider align-top @max-[14rem]:grid @max-[14rem]:grid-cols-2 @max-[9rem]:grid-cols-1 @max-[14rem]:gap-x-3 @max-[14rem]:px-1 @max-[14rem]:pb-2 ${
                    isToday ? '@max-[14rem]:rounded-control @max-[14rem]:bg-bg' : ''
                  } ${ahead ? 'text-muted' : ''}`}
                >
                  <th
                    role="rowheader"
                    scope="row"
                    className={`py-2 pl-1 font-normal @max-[14rem]:col-span-2 @max-[9rem]:col-span-1 @max-[14rem]:pb-1 @max-[14rem]:pl-0 ${band}`}
                  >
                    <span className={isToday ? 'font-semibold text-accent' : ''}>
                      {names[weekday]}
                    </span>{' '}
                    {dayNumber.format(Number(day.date.slice(8)))}
                  </th>
                  {day.logged ? (
                    <>
                      <td
                        role="cell"
                        className={`py-2 pr-3 tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0 ${band}`}
                      >
                        <CellLabel>{text.kcal}</CellLabel>
                        <Amount eaten={day.kcal} target={day.targetKcal} format={kcal} markOver />
                      </td>
                      <td
                        role="cell"
                        className={`py-2 pr-1 tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0 ${band}`}
                      >
                        <CellLabel>{text.protein}</CellLabel>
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
                      <td
                        role="cell"
                        className="py-2 pr-3 tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0"
                      >
                        <CellLabel>{text.kcal}</CellLabel>
                        <Ahead target={day.targetKcal} format={kcal} tone="kcal" />
                      </td>
                      <td
                        role="cell"
                        className="py-2 pr-1 tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0"
                      >
                        <CellLabel>{text.protein}</CellLabel>
                        <Ahead target={day.targetProteinG} format={protein} tone="protein" />
                      </td>
                    </>
                  ) : (
                    <td
                      role="cell"
                      colSpan={2}
                      className={`py-2 pr-1 text-muted @max-[14rem]:col-span-2 @max-[9rem]:col-span-1 @max-[14rem]:py-0 @max-[14rem]:pr-0 ${band}`}
                    >
                      {text.notLogged}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
          {average !== null && (
            <tfoot role="rowgroup" className="@max-[14rem]:block">
              <tr
                role="row"
                className="border-t-2 border-divider align-top @max-[14rem]:grid @max-[14rem]:grid-cols-2 @max-[9rem]:grid-cols-1 @max-[14rem]:gap-x-3 @max-[14rem]:px-1 @max-[14rem]:pb-2"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className="py-2 pl-1 font-semibold @max-[14rem]:col-span-2 @max-[9rem]:col-span-1 @max-[14rem]:pb-1 @max-[14rem]:pl-0"
                >
                  {text.average}
                </th>
                <td
                  role="cell"
                  className="py-2 pr-3 font-semibold tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0"
                >
                  <CellLabel>{text.kcal}</CellLabel>
                  <Amount eaten={average.kcal} target={average.targetKcal} format={kcal} markOver />
                </td>
                <td
                  role="cell"
                  className="py-2 pr-1 font-semibold tabular-nums @max-[14rem]:py-0 @max-[14rem]:pr-0"
                >
                  <CellLabel>{text.protein}</CellLabel>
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
      </div>
    </Card>
  )
}
