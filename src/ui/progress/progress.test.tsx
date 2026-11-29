import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { DayProgress } from '@/domain/progress'
import { weekDays } from '@/domain/week'
import { strings } from '@/strings'

import { WeekProgress } from './WeekProgress'

const text = strings.progress
// A Wednesday, in the week from Monday 2026-11-23.
const today = '2026-11-25'

const week = (overrides: Partial<Record<string, Partial<DayProgress>>> = {}): DayProgress[] =>
  weekDays(today).map((date) => ({
    date,
    logged: false,
    kcal: 0,
    proteinG: 0,
    targetKcal: null,
    targetProteinG: null,
    ...overrides[date],
  }))

const rows = () => within(screen.getByRole('table')).getAllByRole('row')

describe('WeekProgress', () => {
  it('says nothing is logged yet, with every past day not logged', () => {
    render(<WeekProgress days={week()} today={today} locale="en-GB" />)
    expect(screen.getByText(text.nothingThisWeek)).toBeInTheDocument()
    // The header, then Monday to Sunday, and no average row.
    expect(rows()).toHaveLength(8)
    expect(screen.getAllByText(text.notLogged)).toHaveLength(3)
    expect(screen.queryByRole('rowheader', { name: text.average })).not.toBeInTheDocument()
  })

  it('shows each logged day against its targets, and the average of the logged days', () => {
    const target = { targetKcal: 2000, targetProteinG: 140 }
    const days = week({
      '2026-11-23': { logged: true, kcal: 1800, proteinG: 120, ...target },
      '2026-11-25': { logged: true, kcal: 2201, proteinG: 95.5, ...target },
      '2026-11-26': target,
    })
    render(<WeekProgress days={days} today={today} locale="en-GB" />)

    expect(screen.getByText(text.averageOver('2', false))).toBeInTheDocument()
    const [, monday, tuesday, wednesday, thursday] = rows()
    expect(monday).toHaveTextContent('Mon 231,800 kcalof 2,000 kcal120 gof 140 g')
    expect(tuesday).toHaveTextContent(`Tue 24${text.notLogged}`)
    expect(wednesday).toHaveAttribute('aria-current', 'date')
    expect(wednesday).toHaveTextContent('Wed 252,201 kcalof 2,000 kcal95.5 gof 140 g')
    // A day still ahead shows only its targets.
    expect(thursday).toHaveTextContent('Thu 26Target 2,000 kcalTarget 140 g')
    // Hand-computed: (1800 + 2201) / 2 = 2000.5, so 2,001; (120 + 95.5) / 2 = 107.75, so 107.8.
    expect(rows().at(-1)).toHaveTextContent('Average2,001 kcalof 2,000 kcal107.8 gof 140 g')
  })

  it('says nothing is logged up to today when only a day ahead is', () => {
    const days = week({ '2026-11-26': { logged: true, kcal: 600, proteinG: 30 } })
    render(<WeekProgress days={days} today={today} locale="en-GB" />)
    expect(screen.getByText(text.nothingSoFar)).toBeInTheDocument()
    expect(rows()[4]).toHaveTextContent('Thu 26600 kcal30 g')
  })

  it('shows intake alone before the first check-in', () => {
    const days = week({ '2026-11-24': { logged: true, kcal: 1500, proteinG: 80 } })
    render(<WeekProgress days={days} today={today} locale="en-GB" />)
    expect(rows()[2]).toHaveTextContent('Tue 241,500 kcal80 g')
    expect(screen.queryByText(/^of /)).not.toBeInTheDocument()
    expect(screen.getByText(text.averageOver('1', true))).toBeInTheDocument()
  })
})
