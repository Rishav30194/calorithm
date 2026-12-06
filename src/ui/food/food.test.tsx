import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { FoodView, RecipeDetail } from '@/data/foods'
import { strings } from '@/strings'

import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { CatalogList } from './CatalogList'
import { FoodEditor } from './FoodEditor'
import { RecipeEditor } from './RecipeEditor'
import { foodRowDetail, recipeRowDetail } from './rows'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const oats: FoodView = {
  id: 'f1',
  name: 'Oats',
  servingSize: 40,
  servingUnit: 'g',
  kcal: 150,
  proteinG: 5,
  carbsG: 27,
  fatG: 2.5,
  catalogId: null,
  barcode: null,
  archived: false,
}
const milk: FoodView = {
  ...oats,
  id: 'f2',
  name: 'Milk',
  kcal: 65,
  proteinG: 3.4,
  carbsG: 4.8,
  fatG: 3.6,
}
const butter: FoodView = { ...oats, id: 'f3', name: 'Butter', archived: true }

const text = strings.foods.editor

describe('FoodEditor', () => {
  it('credits Open Food Facts on a food saved from there (decision 0029)', () => {
    render(
      <FoodEditor
        food={{ ...oats, catalogId: 'openfoodfacts', barcode: '3017620422003' }}
        locale="en-US"
        onSave={vi.fn()}
        onSetArchived={vi.fn()}
      />,
    )
    expect(screen.getByText(text.fromOpenFoodFacts)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: strings.openFoodFacts.credit })).toBeInTheDocument()
    expect(screen.queryByText(text.fromBuiltIn)).toBeNull()
    // The g or ml choice is only for checking a scan before saving (phase 21).
    expect(screen.queryByRole('group', { name: text.measuredBy })).toBeNull()
  })

  it('saves the parsed food', async () => {
    const onSave = vi.fn(async () => true)
    render(<FoodEditor food={null} locale="en-US" onSave={onSave} onSetArchived={vi.fn()} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(text.name), 'Greek yogurt')
    await user.type(screen.getByLabelText(text.servingSize), '170')
    await user.type(screen.getByLabelText(text.servingUnit), 'g')
    await user.type(screen.getByLabelText(text.kcal), '100')
    await user.type(screen.getByLabelText(text.proteinG), '17')
    await user.type(screen.getByLabelText(text.carbsG), '6')
    await user.type(screen.getByLabelText(text.fatG), '0')
    await user.click(screen.getByRole('button', { name: text.save }))

    expect(onSave).toHaveBeenCalledWith({
      name: 'Greek yogurt',
      servingSize: 170,
      servingUnit: 'g',
      kcal: 100,
      proteinG: 17,
      carbsG: 6,
      fatG: 0,
    })
  })

  it('asks for carbs and fat on a food saved before they existed', async () => {
    const onSave = vi.fn(async () => true)
    render(
      <FoodEditor
        food={{ ...oats, carbsG: null, fatG: null }}
        locale="en-US"
        onSave={onSave}
        onSetArchived={vi.fn()}
      />,
    )
    const user = userEvent.setup()
    expect(screen.getByLabelText(text.carbsG)).toHaveValue('')
    expect(screen.getByLabelText(text.fatG)).toHaveValue('')

    await user.click(screen.getByRole('button', { name: text.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.carbsG)).toHaveFocus()

    await user.type(screen.getByLabelText(text.carbsG), '27')
    await user.type(screen.getByLabelText(text.fatG), '2.5')
    await user.click(screen.getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ carbsG: 27, fatG: 2.5 }))
  })

  it('shows each field’s error and focuses the first bad field', async () => {
    const onSave = vi.fn(async () => true)
    render(<FoodEditor food={null} locale="en-US" onSave={onSave} onSetArchived={vi.fn()} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(text.name), 'Oats')
    await user.click(screen.getByRole('button', { name: text.save }))

    expect(onSave).not.toHaveBeenCalled()
    const size = screen.getByLabelText(text.servingSize)
    expect(size).toHaveFocus()
    expect(size).toHaveAccessibleDescription(strings.foods.errors.servingSize)
    expect(screen.getByLabelText(text.name)).not.toHaveAttribute('aria-invalid')
  })

  it('shows a failed save', async () => {
    render(
      <FoodEditor food={oats} locale="en-US" onSave={async () => false} onSetArchived={vi.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: text.save }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.saveFailed)
  })

  it('prefills an existing food and archives or restores it', async () => {
    const onSetArchived = vi.fn(async () => {})
    const { rerender } = render(
      <FoodEditor food={oats} locale="de-DE" onSave={vi.fn()} onSetArchived={onSetArchived} />,
    )
    expect(screen.getByLabelText(text.name)).toHaveValue('Oats')

    await userEvent.click(screen.getByRole('button', { name: text.archive }))
    expect(onSetArchived).toHaveBeenCalledWith(true)

    rerender(
      <FoodEditor
        food={{ ...oats, archived: true, proteinG: 5.5 }}
        locale="de-DE"
        onSave={vi.fn()}
        onSetArchived={onSetArchived}
      />,
    )
    expect(screen.getByText(text.archivedNote)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: text.restore }))
    expect(onSetArchived).toHaveBeenLastCalledWith(false)
  })
})

