import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { addDays } from '@/domain/dates'
import type { DayProgress } from '@/domain/progress'
import { weekDays } from '@/domain/week'
import { strings } from '@/strings'

import { HabitsView } from './HabitsView'
import { IntakeView } from './IntakeView'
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
    maintenanceKcal: null,
    complete: false,
    weighedIn: false,
    ...overrides[date],
  }))

// A row's text includes each value's column name, shown only when the table stacks at large
// text (decision 0062).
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
    expect(monday).toHaveTextContent('Mon 23Calories1,800 kcalof 2,000 kcalProtein120 gof 140 g')
    expect(tuesday).toHaveTextContent(`Tue 24${text.notLogged}`)
    expect(wednesday).toHaveAttribute('aria-current', 'date')
    expect(wednesday).toHaveTextContent(
      'Wed 25Calories2,201 kcalof 2,000 kcalProtein95.5 gof 140 g',
    )
    // A day still ahead shows only its targets, over empty bars.
    expect(thursday).toHaveTextContent('Thu 26CaloriesTarget 2,000 kcalProteinTarget 140 g')
    const empty = thursday?.querySelectorAll<HTMLElement>('[data-fill]') ?? []
    expect([...empty].map((fill) => fill.style.width)).toEqual(['0%', '0%'])
    // Today's bars against its targets. 2201 is past 2000 by more than 5%, so the kcal bar
    // runs to 2,201 with the target marked at 2000 / 2201 = 90.87% (decision 0066), never
    // red; protein is 95.5 / 140 = 68.21%.
    const [kcalFill, proteinFill] = wednesday?.querySelectorAll<HTMLElement>('[data-fill]') ?? []
    expect(kcalFill?.style.width).toMatch(/^calc\(90\.86\d*% - 1px\)$/)
    expect(wednesday?.querySelectorAll('[data-past]')).toHaveLength(1)
    expect(proteinFill?.style.width).toMatch(/^68\.21/)
    expect(screen.getByRole('table').querySelector('.bg-danger')).toBeNull()
    // Hand-computed: (1800 + 2201) / 2 = 2000.5, so 2,001; (120 + 95.5) / 2 = 107.75, so 107.8.
    // 2,001 is within 5% of 2,000, so the average's bar is full, with nothing past it.
    const average = rows().at(-1)
    expect(average).toHaveTextContent(
      'AverageCalories2,001 kcalof 2,000 kcalProtein107.8 gof 140 g',
    )
    expect(average?.querySelector<HTMLElement>('[data-fill]')?.style.width).toBe('100%')
    expect(average?.querySelectorAll('[data-past]')).toHaveLength(0)
  })

  it('says nothing is logged up to today when only a day ahead is', () => {
    const days = week({ '2026-11-26': { logged: true, kcal: 600, proteinG: 30 } })
    render(<WeekProgress days={days} today={today} locale="en-GB" />)
    expect(screen.getByText(text.nothingSoFar)).toBeInTheDocument()
    expect(rows()[4]).toHaveTextContent('Thu 26Calories600 kcalProtein30 g')
  })

  it('shows intake alone before the first check-in', () => {
    const days = week({ '2026-11-24': { logged: true, kcal: 1500, proteinG: 80 } })
    render(<WeekProgress days={days} today={today} locale="en-GB" />)
    expect(rows()[2]).toHaveTextContent('Tue 24Calories1,500 kcalProtein80 g')
    expect(screen.queryByText(/^of /)).not.toBeInTheDocument()
    expect(screen.getByText(text.averageOver('1', true))).toBeInTheDocument()
  })
})

const month = (overrides: Partial<Record<string, Partial<DayProgress>>> = {}): DayProgress[] =>
  Array.from({ length: 30 }, (_, i) => addDays(today, i - 30)).map((date) => ({
    date,
    logged: false,
    kcal: 0,
    proteinG: 0,
    targetKcal: null,
    targetProteinG: null,
    maintenanceKcal: null,
    complete: false,
    weighedIn: false,
    ...overrides[date],
  }))

