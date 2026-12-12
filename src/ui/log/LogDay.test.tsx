import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { WeekDay } from '@/data/checkins'
import type { LoggedEntry } from '@/data/log'
import type { DayView } from '@/data/logHooks'
import { weightPerServing } from '@/domain/portion'
import { strings } from '@/strings'
import { EntryDialog } from './EntryDialog'
import { dayTitle, LogDay } from './LogDay'
import { emptyMeals, entry, zero } from './testing'
import { useSwipe } from './useSwipe'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const text = strings.log

describe('LogDay', () => {
  const day: DayView = {
    byMeal: { ...emptyMeals, breakfast: [entry()] },
    mealTotals: {
      breakfast: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
      lunch: zero,
      dinner: zero,
      snacks: zero,
    },
    total: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
    complete: false,
  }

  const renderDay = (onSetComplete = vi.fn(async () => {})) => {
    const handlers = { onAdd: vi.fn(), onCopy: vi.fn(), onOpenEntry: vi.fn(), onSetComplete }
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        locale="en-US"
        units="metric"
        {...handlers}
      />,
    )
    return handlers
  }

  it('offers no day before 2000-01-01, which the database doesn’t keep', () => {
    const handlers = {
      onAdd: vi.fn(),
      onCopy: vi.fn(),
      onOpenEntry: vi.fn(),
      onSetComplete: vi.fn(),
    }
    render(
      <LogDay
        date="2000-01-01"
        today="2026-11-21"
        day={day}
        locale="en-US"
        units="metric"
        {...handlers}
      />,
    )
    expect(screen.queryByRole('link', { name: text.previousDay })).toBeNull()
    expect(screen.getByRole('link', { name: text.nextDay })).toBeInTheDocument()
  })

  it('shows the day and meal totals, and every meal', () => {
    renderDay()
    const summary = screen.getByRole('region', { name: text.dayTotal })
    expect(within(summary).getByText('300 kcal')).toBeInTheDocument()
    expect(summary).toHaveTextContent('10 g')
    expect(summary).toHaveTextContent(text.summary.carbsAndFat('54 g', '5 g'))
    const breakfast = screen.getByRole('region', { name: text.meals.breakfast })
    expect(breakfast).toHaveTextContent('300 kcal · 10 g protein')
    const lunch = screen.getByRole('region', { name: text.meals.lunch })
    // An empty meal is its header and an add row: no totals and no list (phase 32).
    expect(
      within(lunch).getByRole('button', { name: text.addFoodTo(text.meals.lunch) }),
    ).toHaveTextContent(text.addFood)
    expect(lunch).not.toHaveTextContent('0 kcal')
    expect(within(lunch).queryByRole('list')).toBeNull()
    // A meal with food has no add row; its + adds more.
    expect(
      within(breakfast).queryByRole('button', { name: text.addFoodTo(text.meals.breakfast) }),
    ).toBeNull()
    // Carbs and fat show in the entry dialog, not the row.
    const oats = screen.getByRole('button', { name: /^Oats/ })
    expect(oats).toHaveAccessibleName('Oats, 2 servings, 300 kcal, 10 g protein')
    expect(oats).not.toHaveTextContent('carbs')
    expect(screen.queryByText(text.missingCarbsOrFat)).not.toBeInTheDocument()
  })

  it('says when some entries have carbs or fat not set, and shows the known part', () => {
    const old = entry({ id: 'e2', name: 'Old toast', carbsG: null, fatG: null })
    const handlers = {
      onAdd: vi.fn(),
      onCopy: vi.fn(),
      onOpenEntry: vi.fn(),
      onSetComplete: vi.fn(),
    }
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={{
          ...day,
          byMeal: { ...emptyMeals, breakfast: [entry(), old] },
          total: { kcal: 600, proteinG: 20, carbsG: 54, fatG: 5 },
        }}
        locale="en-US"
        units="metric"
        {...handlers}
      />,
    )
    expect(screen.getByRole('region', { name: text.dayTotal })).toHaveTextContent(
      text.summary.carbsAndFat('54 g', '5 g'),
    )
    expect(screen.getByText(text.missingCarbsOrFat)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Old toast/ })).not.toHaveTextContent('carbs')
  })

  it('measures today against the targets, in the day total, and no other day', () => {
    const handlers = {
      onAdd: vi.fn(),
      onCopy: vi.fn(),
      onOpenEntry: vi.fn(),
      onSetComplete: vi.fn(async () => {}),
    }
    const targets = { kcal: 1900, proteinG: 147.6 }
    const { unmount } = render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        targets={targets}
        locale="en-US"
        units="metric"
        {...handlers}
      />,
    )
    const summary = () => screen.getByRole('region', { name: text.dayTotal })
    expect(summary()).toHaveTextContent(text.summary.target('1,900 kcal'))
    expect(summary()).toHaveTextContent(strings.targets.progress('10 g', '147.6 g'))
    unmount()

    render(
      <LogDay
        date="2026-11-20"
        today="2026-11-21"
        day={day}
        targets={targets}
        locale="en-US"
        units="metric"
        {...handlers}
      />,
    )
    expect(summary()).toHaveTextContent('300 kcal')
    expect(summary()).not.toHaveTextContent(text.summary.target('1,900 kcal'))
    expect(summary().querySelector('[data-fill]')).toBeNull()
  })

  // Phase 19: a floor that trims the higher-calorie days says so where the target shows.
  it('says when the calorie floor trims today’s higher-calorie days', () => {
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        targets={{ kcal: 1550, proteinG: 147.6, trimmed: true }}
        locale="en-US"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn(async () => {})}
      />,
    )
    expect(screen.getByRole('region', { name: text.dayTotal })).toHaveTextContent(
      strings.targets.trimmed,
    )
  })

  it('adds to, copies into, and opens entries of a meal', async () => {
    const handlers = renderDay()
    const add = screen.getByRole('button', { name: text.addTo(text.meals.dinner) })
    await userEvent.click(add)
    // The + itself, so the picker can give it focus back where a tap doesn't focus it.
    expect(handlers.onAdd).toHaveBeenCalledWith('dinner', add)
    // Phase 32: the + is the meal's action in the accent tint; its … stays neutral
    // (decision 0076).
    expect(add).toHaveClass('bg-accent-tint')
    expect(screen.getByRole('button', { name: text.mealMenu(text.meals.dinner) })).toHaveClass(
      'text-muted',
    )

    // An empty meal's add row opens the same picker. Focus goes back to the +, not the row,
    // since the row goes once the meal has food.
    await userEvent.click(screen.getByRole('button', { name: text.addFoodTo(text.meals.dinner) }))
    expect(handlers.onAdd).toHaveBeenLastCalledWith('dinner', add)

    // Copy from… sits in the meal's own menu (phase 25).
    expect(screen.queryByRole('button', { name: text.copyFromLabel(text.meals.snacks) })).toBeNull()
    const snacks = screen.getByRole('region', { name: text.meals.snacks })
    const menu = within(snacks).getByRole('button', { name: text.mealMenu(text.meals.snacks) })
    await userEvent.click(menu)
    await userEvent.click(
      screen.getByRole('button', { name: text.copyFromLabel(text.meals.snacks) }),
    )
    expect(handlers.onCopy).toHaveBeenCalledWith('snacks')
    expect(menu).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    expect(handlers.onOpenEntry).toHaveBeenCalledWith(entry())
  })

  it('marks the day complete, and reports a failure', async () => {
    const onSetComplete = vi.fn(async () => {
      throw new Error('quota')
    })
    renderDay(onSetComplete)

    await userEvent.click(screen.getByRole('switch', { name: text.complete }))

    expect(onSetComplete).toHaveBeenCalledWith(true)
    expect(await screen.findByRole('alert')).toHaveTextContent(text.completeFailed)
    expect(screen.getByRole('switch', { name: text.complete })).not.toBeChecked()
  })

  it('shows the switch on as soon as it’s tapped', async () => {
    renderDay(vi.fn(() => new Promise<void>(() => {})))

    await userEvent.click(screen.getByRole('switch', { name: text.complete }))

    expect(screen.getByRole('switch', { name: text.complete })).toBeChecked()
  })

  // Phase 25: the completion switch is a card at the end of the day, with its hint; a switch
  // row since phase 32 (decision 0076).
  it('ends the day with the completion card, after the last meal', () => {
    renderDay()
    const box = screen.getByRole('switch', { name: text.complete })
    expect(box).toHaveAccessibleDescription(text.completeHint)
    const card = box.closest('div')
    expect(card).toHaveClass('bg-surface')
    expect(card).toHaveTextContent(text.completeHint)
    const snacks = screen.getByRole('region', { name: text.meals.snacks })
    expect(snacks.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('moves between days with chevron links named for the day they go to', () => {
    renderDay()
    expect(screen.getByRole('link', { name: text.previousDay })).toHaveAttribute(
      'href',
      '#/log/day/2026-11-20',
    )
    const next = screen.getByRole('link', { name: text.nextDay })
    expect(next).toHaveAttribute('href', '#/log/day/2026-11-22')
    expect(next).not.toHaveTextContent(text.nextDay)
    expect(next.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

// Phase 25: the day's less used actions sit in one menu (decision 0048).
describe('LogDay day menu', () => {
  const tea = entry({ id: 'e2', name: 'Tea', meal: 'snacks' })
  const full: DayView = {
    byMeal: { ...emptyMeals, snacks: [tea] },
    mealTotals: { breakfast: zero, lunch: zero, dinner: zero, snacks: zero },
    total: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
    complete: false,
  }
  const empty: DayView = { ...full, byMeal: emptyMeals, total: zero }
  const selection = (ids: ReadonlySet<string> | null) => ({
    ids,
    onStart: vi.fn(),
    onDone: vi.fn(),
    onToggle: vi.fn(),
    onCopy: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(async () => true),
    onMakeRecipe: vi.fn(),
  })
  const renderMenu = (day: DayView, ids: ReadonlySet<string> | null = null) => {
    const state = selection(ids)
    const onCopyDay = vi.fn()
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        locale="en-US"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onCopyDay={onCopyDay}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
        selection={state}
      />,
    )
    return { state, onCopyDay }
  }
  const openMenu = () => userEvent.click(screen.getByRole('button', { name: text.dayMenu }))

  // Phase 32 (decision 0078): Foods and Recipes moved to Settings.
  it('holds Select and Copy a day from…, out of sight until opened', async () => {
    const { state, onCopyDay } = renderMenu(full)
    expect(screen.queryByRole('button', { name: text.select })).toBeNull()
    expect(screen.queryByRole('button', { name: text.copyDay })).toBeNull()

    await openMenu()
    // Exactly these two: Foods and Recipes are in Settings.
    const panelId = screen.getByRole('button', { name: text.dayMenu }).getAttribute('aria-controls')
    const panel = document.getElementById(panelId ?? '')
    expect(panel).not.toBeNull()
    if (panel) {
      const items = [...panel.querySelectorAll('a, button')].map((item) => item.textContent)
      expect(items).toEqual([text.select, text.copyDay])
    }
    await userEvent.click(screen.getByRole('button', { name: text.select }))
    expect(state.onStart).toHaveBeenCalled()

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: text.copyDay }))
    expect(onCopyDay).toHaveBeenCalled()
  })

  it('offers Select only on a day with entries', async () => {
    renderMenu(empty)
    await openMenu()
    expect(screen.queryByRole('button', { name: text.select })).toBeNull()
    expect(screen.getByRole('button', { name: text.copyDay })).toBeInTheDocument()
  })

  // Phase 32 (decision 0077): Done takes the menu's place.
  it('gives way to Done while selecting', () => {
    renderMenu(full, new Set())
    expect(screen.queryByRole('button', { name: text.dayMenu })).toBeNull()
    expect(screen.getByRole('button', { name: text.selectDone })).toBeInTheDocument()
  })
})

describe('dayTitle', () => {
  it('names today and yesterday, and spells out other days', () => {
    expect(dayTitle('2026-11-21', '2026-11-21', 'en-US')).toBe(text.today)
    expect(dayTitle('2026-11-20', '2026-11-21', 'en-US')).toBe(text.yesterday)
    expect(dayTitle('2026-11-18', '2026-11-21', 'en-US')).toBe('Wednesday, November 18')
  })
})

// Phase 17: the week strip and picking a day. 2026-11-21 is a Saturday.
describe('LogDay week strip', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  const week: WeekDay[] = [
    { date: '2026-11-16', kcal: 1800, targetKcal: 2000, logged: true },
    { date: '2026-11-17', kcal: 2300, targetKcal: 2000, logged: true },
    { date: '2026-11-18', kcal: 0, targetKcal: 2000, logged: false },
    { date: '2026-11-19', kcal: 0, targetKcal: 1900, logged: false },
    { date: '2026-11-20', kcal: 0, targetKcal: 1900, logged: false },
    { date: '2026-11-21', kcal: 300, targetKcal: 1900, logged: true },
    { date: '2026-11-22', kcal: 0, targetKcal: null, logged: false },
  ]
  const day: DayView = {
    byMeal: emptyMeals,
    mealTotals: { breakfast: zero, lunch: zero, dinner: zero, snacks: zero },
    total: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
    complete: false,
  }
  const renderStrip = (date = '2026-11-21') =>
    render(
      <LogDay
        date={date}
        today="2026-11-21"
        day={day}
        week={{ days: week, rings: true }}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
      />,
    )

  it('names each day with its kcal against its target, and marks today', () => {
    renderStrip()
    const strip = screen.getByRole('navigation', { name: text.week })
    const links = within(strip).getAllByRole('link')
    expect(links).toHaveLength(7)
    expect(links[1]).toHaveAccessibleName(
      `Tue 17${text.weekDay('2,300 kcal', '2,000 kcal')}${text.weekLogged}`,
    )
    expect(links[5]).toHaveAccessibleName(
      `Sat 21${text.weekDay('300 kcal', '1,900 kcal')}${text.weekLogged}${text.weekToday}`,
    )
    expect(links[5]).toHaveAttribute('aria-current', 'date')
    expect(links[6]).toHaveAccessibleName(`Sun 22${text.weekDayNoTarget('0 kcal')}`)
    expect(links[0]).toHaveAttribute('href', '#/log/day/2026-11-16')
    expect(links[5]).toHaveAttribute('href', '#/log')
  })

  // Phase 32: the title opens the date picker, and a picked day loads at once (decision 0074).
  // A date field lies over the title, so a tap reaches the field itself: on the iPhone,
  // showPicker() from a button opened nothing.
  describe('the day title', () => {
    const field = () => screen.getByLabelText(`${text.today}${text.pickDayName}`)

    // jsdom has no showPicker, as an older Safari wouldn't; a test that needs one adds it.
    const stubPicker = (implementation: () => void) => {
      const showPicker = vi.fn(implementation)
      Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
        configurable: true,
        writable: true,
        value: showPicker,
      })
      return showPicker
    }

    afterEach(() => {
      Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker')
    })

    it('is a heading with a chevron, and no button or dotted underline', () => {
      renderStrip()
      const heading = screen.getByRole('heading', { level: 2, name: text.today })
      expect(within(heading).queryByRole('button')).toBeNull()
      expect(heading.className).not.toMatch(/underline/)
      expect(heading.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    })

    it('lays a date field named for the day over the title, on the day shown', () => {
      renderStrip()
      const input = field()
      expect(input).toHaveAttribute('type', 'date')
      expect(input).toHaveValue('2026-11-21')
      expect(input).not.toHaveAttribute('aria-hidden')
      // Covers the title, invisible, at body size so the iPhone doesn't zoom on it.
      expect(input).toHaveClass('absolute', 'inset-0', 'opacity-0', 'text-body')
    })

    // A desktop browser opens its picker only from the field's icon; a touch on the field
    // opens it natively, so asking again could open it twice.
    it('asks for the picker on a mouse click only, not a touch', () => {
      const showPicker = stubPicker(() => undefined)
      renderStrip()
      fireEvent.pointerDown(field(), { pointerType: 'touch' })
      fireEvent.click(field())
      expect(showPicker).not.toHaveBeenCalled()
      fireEvent.pointerDown(field(), { pointerType: 'mouse' })
      fireEvent.click(field())
      expect(showPicker).toHaveBeenCalledOnce()
    })

    it('keeps the field and the day as they are where the picker throws or is missing', () => {
      const showPicker = stubPicker(() => {
        throw new DOMException('Not allowed', 'NotAllowedError')
      })
      renderStrip()
      fireEvent.pointerDown(field(), { pointerType: 'mouse' })
      expect(() => fireEvent.click(field())).not.toThrow()
      expect(showPicker).toHaveBeenCalledOnce()
      Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker')
      fireEvent.pointerDown(field(), { pointerType: 'mouse' })
      expect(() => fireEvent.click(field())).not.toThrow()
      expect(field()).toHaveValue('2026-11-21')
      expect(window.location.hash).toBe('')
    })

    it('opens the picker from Enter or Space, and keeps other keys from editing the day', () => {
      const showPicker = stubPicker(() => undefined)
      renderStrip()
      const enter = fireEvent.keyDown(field(), { key: 'Enter' })
      const space = fireEvent.keyDown(field(), { key: ' ' })
      expect(showPicker).toHaveBeenCalledTimes(2)
      expect(enter && space).toBe(false)
      // Arrows step a date field's segments, and a browser fires change on each step.
      for (const key of ['ArrowUp', 'ArrowDown', '2', 'Backspace', 'Delete']) {
        expect(fireEvent.keyDown(field(), { key })).toBe(false)
      }
      // Tab still moves on, and Escape is the picker's own.
      expect(fireEvent.keyDown(field(), { key: 'Tab' })).toBe(true)
      expect(fireEvent.keyDown(field(), { key: 'Escape' })).toBe(true)
    })

    // iOS's Reset clears the field; a cleared or out-of-range pick leaves the field on the day
    // shown, so the picker opens there next time.
    it('puts the field back on the day shown after a pick that doesn’t load', () => {
      renderStrip()
      fireEvent.change(field(), { target: { value: '' } })
      expect(field()).toHaveValue('2026-11-21')
      fireEvent.change(field(), { target: { value: '1999-12-31' } })
      expect(field()).toHaveValue('2026-11-21')
    })

    // A tap focuses a field as :focus-visible in most browsers, so the title's ring follows
    // keyboard focus only.
    it('rings the title for keyboard focus, not after a tap', () => {
      renderStrip()
      fireEvent.pointerDown(field(), { pointerType: 'touch' })
      fireEvent.focus(field())
      expect(field()).not.toHaveAttribute('data-ring')
      fireEvent.blur(field())
      fireEvent.focus(field())
      expect(field()).toHaveAttribute('data-ring')
      fireEvent.blur(field())
      expect(field()).not.toHaveAttribute('data-ring')
    })

    it('lets a swipe start on the title', () => {
      renderStrip()
      expect(field()).toHaveAttribute('data-swipe-through')
    })

    it('loads a picked day at once, without Show', () => {
      renderStrip()
      fireEvent.change(field(), { target: { value: '2026-10-02' } })
      expect(window.location.hash).toBe('#/log/day/2026-10-02')
    })

    // A picker's value changes as its wheels turn or its arrows move; the day loads only on
    // the browser's change, when a day is picked.
    it('waits for the pick, not each step on the way to it', () => {
      renderStrip()
      fireEvent.input(field(), { target: { value: '2026-10-02' } })
      expect(window.location.hash).toBe('')
    })

    it('ignores a cleared day and one before 2000', () => {
      renderStrip()
      fireEvent.change(field(), { target: { value: '' } })
      fireEvent.change(field(), { target: { value: '1999-12-31' } })
      expect(window.location.hash).toBe('')
    })
  })

  it('shows Today only on another day, leading to today', () => {
    const { unmount } = renderStrip()
    expect(screen.queryByRole('link', { name: text.today })).not.toBeInTheDocument()
    unmount()
    renderStrip('2026-11-18')
    expect(screen.getByRole('link', { name: text.today })).toHaveAttribute('href', '#/log')
  })

  it('offers no day before 2000-01-01 as a link', () => {
    render(
      <LogDay
        date="2000-01-01"
        today="2026-11-21"
        day={day}
        week={{
          rings: false,
          days: [
            { date: '1999-12-27', kcal: 0, targetKcal: null, logged: false },
            { date: '1999-12-28', kcal: 0, targetKcal: null, logged: false },
            { date: '1999-12-29', kcal: 0, targetKcal: null, logged: false },
            { date: '1999-12-30', kcal: 0, targetKcal: null, logged: false },
            { date: '1999-12-31', kcal: 0, targetKcal: null, logged: false },
            { date: '2000-01-01', kcal: 0, targetKcal: null, logged: false },
            { date: '2000-01-02', kcal: 0, targetKcal: null, logged: false },
          ],
        }}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
      />,
    )
    expect(
      within(screen.getByRole('navigation', { name: text.week })).getAllByRole('link'),
    ).toHaveLength(2)
  })
})

