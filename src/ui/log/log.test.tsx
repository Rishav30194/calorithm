import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useState } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { WeekDay } from '@/data/checkins'
import type { FoodView, RecipeView } from '@/data/foods'
import type { LoggedEntry, QuickPicks } from '@/data/log'
import type { CatalogState, DayView, PlateOutcome } from '@/data/logHooks'
import type { Meal } from '@/domain/nutrition'
import { weightPerServing } from '@/domain/portion'
import { strings } from '@/strings'
import { CopyDayDialog } from './CopyDayDialog'
import { CopyDialog } from './CopyDialog'
import { EntryDialog } from './EntryDialog'
import { dayTitle, LogDay } from './LogDay'
import { LogPicker } from './LogPicker'
import { RecipeDialog } from './RecipeDialog'
import { ToDialog } from './ToDialog'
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

const oats: FoodView = {
  id: 'f1',
  name: 'Oats',
  servingSize: 40,
  servingUnit: 'g',
  kcal: 150,
  proteinG: 5,
  catalogId: null,
  barcode: null,
  archived: false,
  carbsG: null,
  fatG: null,
}
const butter: FoodView = { ...oats, id: 'f2', name: 'Butter', archived: true }
const chili: RecipeView = {
  id: 'r1',
  name: 'Chili',
  servings: 4,
  archived: false,
  totals: { kcal: 2000, proteinG: 120, carbsG: null, fatG: null },
  perServing: { kcal: 500, proteinG: 30, carbsG: null, fatG: null },
  // 4 servings: 8 bowls of oats (40 g each) and 2 rotis.
  ingredients: [
    { foodId: 'f1', servings: 8 },
    { foodId: 'f9', servings: 2 },
  ],
}
const picks: QuickPicks = {
  recent: [{ source: { kind: 'food', id: 'f1' }, name: 'Oats', servings: 2, count: 1 }],
  mostUsed: [],
  byMeal: {
    breakfast: [{ source: { kind: 'recipe', id: 'r1' }, name: 'Chili', servings: 1, count: 3 }],
    lunch: [],
    dinner: [],
    snacks: [],
  },
  scores: new Map([
    ['food:f1', 1],
    ['recipe:r1', 0.5],
  ]),
}

const entry = (overrides: Partial<LoggedEntry> = {}): LoggedEntry => ({
  id: 'e1',
  date: '2026-11-21',
  meal: 'breakfast',
  source: { kind: 'food', id: 'f1' },
  name: 'Oats',
  servings: 2,
  kcal: 300,
  proteinG: 10,
  carbsG: 54,
  fatG: 5,
  portion: null,
  serving: null,
  perServing: { kcal: 150, proteinG: 5, carbsG: 27, fatG: 2.5 },
  ...overrides,
})

const emptyMeals = { breakfast: [], lunch: [], dinner: [], snacks: [] }
const zero = { kcal: 0, proteinG: 0, carbsG: null, fatG: null }