describe('IntakeView', () => {
  it('says nothing is logged, with no chart, for an empty month', () => {
    const { container } = render(
      <IntakeView days={month()} today={today} locale="en-GB" checkedIn={false} />,
    )
    expect(screen.getByText(text.intakeNone)).toBeInTheDocument()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('shows the average and waits for a check-in before comparing', () => {
    render(
      <IntakeView
        days={month({ '2026-11-20': { logged: true, kcal: 1800 } })}
        today={today}
        locale="en-GB"
        checkedIn={false}
      />,
    )
    expect(screen.getByText(text.intakeAverage('1,800 kcal', '1', true))).toBeInTheDocument()
    expect(screen.getByText(text.noCheckinYet)).toBeInTheDocument()
  })

  it('says the comparison starts later when a check-in exists but no logged day had one', () => {
    const { container } = render(
      <IntakeView
        days={month({ '2026-11-20': { logged: true, kcal: 1800 } })}
        today={today}
        locale="en-GB"
        checkedIn
      />,
    )
    expect(screen.getByText(text.noLinesYet)).toBeInTheDocument()
    // The chart's lines; the disclosure's chevron is a path too, outside the chart.
    expect(container.querySelectorAll('svg[role="presentation"] path')).toHaveLength(0)
    expect(container.querySelector('svg[role="presentation"]')).not.toBeNull()
  })

  // Hand-computed: 1800 against a 2500 maintenance on the one day with a check-in.
  it('says how many logged days a difference comes from when not all had the line', () => {
    render(
      <IntakeView
        days={month({
          '2026-11-20': { logged: true, kcal: 1800, targetKcal: 2000, maintenanceKcal: 2500 },
          '2026-11-10': { logged: true, kcal: 2200 },
        })}
        today={today}
        locale="en-GB"
        checkedIn
      />,
    )
    expect(
      screen.getByText(text.under('700 kcal', text.maintenanceLine) + text.onSomeDays('1', '2')),
    ).toBeInTheDocument()
  })

  // Hand-computed: (1800 − 2000 + 2300 − 2000) / 2 = 50 over; against maintenance
  // (1800 − 2500 + 2300 − 2500) / 2 = −450.
  it('compares the logged days with their target and maintenance, and lists each day', async () => {
    const lines = { targetKcal: 2000, maintenanceKcal: 2500 }
    render(
      <IntakeView
        days={month({
          '2026-11-20': { logged: true, kcal: 1800, ...lines },
          '2026-11-21': lines,
          '2026-11-24': { logged: true, kcal: 2300, ...lines },
        })}
        today={today}
        locale="en-GB"
        checkedIn
      />,
    )
    expect(screen.getByText(text.intakeAverage('2,050 kcal', '2', false))).toBeInTheDocument()
    expect(screen.getByText(text.over('50 kcal', text.targetLine))).toBeInTheDocument()
    expect(screen.getByText(text.under('450 kcal', text.maintenanceLine))).toBeInTheDocument()

    await userEvent.click(screen.getByText(text.showDays))
    const table = screen.getByRole('table')
    const [, newest] = within(table).getAllByRole('row')
    expect(newest).toHaveTextContent('Tue 24 NovEaten2,300Target2,000Maintenance2,500')
    expect(within(table).getByRole('row', { name: /Sat 21 Nov/ })).toHaveTextContent(
      `Sat 21 NovEaten${text.notLogged}Target2,000Maintenance2,500`,
    )
    expect(within(table).getAllByRole('row')).toHaveLength(31)
  })

  // One card, labelled with the same text as its heading, with no card nested in it.
  const intakeCard = () => {
    const card = screen.getByRole('region', { name: text.intake })
    expect(card).toHaveClass('bg-surface')
    const heading = within(card).getByRole('heading', { level: 2 })
    expect(heading).toHaveTextContent(text.intake)
    expect(card).toHaveAccessibleName(heading.textContent ?? '')
    expect(card.querySelector('.bg-surface')).toBeNull()
    return card
  }

  it('holds the summary, the chart, and each day in one card', () => {
    render(
      <IntakeView
        days={month({ '2026-11-20': { logged: true, kcal: 1800 } })}
        today={today}
        locale="en-GB"
        checkedIn={false}
      />,
    )
    const card = intakeCard()
    expect(within(card).getByText(text.intakeAverage('1,800 kcal', '1', true))).toBeInTheDocument()
    expect(within(card).getByText(text.noCheckinYet)).toBeInTheDocument()
    expect(card.querySelector('svg[role="presentation"]')).not.toBeNull()
    expect(within(card).getByText(text.showDays)).toBeInTheDocument()
  })

  it('says nothing is logged inside the same card for an empty month', () => {
    render(<IntakeView days={month()} today={today} locale="en-GB" checkedIn={false} />)
    expect(within(intakeCard()).getByText(text.intakeNone)).toBeInTheDocument()
  })

  it('reads the latest logged day first, and another day by key', async () => {
    const lines = { targetKcal: 2000, maintenanceKcal: 2500 }
    render(
      <IntakeView
        days={month({
          '2026-11-20': { logged: true, kcal: 1800, ...lines },
          '2026-11-23': lines,
          '2026-11-24': { logged: true, kcal: 2300, ...lines },
        })}
        today={today}
        locale="en-GB"
        checkedIn
      />,
    )
    const slider = screen.getByRole('slider', { name: text.chartDay })
    // The month runs from Mon 26 Oct to Tue 24 Nov, today being Wed 25 Nov.
    expect(slider).toHaveAttribute('aria-valuenow', '30')
    expect(slider).toHaveAttribute(
      'aria-valuetext',
      text.readout('Tue 24 Nov', '2,300 kcal', '2,000 kcal', '2,500 kcal'),
    )

    slider.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(slider).toHaveAttribute(
      'aria-valuetext',
      text.readout('Mon 23 Nov', null, '2,000 kcal', '2,500 kcal'),
    )
    await userEvent.keyboard('{Home}')
    expect(slider).toHaveAttribute('aria-valuenow', '1')
    expect(slider).toHaveAttribute('aria-valuetext', text.readout('Mon 26 Oct', null, null, null))
    // The same line shows over the chart for sighted users.
    expect(screen.getByText(text.readout('Mon 26 Oct', null, null, null))).toBeInTheDocument()
  })

  describe('picking a day by pointer', () => {
    const days = month({ '2026-11-24': { logged: true, kcal: 2300 } })
    // A chart 300 pixels wide: x 0 is the first day's slot, Mon 26 Oct.
    const slider = () => {
      const element = screen.getByRole('slider', { name: text.chartDay })
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200))
      return element
    }
    const show = () =>
      render(<IntakeView days={days} today={today} locale="en-GB" checkedIn={false} />)

    it('picks at once with the mouse, but not with another button', () => {
      show()
      const chart = slider()
      fireEvent.pointerDown(chart, { pointerType: 'mouse', isPrimary: true, button: 2, clientX: 0 })
      expect(chart).toHaveAttribute('aria-valuenow', '30')
      fireEvent.pointerDown(chart, { pointerType: 'mouse', isPrimary: true, button: 0, clientX: 0 })
      expect(chart).toHaveAttribute('aria-valuenow', '1')
    })

    it('picks with a tap or a sideways drag, but not when the page scrolls', () => {
      show()
      const chart = slider()
      const finger = { pointerType: 'touch', isPrimary: true, button: 0, pointerId: 7 }
      // The browser takes a vertical swipe for the page's scroll.
      fireEvent.pointerDown(chart, { ...finger, clientX: 0, clientY: 50 })
      fireEvent.pointerCancel(chart, finger)
      expect(chart).toHaveAttribute('aria-valuenow', '30')
      // A tap.
      fireEvent.pointerDown(chart, { ...finger, clientX: 0, clientY: 50 })
      fireEvent.pointerUp(chart, { ...finger, clientX: 0, clientY: 50 })
      expect(chart).toHaveAttribute('aria-valuenow', '1')
      // A drag from the middle to the right end.
      fireEvent.pointerDown(chart, { ...finger, clientX: 150, clientY: 50 })
      fireEvent.pointerMove(chart, { ...finger, clientX: 299, clientY: 52 })
      expect(chart).toHaveAttribute('aria-valuenow', '30')
    })

    it('keeps the picked day when the range moves on', () => {
      const { rerender } = show()
      const chart = slider()
      // x 15 is the second slot of 30 across 300 pixels: Tue 27 Oct.
      fireEvent.pointerDown(chart, {
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        clientX: 15,
      })
      const picked = text.readout('Tue 27 Oct', null, null, null)
      expect(chart).toHaveAttribute('aria-valuetext', picked)
      // Past midnight the range starts a day later, so Tue 27 Oct is now first.
      const later = (from: readonly DayProgress[]) =>
        from.map((day) => ({ ...day, date: addDays(day.date, 1) }))
      rerender(
        <IntakeView
          days={later(days)}
          today={addDays(today, 1)}
          locale="en-GB"
          checkedIn={false}
        />,
      )
      expect(chart).toHaveAttribute('aria-valuetext', picked)
      expect(chart).toHaveAttribute('aria-valuenow', '1')
      // Once it leaves the range, the readout goes back to the latest logged day.
      rerender(
        <IntakeView
          days={later(later(days))}
          today={addDays(today, 2)}
          locale="en-GB"
          checkedIn={false}
        />,
      )
      expect(chart).toHaveAttribute(
        'aria-valuetext',
        text.readout('Thu 26 Nov', '2,300 kcal', null, null),
      )
    })
  })

  it('labels round gridlines up to the scale top', () => {
    // The highest value, 2,300, gives a scale top of 2,500: lines at 0, 1,000, and 2,000.
    const { container } = render(
      <IntakeView
        days={month({ '2026-11-20': { logged: true, kcal: 2300 } })}
        today={today}
        locale="en-GB"
        checkedIn={false}
      />,
    )
    expect(container.querySelectorAll('svg line.stroke-border')).toHaveLength(3)
    for (const label of ['0', '1,000', '2,000']) {
      expect(screen.getByText(label, { selector: 'span.absolute' })).toBeInTheDocument()
    }
  })
})

