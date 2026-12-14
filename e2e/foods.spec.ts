import { expect, type Page, test } from '@playwright/test'

import { removeBuiltInCopies, serverBarcodeOf } from './database'
import { expectNoAxeViolations, openSettingsSection, seedUser, signIn } from './helpers'

// Rows stay in the local database between runs, so every name is unique to its test run.
const unique = (name: string) =>
  `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// Phase 32: Foods and Recipes sit in Settings' Library group (decision 0078).
const openList = (page: Page, list: 'Foods' | 'Recipes') => openSettingsSection(page, list)

const addFood = async (
  page: Page,
  food: {
    name: string
    size: string
    unit: string
    kcal: string
    protein: string
    carbs: string
    fat: string
  },
) => {
  await openList(page, 'Foods')
  await page.getByRole('link', { name: 'Add food' }).click()
  await page.getByLabel('Name').fill(food.name)
  await page.getByLabel('Serving size').fill(food.size)
  await page.getByLabel('Serving unit').fill(food.unit)
  await page.getByLabel('kcal', { exact: true }).fill(food.kcal)
  await page.getByLabel('Protein (g)').fill(food.protein)
  await page.getByLabel('Carbs (g)').fill(food.carbs)
  await page.getByLabel('Fat (g)').fill(food.fat)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
}

const search = (page: Page, label: string, text: string) => page.getByLabel(label).fill(text)

// A far-future day of its own, as the log tests use, so other runs' entries don't count.
const randomDay = (): string =>
  new Date(Date.UTC(2090, 0, 1) + Math.floor(Math.random() * 3_600) * 86_400_000)
    .toISOString()
    .slice(0, 10)

test('a food can be created, edited, archived, and restored', async ({ page }) => {
  const name = unique('Oats')
  await signIn(page)
  await addFood(page, {
    name,
    size: '40',
    unit: 'g',
    kcal: '150',
    protein: '5',
    carbs: '27',
    fat: '2.5',
  })

  await search(page, 'Search foods', name)
  const row = page.getByRole('link', { name: new RegExp(`^${name}`) })
  // A row shows the serving, kcal, and protein (phase 27); carbs and fat are in the editor.
  await expect(row).toContainText('40 g · 150 kcal · 5 g protein')

  await row.click()
  await expect(page.getByLabel('Carbs (g)')).toHaveValue('27')
  await expect(page.getByLabel('Fat (g)')).toHaveValue('2.5')
  await page.getByLabel('kcal', { exact: true }).fill('160')
  await page.getByRole('button', { name: 'Save' }).click()
  await search(page, 'Search foods', name)
  await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toContainText('160 kcal')

  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
  await page.getByRole('button', { name: 'Archive' }).click()
  await expect(page.getByText(/^Archived\./)).toBeVisible()
  await page.getByRole('link', { name: 'Back to foods' }).click()
  await search(page, 'Search foods', name)
  await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveCount(0)

  const filter = page.getByRole('group', { name: 'Foods to show' })
  await filter.locator('label', { hasText: /^Archived$/ }).click()
  await expect(filter.getByRole('radio', { name: 'Archived' })).toBeChecked()
  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByRole('button', { name: 'Archive' })).toBeVisible()
})

test('leaving a changed food asks first; leaving an unchanged one doesn’t', async ({ page }) => {
  await signIn(page)
  await openList(page, 'Foods')
  const nav = page.getByRole('navigation', { name: 'Main' })
  const leaveDialog = page.getByRole('dialog', { name: 'Leave without saving?' })

  await page.getByRole('link', { name: 'Add food' }).click()
  await page.getByRole('link', { name: 'Back to foods' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await expect(leaveDialog).toBeHidden()

  await page.getByRole('link', { name: 'Add food' }).click()
  await page.getByLabel('Name').fill(unique('Unsaved'))
  await nav.getByRole('link', { name: 'Weight' }).click()
  await expect(leaveDialog).toBeVisible()
  await expectNoAxeViolations(page)
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(leaveDialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'New food', level: 1 })).toBeVisible()

  // Browser back is asked about too, and the form keeps what was typed and where it was.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const scrolled = await page.evaluate(() => window.scrollY)
  await page.goBack()
  await expect(leaveDialog).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByLabel('Name')).toHaveValue(/^Unsaved/)

  await nav.getByRole('link', { name: 'Weight' }).click()
  await page.getByRole('button', { name: 'Leave' }).click()
  await expect(page.getByRole('heading', { name: 'Weight', level: 1 })).toBeVisible()
})

test('a food keeps a barcode in its stored form, and the server gets it', async ({ page }) => {
  const name = unique('Paneer')
  await signIn(page)
  await openList(page, 'Foods')
  await page.getByRole('link', { name: 'Add food' }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Serving size').fill('100')
  await page.getByLabel('Serving unit').fill('g')
  await page.getByLabel('kcal', { exact: true }).fill('265')
  await page.getByLabel('Protein (g)').fill('18')
  await page.getByLabel('Carbs (g)').fill('1.2')
  await page.getByLabel('Fat (g)').fill('21')

  const barcode = page.getByLabel('Barcode (optional)')
  await barcode.fill('036000291453')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(barcode).toHaveAccessibleDescription(/last digit doesn’t match/)

  // A 12-digit UPC-A code is stored as its 13-digit EAN form.
  await barcode.fill('036000 291452')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await expect.poll(() => serverBarcodeOf(seedUser.id, name)).toBe('0036000291452')

  await search(page, 'Search foods', name)
  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
  await expect(barcode).toHaveValue('0036000291452')
  await barcode.fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(barcode).toHaveAccessibleDescription(/can be changed but not removed/)
})

test('a recipe totals its ingredients, and half a serving of it is logged', async ({ page }) => {
  const oats = unique('Oats')
  const milk = unique('Milk')
  const porridge = unique('Porridge')
  await signIn(page)
  await addFood(page, {
    name: oats,
    size: '40',
    unit: 'g',
    kcal: '150',
    protein: '5',
    carbs: '27',
    fat: '2.5',
  })
  await addFood(page, {
    name: milk,
    size: '100',
    unit: 'ml',
    kcal: '65',
    protein: '3.4',
    carbs: '4.8',
    fat: '3.6',
  })

  await openList(page, 'Recipes')
  await page.getByRole('link', { name: 'Add recipe' }).click()
  await page.getByLabel('Name').fill(porridge)
  await page.getByLabel('Servings it makes').fill('4')
  for (const food of [oats, milk]) {
    await page.getByRole('button', { name: 'Add ingredient' }).click()
    const picker = page.getByRole('dialog', { name: 'Add an ingredient' })
    await picker.getByLabel('Search foods').fill(food)
    await picker.getByRole('button', { name: new RegExp(`^${food}`) }).click()
  }
  await page.getByLabel(`Servings of ${oats}`).fill('2')

  // 150 × 2 + 65 = 365 kcal, 13.4 g protein, 58.8 g carbs, 8.6 g fat; a quarter of each.
  await expect(page.getByText('Whole recipe').locator('+ dd')).toHaveText(
    '365 kcal · 13.4 g protein · 58.8 g carbs · 8.6 g fat',
  )
  await expect(page.getByText('Per serving').locator('+ dd')).toHaveText(
    '91 kcal · 3.4 g protein · 14.7 g carbs · 2.2 g fat',
  )

  await page.getByRole('button', { name: 'Save' }).click()
  await search(page, 'Search recipes', porridge)
  await expect(page.getByRole('link', { name: new RegExp(`^${porridge}`) })).toContainText(
    '1 serving · 91 kcal · 3.4 g protein',
  )

  // A recipe logs one serving in one tap; the entry then takes half of one: 365 ÷ 4 ÷ 2 kcal.
  await page.goto(`./#/log/day/${randomDay()}`)
  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Breakfast' })
  await picker.getByLabel('Search foods and recipes').fill(porridge)
  await picker.getByRole('button', { name: new RegExp(`^${porridge}`) }).click()
  await expect(picker).toHaveCount(0)
  const breakfast = page.getByRole('region', { name: 'Breakfast' })
  await breakfast.getByRole('button', { name: new RegExp(`^${porridge}`) }).click()
  const entry = page.getByRole('dialog', { name: porridge })
  await entry.getByLabel('Servings', { exact: true }).fill('0.5')
  await entry.getByRole('button', { name: 'Save' }).click()
  await expect(entry).toHaveCount(0)
  await expect(breakfast).toContainText('46 kcal')
  await expect(
    page.getByRole('region', { name: 'Day total' }).getByText('46 kcal', { exact: true }),
  ).toBeVisible()
})

