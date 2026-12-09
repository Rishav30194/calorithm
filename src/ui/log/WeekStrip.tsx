import type { WeekDay } from '@/data/checkins'
import { EARLIEST_DAY } from '@/domain/dates'
import { formatKcal } from '@/domain/format'
import { type Meter, meter } from '@/domain/week'
import { strings } from '@/strings'

import { longDate, weekdayNames } from '../dates'

type Props = {
  days: readonly WeekDay[]
  // Room for rings, kept in every week once there's any check-in (phase 32).
  rings: boolean
  // The day shown below the strip, and the device's today.
  date: string
  today: string
  locale: string
  hrefFor: (date: string) => string
}

const RADIUS = 15
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// The gap at the target past it, in the ring's units (about 2 pixels at full size).
const GAP = 2
// Round caps add half the stroke at each end, so an arc under the target stops short of
// closing: a ring just under it never looks like one on target.
const UNDER_MAX = CIRCUMFERENCE - 4 - GAP

// One arc of the ring from `from` along `length`, both in the ring's units, starting at the
// top and running clockwise.
const Arc = ({
  from,
  length,
  className,
  name,
  round,
}: {
  from: number
  length: number
  className: string
  name: 'eaten' | 'past'
  round: boolean
}) => (
  <circle
    data-arc={name}
    cx="18"
    cy="18"
    r={RADIUS}
    fill="none"
    strokeWidth="4"
    strokeLinecap={round ? 'round' : 'butt'}
    strokeDasharray={`${Math.max(0, length)} ${CIRCUMFERENCE}`}
    strokeDashoffset={-from}
    transform="rotate(-90 18 18)"
    className={className}
  />
)

// Shrinks with its cell at large text, so seven rings always fit (decision 0061).
const RING_SIZE = 'aspect-square w-full max-w-9'

// The ring repeats the link's name, so it's hidden from screen readers. It's never red: past
// the target it runs to the amount eaten, with a gap at the target and the arc past it in the
// text color, so the shape says it without the color (decision 0066). A day without a target
// has nothing to measure, so it keeps the ring's room empty and its number stays in line with
// the others; before the first check-in the strip has no room for rings (phase 32).
const Ring = ({ day, roomForRings }: { day: WeekDay; roomForRings: boolean }) => {
  if (day.targetKcal === null) {
    if (!roomForRings) return null
    return <span aria-hidden="true" data-ring="none" className={RING_SIZE} />
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" className={RING_SIZE}>
      <circle cx="18" cy="18" r={RADIUS} fill="none" strokeWidth="4" className="stroke-track" />
      <Fill meter={meter(day.kcal, day.targetKcal)} />
    </svg>
  )
}

// Under each logged day, in the kcal ink (decision 0065); a day not logged keeps its room, so
// the cells stay one height. It takes the place of the gap above it, so the strip grows by
// 4 pixels and today's summary and a first meal still fit at 360 by 780 (phase 25). The
// link's name says it, so it's hidden from screen readers.
const Dot = ({ logged }: { logged: boolean }) => (
  <span
    aria-hidden="true"
    data-dot={logged ? 'logged' : 'none'}
    className={`-mt-0.5 size-1 shrink-0 rounded-full ${logged ? 'bg-kcal' : ''}`}
  />
)

const Fill = ({ meter: shown }: { meter: Meter }) => {
  switch (shown.kind) {
    case 'under':
      return shown.share > 0 ? (
        <Arc
          name="eaten"
          from={0}
          length={Math.min(shown.share * CIRCUMFERENCE, UNDER_MAX)}
          className="stroke-kcal"
          round
        />
      ) : null
    case 'on':
      return <Arc name="eaten" from={0} length={CIRCUMFERENCE} className="stroke-kcal" round />
    case 'over': {
      const target = shown.targetShare * CIRCUMFERENCE
      return (
        <>
          <Arc name="eaten" from={0} length={target - GAP} className="stroke-kcal" round={false} />
          <Arc
            name="past"
            from={target}
            length={CIRCUMFERENCE - target - GAP}
            className="stroke-text"
            round={false}
          />
        </>
      )
    }
  }
}

// The week of the day shown, Monday to Sunday, each day's kcal against its own target
// (decision 0036), and a dot under each logged day. A day opens with one tap.
export const WeekStrip = ({ days, rings, date, today, locale, hrefFor }: Props) => {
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
                <span aria-hidden="true" className="@max-[16rem]:hidden">
                  {names[weekday]}
                </span>
                <span aria-hidden="true" className="hidden @max-[16rem]:inline">
                  {letters[weekday]}
                </span>
                <span className="sr-only">{names[weekday]}</span>
              </span>{' '}
              <Ring day={day} roomForRings={rings} />
              <span data-day-number="">{dayNumber.format(Number(day.date.slice(8)))}</span>
              <Dot logged={day.logged} />
              <span className="sr-only">
                {detail}
                {day.logged && text.weekLogged}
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