const habitMonth = (marks: Record<string, { complete?: boolean; weighedIn?: boolean }> = {}) =>
  Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)).map(
    (date): DayProgress => ({
      date,
      logged: false,
      kcal: 0,
      proteinG: 0,
      targetKcal: null,
      targetProteinG: null,
      maintenanceKcal: null,
      complete: marks[date]?.complete ?? false,
      weighedIn: marks[date]?.weighedIn ?? false,
    }),
  )

describe('HabitsView', () => {
  const grid = (name: string) => screen.getByRole('region', { name })

  it('shows two calendars of 30 days, nothing done, for an empty history', () => {
    render(<HabitsView days={habitMonth()} today={today} locale="en-GB" />)
    for (const name of [text.weighInsHabit, text.completeHabit]) {
      expect(within(grid(name)).getByText(text.habitSummary('0', '0', '30'))).toBeInTheDocument()
      // 2026-10-27 (a Tuesday) to Wednesday 2026-11-25: five rows of weeks.
      expect(within(grid(name)).getAllByRole('row')).toHaveLength(6)
      expect(within(grid(name)).getAllByRole('cell')).toHaveLength(35)
    }
    expect(screen.getByText(text.notWeighedIn('Tue 27 Oct'))).toBeInTheDocument()
    expect(
      screen.getByText(`${text.notMarkedComplete('Wed 25 Nov')}${text.today}`),
    ).toBeInTheDocument()
  })

  it('marks only today in each calendar, done or not', () => {
    const { container } = render(
      <HabitsView
        days={habitMonth({ [today]: { weighedIn: true } })}
        today={today}
        locale="en-GB"
      />,
    )
    const marked = [...container.querySelectorAll('[data-today]')]
    expect(marked.map((cell) => cell.textContent)).toEqual([
      `25${text.weighedIn('Wed 25 Nov')}${text.today}`,
      `25${text.notMarkedComplete('Wed 25 Nov')}${text.today}`,
    ])
  })

  it('counts this week and the 30 days, naming each day done or not', () => {
    render(
      <HabitsView
        days={habitMonth({
          '2026-11-01': { weighedIn: true, complete: true },
          '2026-11-23': { weighedIn: true },
          [today]: { weighedIn: true, complete: true },
        })}
        today={today}
        locale="en-GB"
      />,
    )
    expect(
      within(grid(text.weighInsHabit)).getByText(text.habitSummary('2', '3', '30')),
    ).toBeInTheDocument()
    expect(
      within(grid(text.completeHabit)).getByText(text.habitSummary('1', '2', '30')),
    ).toBeInTheDocument()
    expect(screen.getByText(text.weighedIn('Mon 23 Nov'))).toBeInTheDocument()
    expect(screen.getByText(text.notMarkedComplete('Mon 23 Nov'))).toBeInTheDocument()
    expect(screen.getByText(`${text.weighedIn('Wed 25 Nov')}${text.today}`)).toBeInTheDocument()
  })
})
