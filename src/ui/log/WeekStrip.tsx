import type { WeekDay } from '@/data/checkins'
import { EARLIEST_DAY } from '@/domain/dates'
import { formatKcal } from '@/domain/format'
import { ringShare } from '@/domain/week'
import { strings } from '@/strings'

import { longDate, weekdayNames } from '../dates'

type Props = {
  days: readonly WeekDay[]
  // The day shown below the strip, and the device's today.
  date: string
  today: string
  locale: string
  hrefFor: (date: string) => string
}

const RADIUS = 15
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// The ring repeats the link's name, so it's hidden from screen readers.
const Ring = ({ day }: { day: WeekDay }) => {
  const ring = day.targetKcal === null ? null : ringShare(day.kcal, day.targetKcal)
  return (
    // Shrinks with its cell at large text, so seven rings always fit (decision 0061).
    <svg aria-hidden="true" viewBox="0 0 36 36" className="aspect-square w-full max-w-9">
      <circle cx="18" cy="18" r={RADIUS} fill="none" strokeWidth="4" className="stroke-border" />
      {ring !== null && ring.share > 0 && (
        <circle
          cx="18"
          cy="18"
          r={RADIUS}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${ring.share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          transform="rotate(-90 18 18)"
          className={ring.over ? 'stroke-danger' : 'stroke-accent'}
        />
      )}
    </svg>
  )
}

// The week of the day shown, Monday to Sunday, each day's kcal against its own target
// (decision 0036). A day opens with one tap.
export const WeekStrip = ({ days, date, today, locale, hrefFor }: Props) => {
  const text = strings.log
  const names = weekdayNames(locale, 'short')
  // One letter when a short name doesn't fit, at large text.
  const letters = weekdayNames(locale, 'narrow')
  const dayNumber = new Intl.NumberFormat(locale)
  return (
    <nav aria-label={text.week} className="@container">
      <ol className="grid grid-cols-7 gap-1">
        {days.map((day, weekday) => {
          const eaten = formatKcal(day.kcal, locale)
          const detail =
            day.targetKcal === null
              ? text.weekDayNoTarget(eaten)
              : text.weekDay(eaten, formatKcal(day.targetKcal, locale))
          const shown = day.date === date
          const content = (
            <>
              <span className={day.date === today ? 'font-semibold text-accent' : 'text-muted'}>
                {/* The short name, or one letter at large text; screen readers always get the
                    short name. */}
                <span aria-hidden="true" className="@max-[20rem]:hidden">
                  {names[weekday]}
                </span>
                <span aria-hidden="true" className="hidden @max-[20rem]:inline">
                  {letters[weekday]}
                </span>
                <span className="sr-only">{names[weekday]}</span>
              </span>{' '}
              <Ring day={day} />
              <span>{dayNumber.format(Number(day.date.slice(8)))}</span>
              <span className="sr-only">
                {detail}
                {day.date === today && text.weekToday}
              </span>
            </>
          )
          const cell =
            'flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-control text-small'
          // The log keeps no day before EARLIEST_DAY, so the strip can't open one.
          if (day.date < EARLIEST_DAY) {
            return (
              <li key={day.date} className={cell}>
                {content}
              </li>
            )
          }
          return (
            <li key={day.date}>
              <a
                href={hrefFor(day.date)}
                title={longDate(day.date, locale)}
                aria-current={shown ? 'date' : undefined}
                className={`${cell} ${shown ? 'bg-surface font-semibold' : ''}`}
              >
                {content}
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