describe('LogPicker', () => {
  const renderPicker = (onPick = vi.fn(async () => true), onClose = vi.fn()) => {
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={picks}
        foods={[oats, butter]}
        recipes={[chili]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={onPick}
        onClose={onClose}
      />,
    )
    return { onPick, onClose }
  }

  // Phase 26: search first, then the four sources as one row, then the suggestions.
  it('puts the search at the top, the four sources under it, and the suggestions after', () => {
    renderPicker()
    const sheet = screen.getByRole('dialog', { name: strings.log.addTo('Breakfast') })
    const order = [
      screen.getByLabelText(text.picker.search),
      screen.getByRole('button', { name: text.picker.scan }),
      screen.getByRole('button', { name: text.picker.enter }),
      screen.getByRole('button', { name: text.picker.label }),
      screen.getByRole('button', { name: text.quickAdd.open }),
      screen.getByRole('heading', { name: text.picker.recent }),
    ]
    for (const [index, element] of order.entries()) {
      const next = order[index + 1]
      if (next) {
        expect(
          element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      }
      expect(sheet).toContainElement(element)
    }
  })

  it('puts the way back from a panel into the sheet’s header', async () => {
    renderPicker()
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    const back = screen.getByRole('button', { name: text.label.back })
    const title = screen.getByRole('heading', { level: 2, name: strings.log.addTo('Breakfast') })
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(back)
    expect(screen.getByLabelText(text.picker.search)).toBeInTheDocument()
  })

  // Phase 26: every row says how much, and what that comes to.
  it('shows each row’s amount, kcal, and protein, worded as the log words them', () => {
    renderPicker()
    // 2 servings of 40 g of oats; 1 serving of chili.
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')
    expect(within(recent).getByRole('button', { name: /^Oats/ })).toHaveTextContent(
      'Oats80 g · 300 kcal · 10 g protein',
    )
    const usual = screen
      .getByRole('heading', { name: text.picker.usual.breakfast })
      .closest('section')
    if (!usual) throw new Error('no usual section')
    expect(within(usual).getByRole('button', { name: /^Chili/ })).toHaveTextContent(
      'ChiliRecipe · 1 serving · 500 kcal · 30 g protein',
    )
  })

  // Phase 14: a food measured by weight asks for the amount, starting from the last one.
  it('opens the amount step for a weighed quick pick, with the servings last logged', async () => {
    const { onPick, onClose } = renderPicker()
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')

    await userEvent.click(within(recent).getByRole('button', { name: /^Oats/ }))
    expect(onPick).not.toHaveBeenCalled()
    const grams = screen.getByLabelText(text.amount.amount('g'))
    expect(grams).toHaveValue('80')

    await userEvent.clear(grams)
    await userEvent.type(grams, '60')
    await userEvent.click(screen.getByRole('button', { name: text.amount.log }))
    expect(onPick).toHaveBeenCalledWith({ kind: 'food', id: 'f1' }, 1.5)
    expect(onClose).toHaveBeenCalled()
  })

  it('logs a count food’s quick pick in one tap, with the servings last logged', async () => {
    const roti: FoodView = { ...oats, id: 'f9', name: 'Roti', servingSize: 1, servingUnit: 'roti' }
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={{
          recent: [{ source: { kind: 'food', id: 'f9' }, name: 'Roti', servings: 2, count: 1 }],
          mostUsed: [],
          byMeal: { breakfast: [], lunch: [], dinner: [], snacks: [] },
          scores: new Map(),
        }}
        foods={[roti]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    )
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')
    await userEvent.click(within(recent).getByRole('button', { name: /^Roti/ }))

    expect(onPick).toHaveBeenCalledWith({ kind: 'food', id: 'f9' }, 2)
    expect(screen.queryByLabelText(/^Amount/)).toBeNull()
    expect(screen.queryByRole('group', { name: text.amount.unit })).toBeNull()
  })

  // Phase 22: a serving typed in fluid ounces is a volume, so it asks for the amount.
  it('opens the amount step for a food served in fl oz, in ml until a unit can be chosen', async () => {
    const juice: FoodView = {
      ...oats,
      id: 'f8',
      name: 'Juice',
      servingSize: 1,
      servingUnit: 'fl oz',
    }
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={{
          recent: [{ source: { kind: 'food', id: 'f8' }, name: 'Juice', servings: 1, count: 1 }],
          mostUsed: [],
          byMeal: { breakfast: [], lunch: [], dinner: [], snacks: [] },
          scores: new Map(),
        }}
        foods={[juice]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    )
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')
    await userEvent.click(within(recent).getByRole('button', { name: /^Juice/ }))

    expect(onPick).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.amount.amount('ml'))).toHaveValue('29.6')
  })

  // Phase 22: the amount can be typed in ounces, starting on the Units setting.
  it('starts the amount step in oz for imperial units, and switches to g keeping the servings', async () => {
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={picks}
        foods={[oats]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="imperial"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    )
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')
    await userEvent.click(within(recent).getByRole('button', { name: /^Oats/ }))

    const unit = screen.getByRole('group', { name: text.amount.unit })
    expect(within(unit).getByRole('radio', { name: text.amount.units.oz })).toBeChecked()
    expect(within(unit).queryByRole('radio', { name: text.amount.units.ml })).toBeNull()
    // 2 servings of 40 g are 80 g, 2.82 oz.
    const ounces = screen.getByLabelText(text.amount.amount(text.amount.units.oz))
    expect(ounces).toHaveValue('2.82')
    expect(ounces).toHaveAccessibleDescription(text.amount.perServing('1.41 oz'))

    await userEvent.clear(ounces)
    await userEvent.type(ounces, '5')
    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.units.g }))
    // The amount typed converts itself, not the rounded servings: 5 oz is 141.7 g.
    expect(screen.getByLabelText(text.amount.amount(text.amount.units.g))).toHaveValue('141.7')
    await userEvent.click(screen.getByRole('button', { name: text.amount.log }))
    expect(onPick).toHaveBeenCalledWith({ kind: 'food', id: 'f1' }, 3.54)
  })

  // Phase 26: on today, the amount step says what's left after the amount.
  it('previews what’s left today in the amount step', async () => {
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={picks}
        foods={[oats]}
        recipes={[]}
        budget={{ eaten: { kcal: 1000, proteinG: 60 }, targets: { kcal: 2000, proteinG: 140 } }}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const recent = screen.getByRole('heading', { name: text.picker.recent }).closest('section')
    if (!recent) throw new Error('no recent section')
    await userEvent.click(within(recent).getByRole('button', { name: /^Oats/ }))
    // 80 g is 300 kcal and 10 g protein.
    expect(screen.getByRole('status')).toHaveTextContent(
      text.amount.leftAfter(
        strings.log.summary.kcalLeft('700 kcal'),
        text.amount.proteinLeft('70 g'),
      ),
    )
  })

  it('logs from the amount step with Enter, and clears its error on Back', async () => {
    const { onPick } = renderPicker(vi.fn(async () => false))
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    expect(screen.getByLabelText(text.amount.amount('g'))).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    expect(onPick).toHaveBeenCalledWith({ kind: 'food', id: 'f1' }, 1)
    expect(await screen.findByRole('alert')).toHaveTextContent(text.picker.failed)

    await userEvent.click(screen.getByRole('button', { name: text.label.back }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps an amount’s error on the field when the unit changes', async () => {
    const { onPick } = renderPicker()
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    const grams = screen.getByLabelText(text.amount.amount('g'))
    await userEvent.clear(grams)
    await userEvent.type(grams, '0')
    await userEvent.click(screen.getByRole('button', { name: text.amount.log }))
    expect(grams).toHaveAccessibleDescription(expect.stringContaining(text.amount.error))

    await userEvent.click(screen.getByRole('radio', { name: text.amount.units.oz }))
    const ounces = screen.getByLabelText(text.amount.amount(text.amount.units.oz))
    expect(ounces).toHaveValue('0')
    expect(ounces).toHaveAccessibleDescription(expect.stringContaining(text.amount.error))
    expect(onPick).not.toHaveBeenCalled()
  })

  it('refuses an amount whose totals are past what an entry holds', async () => {
    const { onPick } = renderPicker()
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    const grams = screen.getByLabelText(text.amount.amount('g'))

    // 40 g is 150 kcal, so 1000 servings (40000 g) is 150000 kcal, past 100000.
    await userEvent.clear(grams)
    await userEvent.type(grams, '40000')
    await userEvent.click(screen.getByRole('button', { name: text.amount.log }))

    expect(onPick).not.toHaveBeenCalled()
    expect(grams).toHaveAccessibleDescription(expect.stringContaining(text.amount.tooLarge))
  })

  it('goes back from the amount step to the list without logging', async () => {
    const { onPick } = renderPicker()
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    await userEvent.click(screen.getByRole('button', { name: text.label.back }))

    expect(screen.getByLabelText(text.picker.search)).toBeInTheDocument()
    expect(onPick).not.toHaveBeenCalled()
  })

  describe('built-in foods (decision 0027)', () => {
    const haldi = {
      id: 'turmeric',
      name: 'Turmeric',
      aliases: ['haldi'],
      category: 'spices',
      servingSize: 1,
      servingUnit: 'tsp (3 g)',
      kcal: 9,
      proteinG: 0.3,
      carbsG: 2,
      fatG: 0.1,
      source: { dataset: 'SR Legacy', fdcId: 172231 },
    }
    const renderWith = (foods: FoodView[], builtIn: CatalogState | undefined) => {
      const handlers = {
        onPickBuiltIn: vi.fn(async () => true),
        onSearch: vi.fn(),
        onRetryBuiltIn: vi.fn(),
      }
      render(
        <LogPicker
          onMealChange={vi.fn()}
          meal="lunch"
          picks={picks}
          foods={foods}
          recipes={[]}
          builtIn={builtIn}
          locale="en-US"
          units="metric"
          onPick={vi.fn()}
          onLookup={vi.fn()}
          onLogScanned={vi.fn()}
          onLogNew={vi.fn()}
          onLogPlate={vi.fn()}
          onQuickAdd={vi.fn()}
          onClose={vi.fn()}
          {...handlers}
        />,
      )
      return handlers
    }

    it('asks for the list on the first search, and logs a built-in match in one tap', async () => {
      const { onSearch, onPickBuiltIn } = renderWith([], [haldi])
      await userEvent.type(screen.getByLabelText(text.picker.search), 'haldi')

      expect(onSearch).toHaveBeenCalled()
      const section = screen.getByRole('region', { name: text.picker.builtIn })
      expect(section).toHaveTextContent(text.picker.builtInSource)
      await userEvent.click(within(section).getByRole('button', { name: /^Turmeric/ }))
      // A teaspoon is a piece, not a weight, so it logs in one tap.
      expect(onPickBuiltIn).toHaveBeenCalledWith(haldi, 1)
    })

    // Phase 26: the attribution sits behind Sources, which the licence allows as a link.
    it('keeps the attribution behind Sources at the end of the built-in results', async () => {
      renderWith([], [haldi])
      await userEvent.type(screen.getByLabelText(text.picker.search), 'haldi')
      const section = screen.getByRole('region', { name: text.picker.builtIn })
      const statement = within(section).getByText(text.picker.builtInSource)
      expect(statement).not.toBeVisible()
      await userEvent.click(within(section).getByText(text.picker.sources))
      expect(statement).toBeVisible()
      // Phase 36 (decision 0089): every credit and licence is one tap further, in About.
      expect(within(section).getByRole('link', { name: text.picker.aboutLink })).toHaveAttribute(
        'href',
        '#/settings/about',
      )
      const rows = within(section).getAllByRole('button')
      const last = rows.at(-1)
      if (!last) throw new Error('no rows')
      expect(
        last.compareDocumentPosition(statement) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('shows Sources in the plate view while a built-in food is on the plate', async () => {
      renderWith([], [haldi])
      await userEvent.type(screen.getByLabelText(text.picker.search), 'haldi')
      await userEvent.click(screen.getByRole('button', { name: text.plate.add('Turmeric') }))
      await userEvent.click(screen.getByRole('button', { name: /^Plate, / }))
      const plate = screen.getByRole('region', { name: text.plate.title })
      expect(within(plate).getByText(text.picker.sources)).toBeInTheDocument()
      expect(plate).toHaveTextContent(text.picker.builtInSource)
      // Leaving for About would drop the plate, so the link waits, as Manage foods does
      // (decision 0089).
      expect(screen.queryByRole('link', { name: text.picker.aboutLink })).toBeNull()
      await userEvent.click(screen.getByRole('button', { name: text.label.back }))
      const section = screen.getByRole('region', { name: text.picker.builtIn })
      expect(within(section).queryByRole('link', { name: text.picker.aboutLink })).toBeNull()
    })

    it('shows your copy instead of the built-in item once you have one', async () => {
      renderWith([{ ...oats, id: 'f9', name: 'Turmeric', catalogId: 'turmeric' }], [haldi])
      await userEvent.type(screen.getByLabelText(text.picker.search), 'turm')

      const section = screen.getByRole('region', { name: text.picker.builtIn })
      expect(within(section).queryAllByRole('button')).toHaveLength(0)
      // One row for it, as your food, with one add button.
      expect(screen.getAllByRole('button', { name: /^Turmeric/ })).toHaveLength(1)
      expect(screen.getAllByRole('button', { name: text.plate.add('Turmeric') })).toHaveLength(1)
    })

    it('offers a retry when the list fails to load, without saying nothing matches', async () => {
      const { onRetryBuiltIn } = renderWith([], 'failed')
      await userEvent.type(screen.getByLabelText(text.picker.search), 'dahi')

      expect(screen.getByText(text.picker.builtInFailed)).toBeInTheDocument()
      expect(screen.queryByText(text.picker.noMatch)).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: text.picker.builtInRetry }))
      expect(onRetryBuiltIn).toHaveBeenCalled()
    })

    it('lets someone with no foods yet search the built-in list', async () => {
      renderWith([], 'loading')
      expect(screen.getByText(text.picker.empty)).toBeInTheDocument()
      await userEvent.type(screen.getByLabelText(text.picker.search), 'dahi')
      expect(screen.getByText(text.picker.builtInLoading)).toBeInTheDocument()
    })
  })

  // Phase 15.
  it('lists what the meal usually holds above the recent foods', () => {
    renderPicker()
    const usual = screen.getByRole('heading', { name: text.picker.usual.breakfast })
    const section = usual.closest('section')
    if (!section) throw new Error('no usual section')
    expect(within(section).getByRole('button', { name: /^Chili/ })).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings.indexOf(text.picker.usual.breakfast)).toBeLessThan(
      headings.indexOf(text.picker.recent),
    )
  })

  it('groups search results: logged before, then your other foods', async () => {
    renderPicker()
    // Butter is archived, so a second, unlogged food joins the search.
    await userEvent.type(screen.getByLabelText(text.picker.search), 'o')
    const logged = screen
      .getByRole('heading', { name: text.picker.loggedBefore })
      .closest('section')
    if (!logged) throw new Error('no logged-before section')
    expect(within(logged).getByRole('button', { name: /^Oats/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: text.picker.all })).toBeNull()
  })

  it('logs one serving from search, and leaves archived foods out', async () => {
    const { onPick } = renderPicker()
    await userEvent.type(screen.getByLabelText(text.picker.search), 'chi')

    expect(screen.queryByRole('button', { name: /Butter/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Chili/ }))

    expect(onPick).toHaveBeenCalledWith({ kind: 'recipe', id: 'r1' }, 1)
  })

  it('reports a failed log and stays open', async () => {
    const { onClose } = renderPicker(vi.fn(async () => false))
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Oats')

    await userEvent.click(screen.getByRole('button', { name: /^Oats/ }))
    await userEvent.click(screen.getByRole('button', { name: text.amount.log }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.picker.failed)
    expect(onClose).not.toHaveBeenCalled()
  })

  // Phase 9 criterion: frequent matches above rare ones, then by name.
  it('ranks search matches by how much they are used, then by name', async () => {
    const bran: FoodView = { ...oats, id: 'f3', name: 'Oat bran' }
    const cookie: FoodView = { ...oats, id: 'f4', name: 'Oat cookie' }
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="lunch"
        picks={{
          ...picks,
          scores: new Map([
            ['food:f1', 1],
            ['food:f3', 4],
          ]),
        }}
        foods={[cookie, oats, bran]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    await userEvent.type(screen.getByLabelText(text.picker.search), 'oat')

    // Searching groups them (phase 15): the logged ones by use, then the rest by name.
    const names = (heading: string) => {
      const section = screen.getByRole('heading', { name: heading }).closest('section')
      if (!section) throw new Error(`no ${heading} list`)
      // The rows, not their add buttons.
      return within(section)
        .getAllByRole('button')
        .filter((button) => !button.getAttribute('aria-label')?.startsWith('Add '))
        .map((button) => button.textContent)
    }
    expect(names(text.picker.loggedBefore)).toEqual([
      expect.stringContaining('Oat bran'),
      expect.stringContaining('Oats'),
    ])
    expect(names(text.picker.yours)).toEqual([expect.stringContaining('Oat cookie')])
  })

  it('shows loading, then the empty state when nothing is saved', () => {
    const { rerender } = render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="lunch"
        picks={undefined}
        foods={undefined}
        recipes={undefined}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(strings.loading)).toBeInTheDocument()

    rerender(
      <LogPicker
        onMealChange={vi.fn()}
        meal="lunch"
        picks={{
          recent: [],
          mostUsed: [],
          byMeal: { breakfast: [], lunch: [], dinner: [], snacks: [] },
          scores: new Map(),
        }}
        foods={[]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(text.picker.empty)).toBeInTheDocument()
  })
})

// Holds the picker's meal as screens.tsx does, so a switch shows (phase 33).
const MealSwitchingPicker = ({
  onMealChange,
  roti,
}: {
  onMealChange: (meal: Meal) => void
  roti: FoodView
}) => {
  const [meal, setMeal] = useState<Meal>('lunch')
  return (
    <LogPicker
      meal={meal}
      onMealChange={(next) => {
        onMealChange(next)
        setMeal(next)
      }}
      picks={picks}
      foods={[oats, roti]}
      recipes={[chili]}
      builtIn={undefined}
      locale="en-US"
      units="metric"
      onPickBuiltIn={vi.fn()}
      onSearch={vi.fn()}
      onRetryBuiltIn={vi.fn()}
      onLookup={vi.fn()}
      onLogScanned={vi.fn()}
      onLogNew={vi.fn()}
      onLogPlate={vi.fn()}
      onQuickAdd={vi.fn()}
      onPick={vi.fn()}
      onClose={vi.fn()}
    />
  )
}

// Phase 15: a meal built up on the plate, then logged at once.
describe('LogPicker plate', () => {
  const roti: FoodView = { ...oats, id: 'f9', name: 'Roti', servingSize: 1, servingUnit: 'roti' }
  const renderPlate = (
    onLogPlate = vi.fn(async (): Promise<PlateOutcome> => ({ kind: 'logged' })),
  ) => {
    const onClose = vi.fn()
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="lunch"
        picks={{ recent: [], mostUsed: [], byMeal: emptyMeals, scores: new Map() }}
        foods={[oats, roti]}
        recipes={[chili]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={onLogPlate}
        onQuickAdd={vi.fn()}
        onPick={onPick}
        onClose={onClose}
      />,
    )
    const add = (name: string) =>
      userEvent.click(screen.getByRole('button', { name: text.plate.add(name) }))
    return { onLogPlate, onClose, onPick, add }
  }

  // Phase 26: the plate opens from its bar at the bottom of the sheet.
  const openPlate = async () => {
    await userEvent.click(screen.getByRole('button', { name: /^Plate, / }))
    return screen.getByRole('region', { name: text.plate.title })
  }

  // Phase 33: the title switches the meal without closing the sheet (decision 0079).
  it('switches the meal from its title, keeping the plate', async () => {
    const onMealChange = vi.fn()
    render(<MealSwitchingPicker onMealChange={onMealChange} roti={roti} />)
    await userEvent.click(screen.getByRole('button', { name: text.plate.add('Roti') }))
    const title = screen.getByRole('button', { name: text.addTo('Lunch') })
    expect(title).toHaveAccessibleDescription(text.picker.changeMeal)
    expect(screen.queryByRole('heading', { name: text.picker.usual.breakfast })).toBeNull()

    await userEvent.click(title)
    expect(screen.getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-current', 'true')
    expect(
      screen.getAllByRole('button', { name: /^(Breakfast|Lunch|Dinner|Snacks)$/ }),
    ).toHaveLength(4)
    await userEvent.click(screen.getByRole('button', { name: 'Breakfast' }))

    expect(onMealChange).toHaveBeenCalledWith('breakfast')
    expect(screen.getByRole('dialog', { name: text.addTo('Breakfast') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.addTo('Breakfast') })).toHaveFocus()
    // What breakfast usually holds now shows, and the plate is still there.
    expect(screen.getByRole('heading', { name: text.picker.usual.breakfast })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Plate, / })).toHaveAccessibleName(/^Plate, 1 item/)
  })

  it('shows a bar with the plate’s count and total, outside the list, with Log all', async () => {
    const { onLogPlate, add } = renderPlate()
    expect(screen.queryByRole('button', { name: /^Plate, / })).toBeNull()
    await add('Oats')
    await add('Roti')

    const open = screen.getByRole('button', { name: /^Plate, / })
    // 150 + 150 kcal; 5 + 5 g protein.
    expect(open).toHaveAccessibleName('Plate, 2 items 300 kcal · 10 g protein')
    const search = screen.getByLabelText(text.picker.search)
    const body = search.closest('.overflow-y-auto')
    expect(body?.contains(open)).toBe(false)
    expect(screen.queryByRole('region', { name: text.plate.title })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: text.plate.logAll }))
    expect(onLogPlate).toHaveBeenCalledOnce()
  })

  // Phase 32 (decision 0078): Foods is one tap from the picker, but not while leaving would
  // drop the plate without asking.
  it('links to Foods at the list’s foot, only while the plate is empty', async () => {
    const { add } = renderPlate()
    expect(screen.getByRole('link', { name: text.picker.manageFoods })).toHaveAttribute(
      'href',
      '#/log/foods',
    )
    await add('Oats')
    expect(screen.queryByRole('link', { name: text.picker.manageFoods })).toBeNull()
  })

  it('opens the plate as its own view, and goes back to the list', async () => {
    const { add } = renderPlate()
    await add('Oats')
    const plate = await openPlate()
    expect(plate).toHaveTextContent('Oats')
    expect(screen.queryByLabelText(text.picker.search)).toBeNull()
    // Log all stays one tap away in the plate view too.
    expect(screen.getByRole('button', { name: text.plate.logAll })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: text.label.back }))
    expect(screen.getByLabelText(text.picker.search)).toBeInTheDocument()
  })

  it('goes back to the plate after changing an amount, and hides the bar meanwhile', async () => {
    const { add } = renderPlate()
    await add('Oats')
    const plate = await openPlate()
    await userEvent.click(within(plate).getByRole('button', { name: text.plate.edit('Oats') }))
    expect(screen.queryByRole('button', { name: text.plate.logAll })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: text.plate.back }))
    expect(screen.getByRole('region', { name: text.plate.title })).toBeInTheDocument()
  })

  it('stays on the list when an emptied plate gets a new item', async () => {
    const { add } = renderPlate()
    await add('Oats')
    const plate = await openPlate()
    await userEvent.click(within(plate).getByRole('button', { name: text.plate.remove('Oats') }))
    await add('Roti')
    expect(screen.getByLabelText(text.picker.search)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: text.plate.title })).toBeNull()
  })

  // A panel holds what's being typed, which the bar's buttons would drop.
  it('hides the bar while a source panel is open', async () => {
    const { add } = renderPlate()
    await add('Oats')
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    expect(screen.queryByRole('button', { name: text.plate.logAll })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Plate, / })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: text.label.back }))
    expect(screen.getByRole('button', { name: text.plate.logAll })).toBeInTheDocument()
  })

  it('drops the question about the plate once the plate is empty', async () => {
    const { onClose, add } = renderPlate()
    await add('Oats')
    const plate = await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.picker.close }))
    expect(screen.getByText(text.plate.discardPrompt)).toBeInTheDocument()
    await userEvent.click(within(plate).getByRole('button', { name: text.plate.remove('Oats') }))
    expect(screen.queryByText(text.plate.discardPrompt)).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('moves focus to the sheet’s title when a view change takes the focused control away', async () => {
    const { add } = renderPlate()
    await add('Oats')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.label.back }))
    expect(
      screen.getByRole('heading', { level: 2, name: strings.log.addTo('Lunch') }),
    ).toHaveFocus()
  })

  it('goes back to the list once the last item is removed', async () => {
    const { add } = renderPlate()
    await add('Oats')
    const plate = await openPlate()
    await userEvent.click(within(plate).getByRole('button', { name: text.plate.remove('Oats') }))
    expect(screen.getByLabelText(text.picker.search)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Plate, / })).toBeNull()
  })

  it('builds a plate, changes an amount in grams, totals it, and logs it all', async () => {
    const { onLogPlate, onClose, add } = renderPlate()
    await add('Oats')
    await add('Roti')
    await add('Chili')
    const plate = await openPlate()

    // 150 g of a 40 g serving is 3.75 servings.
    await userEvent.click(within(plate).getByRole('button', { name: text.plate.edit('Oats') }))
    const grams = screen.getByLabelText(text.amount.amount('g'))
    await userEvent.clear(grams)
    await userEvent.type(grams, '150')
    await userEvent.click(screen.getByRole('button', { name: text.plate.update }))

    const updated = screen.getByRole('region', { name: text.plate.title })
    expect(updated).toHaveTextContent('150 g')
    // 562.5 + 150 + 500 kcal; 18.75 + 5 + 30 g protein.
    expect(updated).toHaveTextContent(text.plate.total('1,213 kcal · 53.8 g protein'))

    await userEvent.click(screen.getByRole('button', { name: text.plate.logAll }))
    expect(onLogPlate).toHaveBeenCalledWith([
      { kind: 'saved', source: { kind: 'food', id: 'f1' }, servings: 3.75 },
      { kind: 'saved', source: { kind: 'food', id: 'f9' }, servings: 1 },
      { kind: 'saved', source: { kind: 'recipe', id: 'r1' }, servings: 1 },
    ])
    expect(onClose).toHaveBeenCalled()
  })

  // Phase 16: half a serving of a 4-serving recipe is an eighth of each ingredient.
  it('swaps a recipe for its ingredients, scaled to the servings typed', async () => {
    const { onLogPlate, add } = renderPlate()
    await add('Chili')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.edit('Chili') }))
    const field = screen.getByLabelText(text.amount.servings)
    await userEvent.clear(field)
    await userEvent.type(field, '0.5')
    await userEvent.click(screen.getByRole('button', { name: text.plate.useIngredients }))

    const plate = screen.getByRole('region', { name: text.plate.title })
    expect(plate).not.toHaveTextContent('Chili')
    await userEvent.click(screen.getByRole('button', { name: text.plate.logAll }))
    expect(onLogPlate).toHaveBeenCalledWith([
      { kind: 'saved', source: { kind: 'food', id: 'f1' }, servings: 1 },
      { kind: 'saved', source: { kind: 'food', id: 'f9' }, servings: 0.25 },
    ])
  })

  it('keeps a recipe whose foods are all gone, and says why', async () => {
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="lunch"
        picks={{ recent: [], mostUsed: [], byMeal: emptyMeals, scores: new Map() }}
        foods={[]}
        recipes={[chili]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    // Chili's foods are Oats and Roti, and neither is loaded here.
    await userEvent.click(screen.getByRole('button', { name: text.plate.add('Chili') }))
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.edit('Chili') }))
    await userEvent.click(screen.getByRole('button', { name: text.plate.useIngredients }))

    expect(screen.getByLabelText(text.amount.servings)).toHaveAccessibleDescription(
      text.plate.noIngredients,
    )
  })

  it('says when the servings for the ingredients can’t be read', async () => {
    const { add } = renderPlate()
    await add('Chili')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.edit('Chili') }))
    await userEvent.clear(screen.getByLabelText(text.amount.servings))
    await userEvent.click(screen.getByRole('button', { name: text.plate.useIngredients }))

    expect(screen.getByLabelText(text.amount.servings)).toHaveAccessibleDescription(
      text.amount.error,
    )
  })

  it('offers the ingredients only for a recipe', async () => {
    const { add } = renderPlate()
    await add('Oats')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.edit('Oats') }))
    expect(screen.queryByRole('button', { name: text.plate.useIngredients })).toBeNull()
  })

  it('adds a tapped row to the plate while it has items, instead of logging it', async () => {
    const { onPick, add } = renderPlate()
    await add('Oats')
    await userEvent.click(screen.getByRole('button', { name: /^Roti/ }))

    expect(onPick).not.toHaveBeenCalled()
    expect(await openPlate()).toHaveTextContent('Roti')
  })

  it('removes an item', async () => {
    const { add } = renderPlate()
    await add('Oats')
    await add('Roti')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.remove('Oats') }))

    const plate = screen.getByRole('region', { name: text.plate.title })
    expect(plate).not.toHaveTextContent('Oats')
    expect(plate).toHaveTextContent('Roti')
  })

  it('asks before closing with a plate, and keeps it unless told to throw it away', async () => {
    const { onClose, add } = renderPlate()
    await add('Oats')
    await userEvent.click(screen.getByRole('button', { name: text.picker.close }))

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText(text.plate.discardPrompt)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: text.plate.keep }))
    expect(screen.queryByText(text.plate.discardPrompt)).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: text.picker.close }))
    await userEvent.click(screen.getByRole('button', { name: text.plate.discard }))
    expect(onClose).toHaveBeenCalled()
  })

  it('names the item that stopped the plate', async () => {
    const { add } = renderPlate(
      vi.fn(async (): Promise<PlateOutcome> => ({ kind: 'not_found', index: 1 })),
    )
    await add('Oats')
    await add('Roti')
    await userEvent.click(screen.getByRole('button', { name: text.plate.logAll }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.plate.missing('Roti'))
  })

  it('asks before closing even while an amount is being changed', async () => {
    const { onClose, add } = renderPlate()
    await add('Oats')
    await openPlate()
    await userEvent.click(screen.getByRole('button', { name: text.plate.edit('Oats') }))
    await userEvent.click(screen.getByRole('button', { name: text.picker.close }))

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText(text.plate.discardPrompt)).toBeInTheDocument()
  })

  it('stays open and says so when the plate fails to log', async () => {
    const { onClose, add } = renderPlate(
      vi.fn(async (): Promise<PlateOutcome> => ({ kind: 'failed' })),
    )
    await add('Oats')
    await userEvent.click(screen.getByRole('button', { name: text.plate.logAll }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.picker.failed)
    expect(onClose).not.toHaveBeenCalled()
  })
})