// A touch area for the swipe tests.
const Swipeable = ({
  enabled,
  left,
  right,
  children,
}: {
  enabled: boolean
  left: () => void
  right: () => void
  children?: ReactNode
}) => (
  <div data-testid="area" {...useSwipe(enabled, left, right)}>
    {children}
  </div>
)

describe('useSwipe', () => {
  const swipe = (dx: number, dy = 0, pointerType = 'touch') => {
    const area = screen.getByTestId('area')
    fireEvent.pointerDown(area, { pointerType, clientX: 200, clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(area, { pointerType, clientX: 200 + dx, clientY: 200 + dy, pointerId: 1 })
  }

  it('moves on a sideways touch swipe, in either direction', () => {
    const left = vi.fn()
    const right = vi.fn()
    render(<Swipeable enabled left={left} right={right} />)
    swipe(-80)
    swipe(90, 10)
    expect(left).toHaveBeenCalledTimes(1)
    expect(right).toHaveBeenCalledTimes(1)
  })

  // Phase 25: the day menu is portalled into the header, but its events still bubble through
  // React to the day's swipe handlers.
  it('ignores a swipe that starts outside its own element, as in a portal', () => {
    const left = vi.fn()
    const outside = document.createElement('div')
    document.body.append(outside)
    render(
      <Swipeable enabled left={left} right={vi.fn()}>
        {createPortal(<p>Menu</p>, outside)}
      </Swipeable>,
    )
    const menu = screen.getByText('Menu')
    fireEvent.pointerDown(menu, { pointerType: 'touch', clientX: 200, clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(menu, { pointerType: 'touch', clientX: 100, clientY: 200, pointerId: 1 })
    expect(left).not.toHaveBeenCalled()
    outside.remove()
  })

  it('ignores a swipe from a form field or a screen edge', () => {
    const left = vi.fn()
    render(
      <Swipeable enabled left={left} right={vi.fn()}>
        <input aria-label="field" />
      </Swipeable>,
    )
    const area = screen.getByTestId('area')
    const field = screen.getByLabelText('field')
    fireEvent.pointerDown(field, { pointerType: 'touch', clientX: 200, clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(area, { pointerType: 'touch', clientX: 100, clientY: 200, pointerId: 1 })
    fireEvent.pointerDown(area, { pointerType: 'touch', clientX: 10, clientY: 200, pointerId: 2 })
    fireEvent.pointerUp(area, { pointerType: 'touch', clientX: 120, clientY: 200, pointerId: 2 })
    expect(left).not.toHaveBeenCalled()
  })

  // Phase 32: the log's title is a date field a swipe may start on, as it could from the
  // button it replaced (decision 0074).
  it('moves on a swipe from a field marked as one a swipe may start on', () => {
    const left = vi.fn()
    render(
      <Swipeable enabled left={left} right={vi.fn()}>
        <input aria-label="Today, pick a day" type="date" data-swipe-through="" />
      </Swipeable>,
    )
    const field = screen.getByLabelText('Today, pick a day')
    fireEvent.pointerDown(field, { pointerType: 'touch', clientX: 200, clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(field, { pointerType: 'touch', clientX: 100, clientY: 200, pointerId: 1 })
    expect(left).toHaveBeenCalledOnce()
  })

  it('ignores short, mostly vertical, mouse, and disabled swipes', () => {
    const left = vi.fn()
    const right = vi.fn()
    const { rerender } = render(<Swipeable enabled left={left} right={right} />)
    swipe(-40)
    swipe(-80, 60)
    swipe(-80, 0, 'mouse')
    rerender(<Swipeable enabled={false} left={left} right={right} />)
    swipe(-80)
    expect(left).not.toHaveBeenCalled()
    expect(right).not.toHaveBeenCalled()
  })
})

// Phase 17: selecting entries.
describe('LogDay selection', () => {
  const tea = entry({ id: 'e2', name: 'Tea', meal: 'snacks' })
  const day: DayView = {
    byMeal: { ...emptyMeals, breakfast: [entry()], snacks: [tea] },
    mealTotals: { breakfast: zero, lunch: zero, dinner: zero, snacks: zero },
    total: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
    complete: false,
  }
  const selection = (ids: ReadonlySet<string> | null) => ({
    ids,
    onStart: vi.fn(),
    onDone: vi.fn(),
    onToggle: vi.fn(),
    onCopy: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(async () => true),
    onMakeRecipe: vi.fn(),
  })
  const renderSelecting = (state: ReturnType<typeof selection>) =>
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
        selection={state}
      />,
    )

  it('starts selecting from the Select action', async () => {
    const state = selection(null)
    renderSelecting(state)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: text.dayMenu }))
    await user.click(screen.getByRole('button', { name: text.select }))
    expect(state.onStart).toHaveBeenCalled()
  })

  // Phase 32 (decision 0077): Done in the header, alone, and focus moving with it.
  it('puts Done in the header in place of Today and the day menu, and moves focus', async () => {
    const user = userEvent.setup()
    const state = selection(null)
    const view = (ids: ReadonlySet<string> | null) => (
      <LogDay
        date="2026-11-19"
        today="2026-11-21"
        day={day}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
        selection={{ ...state, ids }}
      />
    )
    const { rerender } = render(view(null))
    expect(screen.getByRole('link', { name: text.today })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.selectDone })).toBeNull()
    await user.click(screen.getByRole('button', { name: text.dayMenu }))
    await user.click(screen.getByRole('button', { name: text.select }))
    expect(state.onStart).toHaveBeenCalled()

    rerender(view(new Set()))
    const done = screen.getByRole('button', { name: text.selectDone })
    expect(done).toHaveFocus()
    expect(screen.queryByRole('link', { name: text.today })).toBeNull()
    expect(screen.queryByRole('button', { name: text.dayMenu })).toBeNull()
    const bar = screen.getByRole('region', { name: text.selection })
    expect(within(bar).queryByRole('button', { name: text.selectDone })).toBeNull()
    await user.click(done)
    expect(state.onDone).toHaveBeenCalled()

    rerender(view(null))
    expect(screen.getByRole('button', { name: text.dayMenu })).toHaveFocus()
    expect(screen.queryByRole('region', { name: text.selection })).toBeNull()
  })

  // From the code review: an action that ends selecting leaves the page where it is; only
  // Done hands focus back to the header's menu, which would scroll a long day to its top.
  it('keeps focus off the header when an action ends selecting', () => {
    const state = selection(new Set(['e1']))
    const view = (ids: ReadonlySet<string> | null) => (
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
        selection={{ ...state, ids }}
      />
    )
    const { rerender } = render(view(new Set(['e1'])))
    rerender(view(null))
    expect(screen.getByRole('button', { name: text.dayMenu })).not.toHaveFocus()
  })

  it('keeps saying an entry changed elsewhere after the count drops', async () => {
    const user = userEvent.setup()
    const state = { ...selection(new Set(['e1', 'e2'])), onRemove: vi.fn(async () => false) }
    const view = (ids: ReadonlySet<string>) => (
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={day}
        locale="en-GB"
        units="metric"
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn()}
        selection={{ ...state, ids }}
      />
    )
    const { rerender } = render(view(new Set(['e1', 'e2'])))
    await user.click(screen.getByRole('button', { name: text.remove }))
    await user.click(screen.getByRole('button', { name: text.remove }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.selectionChanged)
    // The sync that removed one of them drops it from the selection.
    rerender(view(new Set(['e1'])))
    expect(screen.getByRole('alert')).toHaveTextContent(text.selectionChanged)
  })

  it('turns entries into checkboxes, with the actions off until one is ticked', async () => {
    const state = selection(new Set())
    renderSelecting(state)
    expect(screen.queryByRole('button', { name: /^Oats/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.addTo(text.meals.breakfast) })).toBeNull()
    expect(screen.queryByRole('button', { name: text.mealMenu(text.meals.breakfast) })).toBeNull()
    expect(screen.getByRole('button', { name: text.copyTo })).toBeDisabled()
    expect(screen.getByRole('button', { name: text.moveTo })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('checkbox', { name: /^Tea/ }))
    expect(state.onToggle).toHaveBeenCalledWith('e2')
  })

  it('copies and moves, and asks before removing', async () => {
    const user = userEvent.setup()
    const state = selection(new Set(['e1', 'e2']))
    renderSelecting(state)
    const bar = screen.getByRole('region', { name: text.selection })
    expect(bar).toHaveTextContent(text.selected('2', false))
    expect(screen.getByRole('checkbox', { name: /^Tea/ })).toBeChecked()
    await user.click(within(bar).getByRole('button', { name: text.copyTo }))
    await user.click(within(bar).getByRole('button', { name: text.moveTo }))
    expect(state.onCopy).toHaveBeenCalled()
    expect(state.onMove).toHaveBeenCalled()

    await user.click(within(bar).getByRole('button', { name: text.remove }))
    expect(bar).toHaveTextContent(text.removeConfirm('2', false))
    expect(state.onRemove).not.toHaveBeenCalled()
    await user.click(within(bar).getByRole('button', { name: text.remove }))
    expect(state.onRemove).toHaveBeenCalled()
  })

  it('says when an entry changed elsewhere before removing', async () => {
    const user = userEvent.setup()
    const state = { ...selection(new Set(['e1'])), onRemove: vi.fn(async () => false) }
    renderSelecting(state)
    await user.click(screen.getByRole('button', { name: text.remove }))
    await user.click(screen.getByRole('button', { name: text.remove }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.selectionChanged)
  })
})

// Phase 17: a recipe from food entries, and copying a day.
describe('Make a recipe', () => {
  const quick = entry({ id: 'e3', name: 'Thali', source: null, meal: 'lunch' })
  const day: DayView = {
    byMeal: { ...emptyMeals, breakfast: [entry()], lunch: [quick] },
    mealTotals: { breakfast: zero, lunch: zero, dinner: zero, snacks: zero },
    total: { kcal: 300, proteinG: 10, carbsG: 54, fatG: 5 },
    complete: false,
  }
  const view = (ids: ReadonlySet<string>, onMakeRecipe = vi.fn()) => (
    <LogDay
      date="2026-11-21"
      today="2026-11-21"
      day={day}
      locale="en-GB"
      units="metric"
      onAdd={vi.fn()}
      onCopy={vi.fn()}
      onOpenEntry={vi.fn()}
      onSetComplete={vi.fn()}
      selection={{
        ids,
        onStart: vi.fn(),
        onDone: vi.fn(),
        onToggle: vi.fn(),
        onCopy: vi.fn(),
        onMove: vi.fn(),
        onRemove: vi.fn(async () => true),
        onMakeRecipe,
      }}
    />
  )
  const renderWith = (ids: ReadonlySet<string>, onMakeRecipe = vi.fn()) =>
    render(view(ids, onMakeRecipe))

  it('makes a recipe from food entries', async () => {
    const onMakeRecipe = vi.fn()
    renderWith(new Set(['e1']), onMakeRecipe)
    await userEvent.setup().click(screen.getByRole('button', { name: text.makeRecipe }))
    expect(onMakeRecipe).toHaveBeenCalled()
  })

  // Phase 32 (decision 0077): only on a tap, so ticking never grows the bar over a row.
  it('says why a quick add can’t go in a recipe when Make a recipe is tapped', async () => {
    const onMakeRecipe = vi.fn()
    const { rerender } = renderWith(new Set(['e1', 'e3']), onMakeRecipe)
    expect(screen.queryByText(text.makeRecipeFoodsOnly)).toBeNull()
    await userEvent.setup().click(screen.getByRole('button', { name: text.makeRecipe }))
    expect(onMakeRecipe).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(text.makeRecipeFoodsOnly)

    // A changed selection takes the note away.
    rerender(view(new Set(['e1']), onMakeRecipe))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

// Phase 25: a row shows the amount in the food's own unit, as the entry dialog starts it.
describe('entry amounts', () => {
  const renderRow = (one: LoggedEntry, units: 'metric' | 'imperial') =>
    render(
      <LogDay
        date="2026-11-21"
        today="2026-11-21"
        day={{
          byMeal: { ...emptyMeals, breakfast: [one] },
          mealTotals: { breakfast: one, lunch: zero, dinner: zero, snacks: zero },
          total: one,
          complete: false,
        }}
        locale="en-US"
        units={units}
        onAdd={vi.fn()}
        onCopy={vi.fn()}
        onOpenEntry={vi.fn()}
        onSetComplete={vi.fn(async () => {})}
      />,
    )

  const renderDialog = (one: LoggedEntry, units: 'metric' | 'imperial') =>
    render(
      <EntryDialog
        entry={one}
        locale="en-US"
        units={units}
        onSave={vi.fn(async () => true)}
        onRemove={vi.fn(async () => {})}
        onClose={vi.fn()}
      />,
    )

  it.each([
    ['metric', '80 g', 'Amount (g)', '80'],
    ['imperial', '2.82 oz', 'Amount (oz)', '2.82'],
  ] as const)(
    'shows a weighed food in %s units as the dialog’s amount',
    (units, shown, label, value) => {
      const chicken = entry({
        name: 'Chicken',
        servings: 0.8,
        serving: { size: 100, unit: 'g' },
        portion: { amount: 100, unit: 'g' },
      })
      const { unmount } = renderRow(chicken, units)
      expect(screen.getByRole('button', { name: /^Chicken/ })).toHaveTextContent(shown)
      unmount()
      renderDialog(chicken, units)
      expect(screen.getByLabelText(label)).toHaveValue(value)
    },
  )

  it('shows a drink in ml, or fl oz for imperial', () => {
    const milk = entry({
      name: 'Milk',
      servings: 1,
      serving: { size: 250, unit: 'ml' },
      portion: { amount: 250, unit: 'ml' },
    })
    const { unmount } = renderRow(milk, 'metric')
    expect(screen.getByRole('button', { name: /^Milk/ })).toHaveTextContent('250 ml')
    unmount()
    renderRow(milk, 'imperial')
    expect(screen.getByRole('button', { name: /^Milk/ })).toHaveTextContent('8.45 fl oz')
  })

  it.each([
    [{ size: 1, unit: 'piece' }, 3, '3 × piece', '3'],
    [{ size: 2, unit: 'slice' }, 2, '2 × 2 slice', '2'],
    // A built-in food's piece has its weight in brackets, so the dialog also offers grams; the
    // row counts it as the user chose (phase 25), matching the dialog's servings.
    [{ size: 1, unit: 'medium (118 g)' }, 2, '2 × medium', '2'],
  ])('counts %o, matching the dialog’s servings', (serving, servings, shown, dialogServings) => {
    // The portion as entriesOn builds it from the stored serving.
    const portion = weightPerServing(serving.size, serving.unit)
    const roti = entry({ name: 'Roti', servings, serving, portion })
    const { unmount } = renderRow(roti, 'metric')
    expect(screen.getByRole('button', { name: /^Roti/ })).toHaveTextContent(shown)
    unmount()
    renderDialog(roti, 'metric')
    expect(screen.getByLabelText(strings.log.amount.servings)).toHaveValue(dialogServings)
  })

  it('keeps servings for quick adds, recipes, and older entries', () => {
    const quick = entry({ name: 'Snack bar', source: null, servings: 1, serving: null })
    const { unmount } = renderRow(quick, 'imperial')
    expect(screen.getByRole('button', { name: /^Snack bar/ })).toHaveTextContent('1 serving')
    unmount()
    renderRow(entry({ name: 'Porridge', servings: 1.5, serving: null }), 'metric')
    expect(screen.getByRole('button', { name: /^Porridge/ })).toHaveTextContent('1.5 servings')
  })
})