describe('archiving', () => {
  it('disables the button while it runs and reports a failure', async () => {
    let reject: (error: Error) => void = () => {}
    const onSetArchived = vi.fn(
      () =>
        new Promise<void>((_, fail) => {
          reject = fail
        }),
    )
    render(<FoodEditor food={oats} locale="en-US" onSave={vi.fn()} onSetArchived={onSetArchived} />)

    await userEvent.click(screen.getByRole('button', { name: text.archive }))
    expect(screen.getByRole('button', { name: text.archive })).toBeDisabled()

    reject(new Error('quota'))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.archiveFailed)
    expect(screen.getByRole('button', { name: text.archive })).toBeEnabled()
  })
})

const noBuiltIn = () => ({
  state: undefined,
  onSearch: vi.fn(),
  onRetry: vi.fn(),
  onCopy: vi.fn(async () => oats),
})

const onion = {
  id: 'onion',
  name: 'Onion',
  aliases: ['pyaz'],
  category: 'vegetables',
  servingSize: 100,
  servingUnit: 'g',
  kcal: 40,
  proteinG: 1.1,
  carbsG: 9.3,
  fatG: 0.1,
  source: { dataset: 'SR Legacy', fdcId: 170000 },
}

describe('RecipeEditor', () => {
  const recipeText = strings.recipes.editor

  // Phase 14: groceries go into a recipe without being saved as foods first.
  it('adds a built-in food as an ingredient, copying it into your foods', async () => {
    const onionFood: FoodView = {
      ...oats,
      id: 'f-onion',
      name: 'Onion',
      kcal: 40,
      catalogId: 'onion',
    }
    const builtIn = { ...noBuiltIn(), state: [onion], onCopy: vi.fn(async () => onionFood) }
    render(
      <RecipeEditor
        recipe={null}
        foods={[oats]}
        locale="en-US"
        onSave={vi.fn()}
        onSetArchived={vi.fn()}
        builtIn={builtIn}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: recipeText.addIngredient }))
    const picker = screen.getByRole('dialog', { name: strings.recipes.picker.title })
    await userEvent.type(within(picker).getByLabelText(strings.recipes.picker.search), 'pyaz')
    expect(builtIn.onSearch).toHaveBeenCalled()
    await userEvent.click(within(picker).getByRole('button', { name: /Onion/ }))
    expect(builtIn.onCopy).toHaveBeenCalledWith(onion)

    // Named and counted at once, before your foods list has the copy.
    expect(screen.getByLabelText('Servings of Onion')).toHaveValue('1')
    expect(screen.getByText(recipeText.totals).parentElement).toHaveTextContent('40 kcal')
  })

  it('says when nothing matches, neither your foods nor the built-in ones', async () => {
    render(
      <RecipeEditor
        recipe={null}
        foods={[oats]}
        locale="en-US"
        onSave={vi.fn()}
        onSetArchived={vi.fn()}
        builtIn={{ ...noBuiltIn(), state: [onion] }}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: recipeText.addIngredient }))
    const picker = screen.getByRole('dialog', { name: strings.recipes.picker.title })
    await userEvent.type(within(picker).getByLabelText(strings.recipes.picker.search), 'xyzzy')
    expect(within(picker).getByText(strings.recipes.picker.noMatch)).toBeInTheDocument()
  })

  const renderNew = (onSave = vi.fn(async () => true)) => {
    render(
      <RecipeEditor
        recipe={null}
        foods={[oats, milk, butter]}
        locale="en-US"
        onSave={onSave}
        onSetArchived={vi.fn()}
        builtIn={noBuiltIn()}
      />,
    )
    return onSave
  }

  const addIngredient = async (name: string) => {
    await userEvent.click(screen.getByRole('button', { name: recipeText.addIngredient }))
    const picker = screen.getByRole('dialog', { name: strings.recipes.picker.title })
    await userEvent.click(within(picker).getByRole('button', { name: new RegExp(`^${name}`) }))
  }

  it('builds a recipe from picked foods and shows live totals', async () => {
    const onSave = renderNew()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(recipeText.name), 'Porridge')
    await user.type(screen.getByLabelText(recipeText.servings), '4')
    await addIngredient('Oats')
    await addIngredient('Milk')
    const oatsServings = screen.getByLabelText(recipeText.ingredientServings('Oats'))
    // Phase 29: the serving, kcal, and protein, as the picker's rows; carbs and fat stay in
    // the totals, so the hint fits on one line at 360 pixels.
    expect(oatsServings).toHaveAccessibleDescription('40 g · 150 kcal · 5 g protein')
    await user.clear(oatsServings)
    await user.type(oatsServings, '2')

    // 150 × 2 + 65 = 365 kcal; 5 × 2 + 3.4 = 13.4 g.
    expect(screen.getByText(recipeText.totals).nextElementSibling).toHaveTextContent(
      strings.macros('365 kcal', '13.4 g', '58.8 g', '8.6 g'),
    )
    expect(screen.getByText(recipeText.perServing).nextElementSibling).toHaveTextContent(
      strings.macros('91 kcal', '3.4 g', '14.7 g', '2.2 g'),
    )

    await user.click(screen.getByRole('button', { name: recipeText.save }))
    expect(onSave).toHaveBeenCalledWith({
      name: 'Porridge',
      servings: 4,
      items: [
        { foodId: 'f1', servings: 2 },
        { foodId: 'f2', servings: 1 },
      ],
    })
  })

  it('offers only foods not archived and not already in the recipe', async () => {
    renderNew()
    await addIngredient('Oats')

    await userEvent.click(screen.getByRole('button', { name: recipeText.addIngredient }))
    const picker = screen.getByRole('dialog', { name: strings.recipes.picker.title })
    const names = within(picker)
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(names.some((name) => name?.startsWith('Milk'))).toBe(true)
    expect(names.some((name) => name?.startsWith('Oats'))).toBe(false)
    expect(names.some((name) => name?.startsWith('Butter'))).toBe(false)
  })

  it('removes an ingredient and asks for at least one', async () => {
    const onSave = renderNew()
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(recipeText.name), 'Nothing')
    await user.type(screen.getByLabelText(recipeText.servings), '1')
    await addIngredient('Oats')

    await user.click(screen.getByRole('button', { name: recipeText.remove('Oats') }))
    await user.click(screen.getByRole('button', { name: recipeText.save }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(strings.recipes.errors.items)
    expect(screen.getByRole('button', { name: recipeText.addIngredient })).toHaveFocus()
  })

  it('lists an existing recipe’s ingredients by name', () => {
    const recipe: RecipeDetail = {
      id: 'r1',
      name: 'Mix',
      servings: 1,
      archived: false,
      totals: { kcal: 0, proteinG: 0, carbsG: null, fatG: null },
      perServing: { kcal: 0, proteinG: 0, carbsG: null, fatG: null },
      ingredients: [{ foodId: 'f1', servings: 1 }],
      items: [
        {
          foodId: 'f1',
          name: 'Oats',
          servingSize: 40,
          servingUnit: 'g',
          servings: 1,
          perServing: { kcal: 150, proteinG: 5, carbsG: null, fatG: null },
        },
        {
          foodId: 'f2',
          name: 'Milk',
          servingSize: 40,
          servingUnit: 'g',
          servings: 1,
          perServing: { kcal: 65, proteinG: 3.4, carbsG: null, fatG: null },
        },
      ],
    }
    render(
      <RecipeEditor
        recipe={recipe}
        foods={[oats, milk]}
        locale="en-US"
        onSave={vi.fn()}
        onSetArchived={vi.fn()}
        builtIn={noBuiltIn()}
      />,
    )

    const order = screen
      .getAllByLabelText(/^Servings of /)
      .map((field) => (field instanceof HTMLInputElement ? field.labels?.[0]?.textContent : null))
    expect(order).toEqual([
      recipeText.ingredientServings('Milk'),
      recipeText.ingredientServings('Oats'),
    ])
  })
})

