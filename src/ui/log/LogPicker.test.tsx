import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { FoodView } from '@/data/foods'
import type { CatalogState } from '@/data/logHooks'
import { strings } from '@/strings'
import { LogPicker } from './LogPicker'
import { butter, chili, emptyMeals, oats, picks } from './testing'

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