test('an editor link to a row that isn’t stored says so', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await page.goto('./#/log/foods/f0000000-0000-4000-8000-0000000000ff')
  await expect(page.getByText(/This food isn’t on this device/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to foods' })).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`food screens in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('have no axe violations', async ({ page }) => {
      const food = unique('Rice')
      await signIn(page)
      await addFood(page, {
        name: food,
        size: '75',
        unit: 'g',
        kcal: '270',
        protein: '5.3',
        carbs: '59.6',
        fat: '0.4',
      })
      await expectNoAxeViolations(page)

      await page.getByRole('link', { name: 'Add food' }).click()
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page.getByText('Enter a name of up to 100 characters.')).toBeVisible()
      await expectNoAxeViolations(page)

      await openList(page, 'Recipes')
      await expectNoAxeViolations(page)

      await page.getByRole('link', { name: 'Add recipe' }).click()
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Add ingredient' }).click()
      await expect(page.getByRole('dialog', { name: 'Add an ingredient' })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}

test.describe('built-in foods wherever a food is picked (phase 14)', () => {
  // Both projects share the seed user, so one project resets and copies the items.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')

  test('a built-in grocery goes straight into a recipe', async ({ page }) => {
    removeBuiltInCopies(seedUser.id, 'garlic')
    const recipe = unique('Tadka')
    await signIn(page)
    await page.goto('./#/log/recipes/new')
    await page.getByLabel('Name').fill(recipe)
    await page.getByLabel('Servings it makes').fill('4')
    await page.getByRole('button', { name: 'Add ingredient' }).click()
    const picker = page.getByRole('dialog', { name: 'Add an ingredient' })
    await picker.getByLabel('Search foods').fill('lahsun')
    await picker.getByRole('button', { name: /^Garlic(?! powder)/ }).click()

    await expect(page.getByLabel('Servings of Garlic')).toHaveValue('1')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { name: 'Recipes', level: 1 })).toBeVisible()
    await page.getByLabel('Search recipes').fill(recipe)
    await expect(page.getByRole('link', { name: new RegExp(`^${recipe}`) })).toBeVisible()
  })

  test('the Foods screen adds a built-in food and opens it for checking', async ({ page }) => {
    removeBuiltInCopies(seedUser.id, 'ginger')
    await signIn(page)
    await openList(page, 'Foods')
    await search(page, 'Search foods', 'adrak')
    await page
      .getByRole('region', { name: 'Built-in foods' })
      .getByRole('button', { name: /^Ginger(?! powder)/ })
      .click()

    await expect(page.getByRole('heading', { name: 'Edit food', level: 1 })).toBeVisible()
    await expect(page.getByLabel('Name')).toHaveValue('Ginger')
    await page.getByRole('link', { name: 'Back to foods' }).click()
    await search(page, 'Search foods', 'adrak')
    // Copied once: it now shows as your own food, not again under the built-in foods.
    await expect(
      page.getByRole('region', { name: 'Built-in foods' }).getByRole('button'),
    ).toHaveCount(0)
  })
})

// Phase 32 (decision 0078): Foods and Recipes live in Settings' Library group, the Settings
// tab stays current on them, back returns to Settings, and the picker links to Foods.
test('Foods and Recipes open from Settings and go back there', async ({ page }) => {
  await signIn(page)
  const nav = page.getByRole('navigation', { name: 'Main' })
  await nav.getByRole('link', { name: 'Settings' }).click()
  const library = page.getByRole('main').getByRole('region', { name: 'Library' })
  await expect(library.getByRole('link')).toHaveCount(2)
  await expectNoAxeViolations(page)

  for (const list of ['Foods', 'Recipes']) {
    await library.getByRole('link', { name: new RegExp(`^${list}`) }).click()
    await expect(page.getByRole('heading', { name: list, level: 1 })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await page.getByRole('link', { name: 'Back to settings' }).click()
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  }

  await nav.getByRole('link', { name: 'Log' }).click()
  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  await page
    .getByRole('dialog', { name: 'Add to Breakfast' })
    .getByRole('link', { name: 'Manage foods' })
    .click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