// Phase 16.
describe('LogPicker quick add', () => {
  const renderQuick = (onQuickAdd = vi.fn(async () => true)) => {
    const onClose = vi.fn()
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="dinner"
        picks={{ recent: [], mostUsed: [], byMeal: emptyMeals, scores: new Map() }}
        foods={[oats]}
        recipes={[]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPickBuiltIn={vi.fn()}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn()}
        onLogNew={vi.fn()}
        onLogPlate={vi.fn()}
        onQuickAdd={onQuickAdd}
        onPick={vi.fn()}
        onClose={onClose}
      />,
    )
    return { onQuickAdd, onClose }
  }

  it('logs a meal by its numbers, then closes', async () => {
    const { onQuickAdd, onClose } = renderQuick()
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    await userEvent.type(screen.getByLabelText(text.quickAdd.name), 'Restaurant thali')
    await userEvent.type(screen.getByLabelText(text.quickAdd.kcal), '850')
    await userEvent.type(screen.getByLabelText(text.quickAdd.protein), '30')
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.log }))

    expect(onQuickAdd).toHaveBeenCalledWith({
      name: 'Restaurant thali',
      kcal: 850,
      proteinG: 30,
      carbsG: null,
      fatG: null,
    })
    expect(onClose).toHaveBeenCalled()
  })

  // Phase 33: kcal with protein, carbs with fat, and "Optional" as a hint, not in the label.
  it('pairs the fields, and logs carbs and fat when given', async () => {
    const { onQuickAdd } = renderQuick()
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    // Two fields are a pair when the smallest element holding both holds no other field.
    const field = (label: string) => screen.getByLabelText(label)
    const pair = (a: string, b: string) => {
      let node = field(a).parentElement
      while (node && !node.contains(field(b))) node = node.parentElement
      return node
    }
    const kcalProtein = pair(text.quickAdd.kcal, text.quickAdd.protein)
    const carbsFat = pair(text.quickAdd.carbs, text.quickAdd.fat)
    expect(kcalProtein).not.toBeNull()
    expect(carbsFat).not.toBeNull()
    expect(kcalProtein).not.toContainElement(field(text.quickAdd.name))
    expect(kcalProtein).not.toContainElement(field(text.quickAdd.carbs))
    expect(carbsFat).not.toContainElement(field(text.quickAdd.protein))
    expect(screen.getByLabelText(text.quickAdd.carbs)).toHaveAccessibleDescription(
      text.quickAdd.optional,
    )
    expect(screen.getByLabelText(text.quickAdd.fat)).toHaveAccessibleDescription(
      text.quickAdd.optional,
    )
    expect(screen.getByLabelText(text.quickAdd.kcal)).not.toHaveAccessibleDescription()

    await userEvent.type(screen.getByLabelText(text.quickAdd.name), 'Paneer wrap')
    await userEvent.type(screen.getByLabelText(text.quickAdd.kcal), '540')
    await userEvent.type(screen.getByLabelText(text.quickAdd.protein), '24.5')
    await userEvent.type(screen.getByLabelText(text.quickAdd.carbs), '48')
    await userEvent.type(screen.getByLabelText(text.quickAdd.fat), '26.25')
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.log }))

    expect(onQuickAdd).toHaveBeenCalledWith({
      name: 'Paneer wrap',
      kcal: 540,
      proteinG: 24.5,
      carbsG: 48,
      fatG: 26.25,
    })
  })

  it('names the fields to fix, and logs nothing', async () => {
    const { onQuickAdd } = renderQuick()
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    await userEvent.type(screen.getByLabelText(text.quickAdd.kcal), '20000')
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.log }))

    expect(onQuickAdd).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.quickAdd.name)).toHaveAccessibleDescription(
      text.quickAdd.errors.name,
    )
    expect(screen.getByLabelText(text.quickAdd.kcal)).toHaveAccessibleDescription(
      text.quickAdd.errors.kcal,
    )
  })

  it('stays open and says so when it fails to log', async () => {
    const { onClose } = renderQuick(vi.fn(async () => false))
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.open }))
    await userEvent.type(screen.getByLabelText(text.quickAdd.name), 'Thali')
    await userEvent.type(screen.getByLabelText(text.quickAdd.kcal), '850')
    await userEvent.type(screen.getByLabelText(text.quickAdd.protein), '30')
    await userEvent.click(screen.getByRole('button', { name: text.quickAdd.log }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.picker.failed)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('EntryDialog', () => {
  it('saves parsed servings, rejects bad ones, and removes', async () => {
    const onSave = vi.fn(async () => true)
    const onRemove = vi.fn(async () => {})
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={onRemove}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)
    expect(field).toHaveValue('2')

    await userEvent.clear(field)
    await userEvent.type(field, '0')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(strings.recipes.errors.itemServings)

    await userEvent.clear(field)
    await userEvent.type(field, '1,5')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(1.5)

    await userEvent.click(screen.getByRole('button', { name: text.entry.remove }))
    expect(onRemove).toHaveBeenCalled()
  })

  // Phase 14: 70 g of a 100 g serving is 0.7 servings.
  it('edits a weighed entry in grams or servings, with a preview', async () => {
    const onSave = vi.fn(async () => true)
    const chicken = entry({
      name: 'Chicken breast',
      servings: 1,
      serving: { size: 100, unit: 'g' },
      portion: { amount: 100, unit: 'g' },
      perServing: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 },
    })
    render(
      <EntryDialog
        entry={chicken}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const grams = screen.getByLabelText(text.amount.amount('g'))
    expect(grams).toHaveValue('100')
    expect(grams).toHaveAccessibleDescription(text.amount.perServing('100 g'))

    await userEvent.clear(grams)
    await userEvent.type(grams, '70')
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('116 kcal · 21.7 g protein')
    expect(status).toHaveTextContent('0 g carbs · 2.5 g fat')

    const unit = screen.getByRole('group', { name: text.amount.unit })
    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.servingsUnit }))
    const servings = screen.getByLabelText(text.amount.servings)
    expect(servings).toHaveValue('0.7')
    await userEvent.clear(servings)
    await userEvent.type(servings, '1.5')
    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.units.g }))
    expect(screen.getByLabelText(text.amount.amount('g'))).toHaveValue('150')

    await userEvent.clear(screen.getByLabelText(text.amount.amount('g')))
    await userEvent.type(screen.getByLabelText(text.amount.amount('g')), '70')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(0.7)
  })

  // Phase 26: what's left today after the amount; the budget comes without the entry's own.
  it('previews what’s left today after the amount typed', () => {
    // 2 servings: 300 kcal and 10 g protein, on a day with 1,200 kcal and 80 g without it.
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        budget={{ eaten: { kcal: 1200, proteinG: 80 }, targets: { kcal: 2000, proteinG: 140 } }}
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    // Unchanged, it leaves what's left now: 500 kcal and 50 g.
    expect(screen.getByRole('status')).toHaveTextContent(
      text.amount.leftAfter(
        strings.log.summary.kcalLeft('500 kcal'),
        text.amount.proteinLeft('50 g'),
      ),
    )
  })

  it('starts a counted entry in servings, as its row shows it', () => {
    render(
      <EntryDialog
        entry={entry({
          servings: 3,
          serving: { size: 1, unit: 'medium (118 g)' },
          portion: { amount: 118, unit: 'g' },
        })}
        locale="en-US"
        units="metric"
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByLabelText(text.amount.servings)).toHaveValue('3')
    expect(screen.getByRole('radio', { name: text.amount.units.g })).not.toBeChecked()
  })

  it('offers ml or fl oz for an entry measured by volume, never g or oz', async () => {
    const onSave = vi.fn(async () => true)
    const milk = entry({
      name: 'Milk',
      servings: 1,
      serving: { size: 100, unit: 'ml' },
      portion: { amount: 100, unit: 'ml' },
      perServing: { kcal: 64, proteinG: 3.3, carbsG: 4.8, fatG: 3.6 },
    })
    render(
      <EntryDialog
        entry={milk}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const unit = screen.getByRole('group', { name: text.amount.unit })
    expect(within(unit).getByRole('radio', { name: text.amount.units.ml })).toBeChecked()
    expect(within(unit).queryByRole('radio', { name: text.amount.units.g })).toBeNull()
    expect(within(unit).queryByRole('radio', { name: text.amount.units.oz })).toBeNull()

    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.units['fl oz'] }))
    const floz = screen.getByLabelText(text.amount.amount(text.amount.units['fl oz']))
    expect(floz).toHaveValue('3.38')
    await userEvent.clear(floz)
    await userEvent.type(floz, '8')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    // 8 fl oz is 236.6 ml: the same servings as typing the ml.
    expect(onSave).toHaveBeenCalledWith(2.37)
  })

  // 200 servings of 27 g carbs is 5400 g; 400 is 10800 g, past the 10000 g an entry holds.
  it('refuses servings whose totals are past what an entry holds', async () => {
    const onSave = vi.fn(async () => true)
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)

    await userEvent.clear(field)
    await userEvent.type(field, '400')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(text.amount.tooLarge)

    await userEvent.clear(field)
    await userEvent.type(field, '200')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(200)
  })

  it('says an entry whose one serving is past the limits can only be removed', async () => {
    const onSave = vi.fn(async () => true)
    const huge = entry({ perServing: { kcal: 150_000, proteinG: 5, carbsG: 27, fatG: 2.5 } })
    render(
      <EntryDialog
        entry={huge}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)

    await userEvent.clear(field)
    await userEvent.type(field, '0.5')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))

    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(text.amount.cannotKeep)
  })

  it('refuses a one-tap recipe whose serving is past what an entry holds', async () => {
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={picks}
        foods={[oats]}
        recipes={[
          { ...chili, perServing: { kcal: 150_000, proteinG: 1, carbsG: null, fatG: null } },
        ]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPick={onPick}
        onPickBuiltIn={vi.fn(async () => true)}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn(async () => true)}
        onLogNew={vi.fn(async () => true)}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Chili')
    await userEvent.click(screen.getByRole('button', { name: /^Chili/ }))

    expect(onPick).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(text.amount.tooLarge)
  })

  it('offers servings only for an entry without a weight', () => {
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByLabelText(/^Amount/)).toBeNull()
    expect(screen.queryByRole('group', { name: text.amount.unit })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('300 kcal · 10 g protein')
  })
})