describe('CatalogList', () => {
  const items = [
    { id: 'a', name: 'Oats', archived: false, detail: '40 g', href: '#/log/foods/a' },
    { id: 'b', name: 'Butter', archived: true, detail: '10 g', href: '#/log/foods/b' },
  ]
  const props = { text: strings.foods }
  const list = strings.foods

  it('shows active rows, or archived ones when chosen, without a tag on each', async () => {
    render(<CatalogList {...props} items={items} />)
    expect(screen.getByRole('radio', { name: list.active })).toBeChecked()
    expect(screen.getByRole('link', { name: /^Oats/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Butter/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: list.archived }))
    expect(screen.getByRole('link', { name: /^Butter/ })).toHaveTextContent('Butter10 g')
    expect(screen.queryByRole('link', { name: /^Oats/ })).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText(strings.foods.search), 'zz')
    expect(screen.getByText(strings.foods.noMatch)).toBeInTheDocument()
  })

  it('puts the search first', () => {
    render(<CatalogList {...props} items={items} />)
    const search = screen.getByLabelText(strings.foods.search)
    const filter = screen.getByRole('group', { name: list.filter })
    expect(search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('says so when nothing is archived', async () => {
    render(<CatalogList {...props} items={items.filter((item) => !item.archived)} />)
    await userEvent.click(screen.getByRole('radio', { name: list.archived }))
    expect(screen.getByText(strings.foods.noneArchived)).toBeInTheDocument()
    expect(screen.queryByText(strings.foods.noMatch)).not.toBeInTheDocument()
  })

  it('says so when everything is archived', () => {
    render(<CatalogList {...props} items={items.filter((item) => item.archived)} />)
    expect(screen.getByText(strings.foods.allArchived)).toBeInTheDocument()
    expect(screen.queryByText(strings.foods.noMatch)).not.toBeInTheDocument()
  })

  it('points to archived matches from Active, and the extra matches count them', async () => {
    const extra = vi.fn((_query: string, own: number) => <p>{`own matches: ${own}`}</p>)
    render(<CatalogList {...props} items={items} extra={extra} />)
    await userEvent.type(screen.getByLabelText(strings.foods.search), 'butt')
    expect(screen.getByText(strings.foods.archivedMatch)).toBeInTheDocument()
    // So the built-in matches don't also say nothing matches.
    expect(screen.getByText('own matches: 1')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: list.archived }))
    expect(screen.queryByText(strings.foods.archivedMatch)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Butter/ })).toBeInTheDocument()
  })

  it('leaves a search with nothing active to the extra matches, so one message shows', async () => {
    render(
      <CatalogList
        {...props}
        items={items.filter((item) => item.archived)}
        extra={() => <p>built-in matches</p>}
      />,
    )
    expect(screen.getByText(strings.foods.allArchived)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(strings.foods.search), 'zz')
    expect(screen.queryByText(strings.foods.allArchived)).not.toBeInTheDocument()
    expect(screen.queryByText(strings.foods.noMatch)).not.toBeInTheDocument()
    expect(screen.getByText('built-in matches')).toBeInTheDocument()
  })

  it('shows the extra matches under Active only', async () => {
    render(<CatalogList {...props} items={items} extra={() => <p>built-in matches</p>} />)
    expect(screen.getByText('built-in matches')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: list.archived }))
    expect(screen.queryByText('built-in matches')).not.toBeInTheDocument()
  })

  it('shows the empty state below the search when built-in foods can be searched', () => {
    render(<CatalogList {...props} items={[]} extra={() => null} />)
    const search = screen.getByLabelText(strings.foods.search)
    const empty = screen.getByText(strings.foods.empty)
    expect(search.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // With nothing of your own, there's nothing archived to choose.
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('shows the empty state', () => {
    render(<CatalogList {...props} items={[]} />)
    expect(screen.getByText(strings.foods.empty)).toBeInTheDocument()
    // Add food sits in the shell's header on this screen; Shell.test.tsx checks it there.
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})

// Phase 27: a list row is the name, then the serving, kcal, and protein, as the picker words it.
describe('list rows', () => {
  it('words a food by its own serving', () => {
    expect(foodRowDetail(oats, 'en-US')).toBe('40 g · 150 kcal · 5 g protein')
    expect(foodRowDetail({ ...oats, servingSize: 1, servingUnit: 'medium' }, 'en-US')).toBe(
      '1 medium · 150 kcal · 5 g protein',
    )
  })

  it('words a recipe per serving', () => {
    const chili = { kcal: 500, proteinG: 30.5, carbsG: null, fatG: null }
    expect(recipeRowDetail(chili, 'en-US')).toBe('1 serving · 500 kcal · 30.5 g protein')
    expect(recipeRowDetail(chili, 'de-DE')).toBe('1 serving · 500 kcal · 30,5 g protein')
  })
})

// A screen whose query fails until the test says otherwise.
const flaky = { fail: true }
const Flaky = () => {
  if (flaky.fail) throw new Error('query failed')
  return <p>loaded</p>
}

describe('ScreenErrorBoundary', () => {
  it('shows an error with a retry that renders the screen again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    flaky.fail = true
    render(
      <ScreenErrorBoundary>
        <Flaky />
      </ScreenErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(strings.screenError.title)

    flaky.fail = false
    await userEvent.click(screen.getByRole('button', { name: strings.screenError.retry }))

    expect(screen.getByText('loaded')).toBeInTheDocument()
    vi.restoreAllMocks()
  })

  it('calls onRetry, so a failed lazy load can be attempted again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    flaky.fail = true
    const onRetry = vi.fn(() => {
      flaky.fail = false
    })
    render(
      <ScreenErrorBoundary onRetry={onRetry}>
        <Flaky />
      </ScreenErrorBoundary>,
    )

    await userEvent.click(screen.getByRole('button', { name: strings.screenError.retry }))

    expect(onRetry).toHaveBeenCalledOnce()
    expect(screen.getByText('loaded')).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
