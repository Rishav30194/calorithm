import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { FoodView } from '@/data/foods'
import type { PlateOutcome } from '@/data/logHooks'
import type { Meal } from '@/domain/nutrition'
import { strings } from '@/strings'
import { LogPicker } from './LogPicker'
import { chili, emptyMeals, oats, picks } from './testing'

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