describe('EntryDialog with a missing entry', () => {
  it('says the save failed instead of closing', async () => {
    const onClose = vi.fn()
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={async () => false}
        onRemove={vi.fn()}
        onClose={onClose}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.entry.failed)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('CopyDialog', () => {
  const renderCopy = (
    count: number | undefined,
    onCopy = vi.fn(async () => count ?? 0),
    problem: string | null = null,
  ) => {
    render(
      <CopyDialog
        into="lunch"
        date="2026-11-20"
        meal="lunch"
        onDateChange={vi.fn()}
        onMealChange={vi.fn()}
        count={count}
        problem={problem}
        locale="en-US"
        onCopy={onCopy}
        onClose={vi.fn()}
      />,
    )
    return onCopy
  }

  it('says how many entries it will copy, then copies them', async () => {
    const onCopy = renderCopy(3)
    expect(screen.getByText(text.copy.count('3', false))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: text.copy.copy }))

    expect(onCopy).toHaveBeenCalledWith({ date: '2026-11-20', meal: 'lunch' })
  })

  it('explains why the chosen day and meal can’t be copied, and disables Copy', () => {
    renderCopy(3, undefined, text.copy.sameMeal)
    expect(screen.getByText(text.copy.sameMeal)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
  })

  it('says so when the meal emptied before the copy ran', async () => {
    renderCopy(
      2,
      vi.fn(async () => 0),
    )

    await userEvent.click(screen.getByRole('button', { name: text.copy.copy }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.copy.none)
  })

  it('disables Copy when the meal is empty', () => {
    renderCopy(0)
    expect(screen.getByText(text.copy.none)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
  })
})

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

describe('ToDialog', () => {
  it('moves to the chosen day and meal', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn(async () => true)
    const onClose = vi.fn()
    render(
      <ToDialog
        action="move"
        count={3}
        date="2026-11-21"
        meal="breakfast"
        from={[{ date: '2026-11-21', meal: 'breakfast' }]}
        locale="en-GB"
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    )
    expect(screen.getByRole('dialog', { name: text.to.moveTitle('3', false) })).toBeInTheDocument()
    await user.clear(screen.getByLabelText(text.to.date))
    await user.type(screen.getByLabelText(text.to.date), '2026-11-22')
    await user.selectOptions(screen.getByLabelText(text.to.meal), 'dinner')
    await user.click(screen.getByRole('button', { name: text.to.move }))
    expect(onSubmit).toHaveBeenCalledWith({ date: '2026-11-22', meal: 'dinner' })
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps the dialog open and says why when an entry is gone', async () => {
    const user = userEvent.setup()
    render(
      <ToDialog
        action="copy"
        count={1}
        date="2026-11-21"
        meal="lunch"
        from={[{ date: '2026-11-21', meal: 'lunch' }]}
        locale="en-GB"
        onSubmit={vi.fn(async () => false)}
        onClose={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: text.to.copy }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.selectionChanged)
  })
})

describe('ToDialog moving in place', () => {
  it('refuses to move entries into the meal they’re all in', async () => {
    const user = userEvent.setup()
    render(
      <ToDialog
        action="move"
        count={2}
        date="2026-11-21"
        meal="breakfast"
        from={[
          { date: '2026-11-21', meal: 'breakfast' },
          { date: '2026-11-21', meal: 'breakfast' },
        ]}
        locale="en-GB"
        onSubmit={vi.fn(async () => true)}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: text.to.move })).toBeDisabled()
    expect(screen.getByText(text.to.alreadyThere)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(text.to.meal), 'lunch')
    expect(screen.getByRole('button', { name: text.to.move })).toBeEnabled()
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

describe('RecipeDialog', () => {
  it('names the recipe and opens it once made', async () => {
    const user = userEvent.setup()
    const onMake = vi.fn(async () => ({ ok: true, recipeId: 'r9' }) as const)
    const onMade = vi.fn()
    render(<RecipeDialog onMake={onMake} onMade={onMade} onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(screen.getByLabelText(text.recipe.name)).toHaveAccessibleDescription(
      strings.recipes.errors.name,
    )
    expect(onMake).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(text.recipe.name), 'Morning oats')
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(onMake).toHaveBeenCalledWith({ name: 'Morning oats', servings: 1 })
    expect(onMade).toHaveBeenCalledWith('r9')
  })

  it('says when a food adds up past the servings limit', async () => {
    const user = userEvent.setup()
    render(
      <RecipeDialog
        onMake={vi.fn(async () => ({ ok: false, reason: 'too_large' }) as const)}
        onMade={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    await user.type(screen.getByLabelText(text.recipe.name), 'Big batch')
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.recipe.tooLarge)
  })
})

describe('CopyDayDialog', () => {
  it('copies the chosen day, or says why it can’t', async () => {
    const user = userEvent.setup()
    const onCopy = vi.fn(async () => 4)
    const onClose = vi.fn()
    const { rerender } = render(
      <CopyDayDialog
        from="2026-11-20"
        into="2026-11-21"
        onFromChange={vi.fn()}
        count={4}
        problem={null}
        locale="en-GB"
        onCopy={onCopy}
        onClose={onClose}
      />,
    )
    expect(screen.getByText(text.copyDayCount('4', false))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: text.copy.copy }))
    expect(onCopy).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()

    rerender(
      <CopyDayDialog
        from="2026-11-21"
        into="2026-11-21"
        onFromChange={vi.fn()}
        count={4}
        problem={text.copyDaySame}
        locale="en-GB"
        onCopy={onCopy}
        onClose={onClose}
      />,
    )
    expect(screen.getByText(text.copyDaySame)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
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
