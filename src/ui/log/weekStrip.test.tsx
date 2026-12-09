import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { WeekDay } from '@/data/checkins'
import { strings } from '@/strings'

import { WeekStrip } from './WeekStrip'

// Synthetic: a Monday-to-Sunday week with a 2,000 kcal target, and one day under, on, or over.
const week = (kcal: number) =>
  [
    '2030-03-04',
    '2030-03-05',
    '2030-03-06',
    '2030-03-07',
    '2030-03-08',
    '2030-03-09',
    '2030-03-10',
  ].map((date, i) => ({ date, kcal: i === 0 ? kcal : 0, targetKcal: 2000, logged: i === 0 }))

const renderMonday = (kcal: number) => {
  const { container } = render(
    <WeekStrip
      days={week(kcal)}
      rings
      date="2030-03-04"
      today="2030-03-06"
      locale="en-GB"
      hrefFor={(date) => `#${date}`}
    />,
  )
  const ring = container.querySelector('li svg')
  if (!(ring instanceof SVGElement)) throw new Error('no ring')
  return ring
}

const arcs = (ring: SVGElement, name: string) => ring.querySelectorAll(`[data-arc="${name}"]`)

// Phase 30: the ring is never red; past the target it runs to the amount eaten, with a gap at
// the target and the arc past it in the text color (decision 0066).
describe('WeekStrip ring', () => {
  it('fills the share eaten under the target', () => {
    const ring = renderMonday(1000)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'eaten')[0]).toHaveClass('stroke-kcal')
    expect(arcs(ring, 'past')).toHaveLength(0)
  })

  // Round caps add half the stroke at each end, so a ring just under its target would close
  // and look the same as one on target; it keeps a gap at the top instead.
  it('keeps a gap at the top just under the target', () => {
    const ring = renderMonday(1990)
    const arc = arcs(ring, 'eaten')[0]
    const [length = 0] = (arc?.getAttribute('stroke-dasharray') ?? '').split(' ').map(Number)
    // Circumference 2π × 15 ≈ 94.25; the caps add 4 and the gap is 2.
    expect(length).toBeLessThanOrEqual(2 * Math.PI * 15 - 6)
  })

  it('is full and unmarked up to 5% past the target', () => {
    const ring = renderMonday(2100)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'past')).toHaveLength(0)
  })

  it('marks the target with a gap, and draws the arc past it in the text color', () => {
    const ring = renderMonday(2500)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'eaten')[0]).toHaveClass('stroke-kcal')
    expect(arcs(ring, 'past')).toHaveLength(1)
    expect(arcs(ring, 'past')[0]).toHaveClass('stroke-text')
  })

  it.each([1000, 2100, 2500, 6000])('is never red at %i kcal', (kcal) => {
    const ring = renderMonday(kcal)
    expect(ring.querySelector('.stroke-danger')).toBeNull()
  })
})

// Phase 32: a ring only where the day has a target, and a dot under each logged day.
describe('WeekStrip days', () => {
  const text = strings.log
  // Monday logged with a target, Tuesday logged with 0 kcal and no target, Wednesday (today)
  // neither.
  const days: WeekDay[] = [
    { date: '2030-03-04', kcal: 1200, targetKcal: 2000, logged: true },
    { date: '2030-03-05', kcal: 0, targetKcal: null, logged: true },
    { date: '2030-03-06', kcal: 0, targetKcal: null, logged: false },
    { date: '2030-03-07', kcal: 0, targetKcal: 2000, logged: false },
    { date: '2030-03-08', kcal: 0, targetKcal: 2000, logged: false },
    { date: '2030-03-09', kcal: 0, targetKcal: 2000, logged: false },
    { date: '2030-03-10', kcal: 0, targetKcal: 2000, logged: false },
  ]
  const renderWeek = () =>
    render(
      <WeekStrip
        days={days}
        rings
        date="2030-03-04"
        today="2030-03-06"
        locale="en-GB"
        hrefFor={(date) => `#${date}`}
      />,
    )
  const cells = (container: HTMLElement) => [...container.querySelectorAll('li')]

  it('draws a ring only on a day with a target, keeping the room of one elsewhere', () => {
    const { container } = renderWeek()
    const [monday, tuesday] = cells(container)
    expect(monday?.querySelector('svg')).not.toBeNull()
    expect(tuesday?.querySelector('svg')).toBeNull()
    expect(tuesday?.querySelector('[data-ring="none"]')).toHaveClass('aspect-square', 'max-w-9')
  })

  // Before the first check-in no day has a ring, so the strip has no row of empty rooms.
  it('leaves out the ring room before any check-in', () => {
    const { container } = render(
      <WeekStrip
        days={days.map((day) => ({ ...day, targetKcal: null }))}
        rings={false}
        date="2030-03-04"
        today="2030-03-06"
        locale="en-GB"
        hrefFor={(date) => `#${date}`}
      />,
    )
    expect(container.querySelector('svg')).toBeNull()
    expect(container.querySelector('[data-ring]')).toBeNull()
  })

  it('puts a dot under each logged day, of any kcal, and nowhere else', () => {
    const { container } = renderWeek()
    const dots = cells(container).map(
      (cell) => cell.querySelector('[data-dot]')?.getAttribute('data-dot') ?? null,
    )
    expect(dots).toEqual(['logged', 'logged', 'none', 'none', 'none', 'none', 'none'])
    // The dot is drawn in the kcal ink, not the accent (decision 0065).
    expect(container.querySelector('[data-dot="logged"]')).toHaveClass('bg-kcal')
  })

  it('says a day is logged in its name, since the dot is hidden from screen readers', () => {
    renderWeek()
    expect(screen.getByRole('link', { name: /^Tue 5/ })).toHaveAccessibleName(
      `Tue 5${text.weekDayNoTarget('0 kcal')}${text.weekLogged}`,
    )
    expect(screen.getByRole('link', { name: /^Wed 6/ })).toHaveAccessibleName(
      `Wed 6${text.weekDayNoTarget('0 kcal')}${text.weekToday}`,
    )
  })
})
