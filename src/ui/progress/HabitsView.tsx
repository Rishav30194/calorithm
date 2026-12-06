import { useId } from 'react'

import { formatCount } from '@/domain/format'
import { calendarWeeks, type DayProgress, type HabitCount, habitCounts } from '@/domain/progress'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'
import { Card, CardHeader } from '../kit/Card'
import { formatDay } from '../weight/days'

type Props = {
  // The 30 days up to and including today, oldest first.
  days: readonly DayProgress[]
  today: string
  locale: string
}

type GridProps = {
  title: string
  days: readonly DayProgress[]
  count: HabitCount
  done: (day: DayProgress) => boolean
  // The cell's name for screen readers, from the day's short date.
  label: (day: string, done: boolean) => string
  today: string
  locale: string
}

// One habit as a calendar, Monday to Sunday. A done day is a filled square and the rest are
// outlined, so the grid doesn't rest on color alone; each cell's text names the day and
// whether it was done. Today has a ring in the text color, which shows on a filled and an
// empty square alike (decision 0056).
const HabitGrid = ({ title, days, count, done, label, today, locale }: GridProps) => {
  const text = strings.progress
  const byDate = new Map(days.map((day) => [day.date, day]))
  const first = days[0]?.date ?? today
  const last = days.at(-1)?.date ?? today
  const long = weekdayNames(locale, 'long')
  const short = weekdayNames(locale, 'short')
  const letters = weekdayNames(locale, 'narrow')
  const dayNumber = new Intl.NumberFormat(locale)

  return (
    <Card as="section" label={title} className="flex flex-col gap-2">
      <CardHeader
        title={title}
        level={3}
        detail={text.habitSummary(
          formatCount(count.week, locale),
          formatCount(count.range, locale),
          formatCount(days.length, locale),
        )}
      />
      {/* At large text the squares shrink with their columns; below 13rem the day names drop
          to one letter, and below 10.5rem the squares drop their numbers (decision 0062). */}
      <div className="@container">
        <table className="w-full table-fixed text-center text-caption">
          <thead className="text-muted">
            <tr>
              {short.map((name, i) => (
                <th key={name} scope="col" abbr={long[i]} className="py-1 font-medium">
                  {/* Screen readers always get the short name. */}
                  <span aria-hidden="true" className="@max-[13rem]:hidden">
                    {name}
                  </span>
                  <span aria-hidden="true" className="hidden @max-[13rem]:inline">
                    {letters[i]}
                  </span>
                  <span className="sr-only">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {calendarWeeks(first, last).map((week) => (
              <tr key={week.find((date) => date !== null) ?? ''}>
                {short.map((name, column) => {
                  const date = week[column] ?? null
                  const day = date === null ? undefined : byDate.get(date)
                  if (date === null || day === undefined) return <td key={name} />
                  const isDone = done(day)
                  const isToday = date === today
                  return (
                    <td key={name} className="p-0.5">
                      <span
                        data-today={isToday ? '' : undefined}
                        className={`mx-auto flex aspect-square w-full max-w-9 items-center justify-center rounded-control border-2 tabular-nums ${
                          isDone
                            ? 'border-accent bg-accent text-accent-text'
                            : 'border-border text-muted'
                        } ${isToday ? 'font-semibold outline-2 outline-offset-2 outline-text' : ''}`}
                      >
                        <span aria-hidden="true" className="@max-[10.5rem]:hidden">
                          {dayNumber.format(Number(date.slice(8)))}
                        </span>
                        <span className="sr-only">
                          {label(formatDay(date, locale), isDone)}
                          {date === today && text.today}
                        </span>
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// The 30 days up to today as two calendars: days with a weigh-in, and days marked complete.
export const HabitsView = ({ days, today, locale }: Props) => {
  const text = strings.progress
  const titleId = useId()
  const counts = habitCounts(days, today)
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-heading font-semibold">
        {text.habits}
      </h2>
      <HabitGrid
        title={text.weighInsHabit}
        days={days}
        count={counts.weighedIn}
        done={(day) => day.weighedIn}
        label={(day, done) => (done ? text.weighedIn(day) : text.notWeighedIn(day))}
        today={today}
        locale={locale}
      />
      <HabitGrid
        title={text.completeHabit}
        days={days}
        count={counts.complete}
        done={(day) => day.complete}
        label={(day, done) => (done ? text.markedComplete(day) : text.notMarkedComplete(day))}
        today={today}
        locale={locale}
      />
    </section>
  )
}
