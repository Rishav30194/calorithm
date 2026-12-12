import { expect, type Page, test } from '@playwright/test'

import { clearDaysOf, removeBuiltInCopies } from './database'
import { expectNoAxeViolations, layoutUser, seedUser, signIn, signInAs } from './helpers'

// The local database keeps rows between runs, and the phone and desktop projects share the
// seed user, so each test works on its own far-future day with uniquely named foods.
const unique = (name: string) =>
  `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const randomDay = (): string => {
  const start = Date.UTC(2090, 0, 1)
  const days = Math.floor(Math.random() * 3_600)
  return new Date(start + days * 86_400_000).toISOString().slice(0, 10)
}

const nextDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

const addFood = async (page: Page, name: string, kcal: string) => {
  await page.goto('./#/log/foods/new')
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Serving size').fill('40')
  // A piece with a weight, so one tap logs it; weighed foods have their own test.
  await page.getByLabel('Serving unit').fill('bowl (40 g)')
  await page.getByLabel('kcal', { exact: true }).fill(kcal)
  await page.getByLabel('Protein (g)').fill('5')
  await page.getByLabel('Carbs (g)').fill('27')
  await page.getByLabel('Fat (g)').fill('2.5')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
}

const openDay = async (page: Page, day: string | null) => {
  await page.goto(day ? `./#/log/day/${day}` : './#/log')
  await expect(page.getByRole('region', { name: 'Day total' })).toBeVisible()
}

const meal = (page: Page, name: string) => page.getByRole('region', { name })

// The summary card's large number, matched whole so "0 kcal" can't match "820 kcal".
const expectDayKcal = (page: Page, kcal: string) =>
  expect(
    page.getByRole('region', { name: 'Day total' }).getByText(kcal, { exact: true }),
  ).toBeVisible()

// Adds from the picker's full list, which every saved food is in.
const logFromSearch = async (page: Page, mealName: string, food: string) => {
  await page.getByRole('button', { name: `Add to ${mealName}` }).click()
  const picker = page.getByRole('dialog', { name: `Add to ${mealName}` })
  await picker.getByLabel('Search foods and recipes').fill(food)
  await picker.getByRole('button', { name: new RegExp(`^${food}`) }).click()
  await expect(picker).toHaveCount(0)
}

test('a saved food is logged in two taps from the log screen (phase 3 criterion)', async ({
  page,
}) => {
  const oats = unique('Oats')
  await signIn(page)
  await addFood(page, oats, '150')
  await openDay(page, null)

  await page.getByRole('button', { name: 'Add to Breakfast' }).click() // Tap 1.
  const picker = page.getByRole('dialog', { name: 'Add to Breakfast' })
  await picker.getByRole('button', { name: new RegExp(`^${oats}`) }).click() // Tap 2.

  // The food's serving is 40 of "bowl (40 g)", so a count of servings shows (phase 25).
  await expect(
    meal(page, 'Breakfast').getByRole('button', { name: new RegExp(`^${oats}`) }),
  ).toContainText('1 × 40 bowl, 150 kcal, 5 g protein')
})

test('focus moves into the picker and back to the + that opened it (phase 26 criterion)', async ({
  page,
}) => {
  await signIn(page)
  await openDay(page, randomDay())
  const add = page.getByRole('button', { name: 'Add to Dinner' })
  const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  const focusInside = () => picker.evaluate((sheet) => sheet.contains(document.activeElement))

  await add.click()
  await expect.poll(focusInside).toBe(true)
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await expect(add).toBeFocused()

  await add.click()
  await expect.poll(focusInside).toBe(true)
  await picker.getByRole('button', { name: 'Close' }).click()
  await expect(picker).toHaveCount(0)
  await expect(add).toBeFocused()
})

// Phase 33: the picker's title switches the meal without closing it (decision 0079).
test('the picker’s title switches the meal, and Escape closes only its menu', async ({ page }) => {
  await signIn(page)
  await openDay(page, randomDay())
  await page.getByRole('button', { name: 'Add to Dinner' }).click()
  const dinner = page.getByRole('dialog', { name: 'Add to Dinner' })
  // Found apart from the dialog's name, which changes with the meal.
  const title = page.getByRole('dialog').getByRole('heading', { level: 2 }).getByRole('button')

  await title.click()
  await expect(dinner.getByRole('button', { name: 'Dinner', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(dinner.getByRole('button', { name: 'Lunch', exact: true })).toHaveCount(0)
  await expect(dinner).toBeVisible()
  await expect(title).toBeFocused()

  await title.click()
  await expectNoAxeViolations(page)
  await dinner.getByRole('button', { name: 'Lunch', exact: true }).click()
  const lunch = page.getByRole('dialog', { name: 'Add to Lunch' })
  await expect(lunch).toBeVisible()
  await expect(title).toHaveText('Add to Lunch')

  const name = unique('Chai')
  await lunch.getByRole('button', { name: 'Quick add' }).click()
  await lunch.getByLabel('Name').fill(name)
  await lunch.getByLabel('kcal').fill('90')
  await lunch.getByLabel('Protein (g)').fill('3')
  await lunch.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(lunch).toHaveCount(0)
  await expect(meal(page, 'Lunch')).toContainText(name)
  await expect(meal(page, 'Dinner')).not.toContainText(name)
})

// Phase 32: an empty meal's add row goes once the meal has food, so focus comes back to the
// meal's +, which stays (decision 0076).
test('logging from an empty meal’s add row puts focus on the meal’s +', async ({ page }) => {
  await signIn(page)
  await openDay(page, randomDay())
  const row = meal(page, 'Snacks').getByRole('button', { name: 'Add food to Snacks' })
  await row.focus()
  await page.keyboard.press('Enter')
  const picker = page.getByRole('dialog', { name: 'Add to Snacks' })
  await picker.getByRole('button', { name: 'Quick add' }).click()
  await picker.getByLabel('Name').fill(unique('Chai'))
  await picker.getByLabel('kcal').fill('90')
  await picker.getByLabel('Protein (g)').fill('3')
  await picker.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(picker).toHaveCount(0)
  await expect(row).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add to Snacks' })).toBeFocused()
})

// Phase 25 criterion, with the target bars showing. "Today" is a fixed past day, since a later
// moment would make the sign-in session look expired; each project takes its own range of
// days, so the two never clear each other's.
test('today’s summary and a breakfast of three fit a 360 by 780 screen (phase 25 criterion)', async ({
  page,
}, testInfo) => {
  const first = Date.UTC(testInfo.project.name === 'desktop' ? 2001 : 2013, 0, 1)
  const today = new Date(first + Math.floor(Math.random() * 4_000) * 86_400_000)
    .toISOString()
    .slice(0, 10)
  clearDaysOf(layoutUser.id, today, today)
  // Noon on the device's own clock, so the app's today is this day in any time zone.
  await page.clock.setFixedTime(new Date(`${today}T12:00:00`))
  await page.setViewportSize({ width: 360, height: 780 })
  await signInAs(page, layoutUser)
  // Names of a usual length: a longer one wraps its amount onto a line of its own.
  const short = (name: string) => `${name} ${Math.random().toString(36).slice(2, 8)}`
  const foods = [short('Oats'), short('Milk'), short('Banana')]
  for (const food of foods) await addFood(page, food, '150')
  await openDay(page, null)
  await expect(page.getByRole('heading', { name: 'Today', level: 2 })).toBeVisible()
  for (const food of foods) await logFromSearch(page, 'Breakfast', food)
  await expect(meal(page, 'Breakfast').getByRole('listitem')).toHaveCount(3)
  const summaryCard = page.getByRole('region', { name: 'Day total' })
  await expect(summaryCard).toContainText('Target 2,000 kcal')

  await page.evaluate(() => window.scrollTo(0, 0))
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
  const summary = await summaryCard.boundingBox()
  const breakfast = await meal(page, 'Breakfast').boundingBox()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(nav && summary && breakfast).toBeTruthy()
  if (!nav || !summary || !breakfast) return
  expect(summary.y).toBeGreaterThanOrEqual(0)
  expect(breakfast.y + breakfast.height).toBeLessThanOrEqual(nav.y)
})

// Phase 14: 70 g of a 100 g food is 0.7 servings, set when picked and again when edited.
test('a weighed food is logged and edited by its weight', async ({ page }) => {
  const chicken = unique('Chicken breast')
  await signIn(page)
  await page.goto('./#/log/foods/new')
  await page.getByLabel('Name').fill(chicken)
  await page.getByLabel('Serving size').fill('100')
  await page.getByLabel('Serving unit').fill('g')
  await page.getByLabel('kcal', { exact: true }).fill('165')
  await page.getByLabel('Protein (g)').fill('31')
  await page.getByLabel('Carbs (g)').fill('0')
  await page.getByLabel('Fat (g)').fill('3.6')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await openDay(page, randomDay())

  await page.getByRole('button', { name: 'Add to Lunch' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Lunch' })
  await picker.getByLabel('Search foods and recipes').fill(chicken)
  await picker.getByRole('button', { name: new RegExp(`^${chicken}`) }).click()
  await picker.getByLabel('Amount (g)').fill('70')
  await expect(picker.getByRole('status')).toContainText('116 kcal · 21.7 g protein')
  // One field, its unit chosen under it (decision 0070): the same amount in servings. The label
  // is tapped, as a person does; the radio under it is visually hidden.
  await picker
    .getByRole('group', { name: 'Unit' })
    .locator('label', { hasText: /^servings$/ })
    .click()
  await expect(picker.getByLabel('Servings', { exact: true })).toHaveValue('0.7')
  await picker.getByRole('button', { name: 'Log' }).click()
  await expect(picker).toHaveCount(0)
  await expect(meal(page, 'Lunch')).toContainText('70 g, 116 kcal')

  await meal(page, 'Lunch')
    .getByRole('button', { name: new RegExp(`^${chicken}`) })
    .click()
  const entry = page.getByRole('dialog', { name: chicken })
  await expect(entry.getByLabel('Amount (g)')).toHaveValue('70')
  await entry.getByLabel('Amount (g)').fill('150')
  await entry.getByRole('button', { name: 'Save' }).click()
  await expect(meal(page, 'Lunch')).toContainText('150 g, 248 kcal')
})

// Phase 33 criterion (decision 0080): an amount changes in steps without the keyboard.
test('an amount steps by 10 g in the picker and the entry dialog', async ({ page }) => {
  const rice = unique('Rice')
  await signIn(page)
  await page.goto('./#/log/foods/new')
  await page.getByLabel('Name').fill(rice)
  await page.getByLabel('Serving size').fill('100')
  await page.getByLabel('Serving unit').fill('g')
  await page.getByLabel('kcal', { exact: true }).fill('130')
  await page.getByLabel('Protein (g)').fill('2.7')
  await page.getByLabel('Carbs (g)').fill('28')
  await page.getByLabel('Fat (g)').fill('0.3')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await openDay(page, randomDay())

  await page.getByRole('button', { name: 'Add to Dinner' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  await picker.getByLabel('Search foods and recipes').fill(rice)
  await picker.getByRole('button', { name: new RegExp(`^${rice}`) }).click()
  const amount = picker.getByLabel('Amount (g)')
  await expect(amount).toHaveValue('100')
  await picker.getByRole('button', { name: '10 g more' }).click()
  await picker.getByRole('button', { name: '10 g more' }).click()
  await expect(amount).toHaveValue('120')
  await expect(picker.getByRole('status')).toContainText('156 kcal')
  await expectNoAxeViolations(page)
  await picker.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(meal(page, 'Dinner')).toContainText('120 g, 156 kcal')

  await meal(page, 'Dinner')
    .getByRole('button', { name: new RegExp(`^${rice}`) })
    .click()
  const entry = page.getByRole('dialog', { name: rice })
  await entry.getByRole('button', { name: '10 g less' }).click()
  await expect(entry.getByLabel('Amount (g)')).toHaveValue('110')
  await entry.getByRole('button', { name: 'Save' }).click()
  await expect(meal(page, 'Dinner')).toContainText('110 g, 143 kcal')
})

test('yesterday’s food is re-logged in one tap, and editing the food leaves the past alone (phase 3 criterion)', async ({
  page,
}) => {
  const oats = unique('Oats')
  const day = randomDay()
  await signIn(page)
  await addFood(page, oats, '150')

  await openDay(page, day)
  await logFromSearch(page, 'Lunch', oats)
  await meal(page, 'Lunch')
    .getByRole('button', { name: new RegExp(`^${oats}`) })
    .click()
  await page.getByLabel('Servings', { exact: true }).fill('2')
  await page.getByRole('button', { name: 'Save' }).click()
  await expectDayKcal(page, '300 kcal')

  // The day after, through its Next day link, rather than the device's real days.
  await page.getByRole('link', { name: 'Next day' }).click()
  await expect(page).toHaveURL(new RegExp(nextDay(day)))
  await logFromSearch(page, 'Dinner', oats)
  await expect(meal(page, 'Dinner')).toContainText(oats)

  await page.goto('./#/log/foods')
  await page.getByLabel('Search foods').fill(oats)
  await page.getByRole('link', { name: new RegExp(`^${oats}`) }).click()
  await page.getByLabel('kcal', { exact: true }).fill('400')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()

  await openDay(page, day)
  await expectDayKcal(page, '300 kcal')
  await expect(meal(page, 'Lunch')).toContainText('2 × 40 bowl, 300 kcal')
})

test('the picker offers recent foods with the servings last logged', async ({ page }) => {
  const rice = unique('Rice')
  const day = randomDay()
  await signIn(page)
  await addFood(page, rice, '270')
  await openDay(page, day)
  await logFromSearch(page, 'Dinner', rice)
  await meal(page, 'Dinner')
    .getByRole('button', { name: new RegExp(`^${rice}`) })
    .click()
  await page.getByLabel('Servings', { exact: true }).fill('1.5')
  await page.getByRole('button', { name: 'Save' }).click()

  // Recent is relative to the day being logged; the day after a random far-future day has
  // no entries from other tests ahead of this one.
  await page.getByRole('link', { name: 'Next day' }).click()
  await expect(page).toHaveURL(new RegExp(nextDay(day)))
  await page.getByRole('button', { name: 'Add to Dinner' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  const recent = picker.locator('section', { has: page.getByRole('heading', { name: 'Recent' }) })
  await expect(recent.getByRole('button').first()).toContainText(rice)
  // The amount as the log words it, and what it comes to (phase 26): 1.5 × 270 kcal and 5 g.
  await expect(recent.getByRole('button', { name: new RegExp(`^${rice}`) })).toContainText(
    '1.5 × 40 bowl · 405 kcal · 7.5 g protein',
  )
  await recent.getByRole('button', { name: new RegExp(`^${rice}`) }).click()

  await expect(
    meal(page, 'Dinner').getByRole('button', { name: new RegExp(`^${rice}`) }),
  ).toContainText('1.5 × 40 bowl')
})

test('a meal is copied from an earlier day', async ({ page }) => {
  const toast = unique('Toast')
  const egg = unique('Egg')
  const day = randomDay()
  await signIn(page)
  await addFood(page, toast, '80')
  await addFood(page, egg, '70')
  await openDay(page, day)
  await logFromSearch(page, 'Breakfast', toast)
  await logFromSearch(page, 'Breakfast', egg)

  await openDay(page, nextDay(day))
  await page.getByRole('button', { name: 'Breakfast options' }).click()
  await page.getByRole('button', { name: 'Copy from… into Breakfast' }).click()
  const dialog = page.getByRole('dialog', { name: 'Copy into Breakfast' })
  await dialog.getByLabel('From date').fill(day)
  await expect(dialog.getByText('2 entries to copy')).toBeVisible()
  await dialog.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Copied 2 entries.')

  await expect(meal(page, 'Breakfast')).toContainText(toast)
  await expect(meal(page, 'Breakfast')).toContainText(egg)
  await expectDayKcal(page, '150 kcal')
})

test('a day is marked complete and stays so after a reload', async ({ page }) => {
  const day = randomDay()
  await signIn(page)
  await openDay(page, day)

  // A switch row since phase 32 (decision 0076). Its checkbox is visually hidden, so
  // check() times out on it; a tap on the row's title turns it on.
  const complete = page.getByRole('switch', { name: 'I logged everything I ate this day' })
  await page.getByText('I logged everything I ate this day', { exact: true }).click()
  await expect(complete).toBeChecked()
  // Disabled while the local write runs; enabled again once it's stored.
  await expect(complete).toBeEnabled()
  await page.reload()

  await expect(
    page.getByRole('switch', { name: 'I logged everything I ate this day' }),
  ).toBeChecked()
})

// Phase 15 criterion: a meal built on the plate, one item changed to grams, logs at once.
test('a plate of three foods logs as three entries, one changed to grams', async ({ page }) => {
  const [first, second, third] = [unique('Plate A'), unique('Plate B'), unique('Plate C')]
  const day = randomDay()
  await signIn(page)
  for (const name of [first, second, third]) await addFood(page, name, '100')
  await openDay(page, day)

  await page.getByRole('button', { name: 'Add to Lunch' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Lunch' })
  for (const name of [first, second, third]) {
    await picker.getByLabel('Search foods and recipes').fill(name)
    await picker.getByRole('button', { name: `Add ${name} to the plate` }).click()
  }
  // The bar at the bottom of the sheet opens the plate (phase 26).
  await expect(picker.getByRole('button', { name: /^Plate, / })).toHaveAccessibleName(
    'Plate, 3 items 300 kcal · 15 g protein',
  )
  await picker.getByRole('button', { name: /^Plate, / }).click()
  const plate = picker.getByRole('region', { name: 'Plate' })
  await plate.getByRole('button', { name: `Change the amount of ${second}` }).click()
  await expectNoAxeViolations(page)
  // A counted food starts in servings, as its row shows it (phase 26).
  await picker.getByRole('group', { name: 'Unit' }).locator('label', { hasText: /^g$/ }).click()
  // addFood's serving is 40 bowls of 40 g, 1600 g, so 2400 g is 1.5 servings.
  await picker.getByLabel('Amount (g)').fill('2400')
  await picker.getByRole('button', { name: 'Update plate' }).click()
  await expect(plate).toContainText('Total: 350 kcal')
  await picker.getByRole('button', { name: 'Log all' }).click()
  await expect(picker).toHaveCount(0)

  const lunch = meal(page, 'Lunch')
  for (const name of [first, second, third]) await expect(lunch).toContainText(name)
  await expect(lunch.getByRole('button', { name: new RegExp(`^${second}`) })).toContainText(
    '150 kcal',
  )
})

// Phase 36 (decision 0089): Sources links to About, and asks first while the plate holds food.
test('the picker’s Sources opens About, asking first while the plate holds food', async ({
  page,
}) => {
  const food = unique('Sources')
  await signIn(page)
  await addFood(page, food, '100')
  const link = { name: 'All sources and licences, in About' }
  const openSources = async () => {
    await page.getByRole('button', { name: 'Add to Dinner' }).click()
    const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
    await picker.getByLabel('Search foods and recipes').fill('roti')
    await picker
      .getByRole('region', { name: 'Built-in foods' })
      .getByText('Sources', { exact: true })
      .click()
    return picker
  }
  const about = page.getByRole('heading', { name: 'About', level: 1 })

  // With nothing on the plate, the link goes straight to About.
  await openDay(page, randomDay())
  await (await openSources()).getByRole('link', link).click()
  await expect(about).toBeVisible()
  await expect(page.getByRole('region', { name: 'Food data' })).toBeVisible()

  await openDay(page, randomDay())
  let picker = await openSources()
  await picker.getByLabel('Search foods and recipes').fill(food)
  await picker.getByRole('button', { name: `Add ${food} to the plate` }).click()
  await picker.getByLabel('Search foods and recipes').fill('roti')
  await picker
    .getByRole('region', { name: 'Built-in foods' })
    .getByText('Sources', { exact: true })
    .click()
  picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  await picker.getByRole('link', link).click()
  const leave = page.getByRole('dialog', { name: 'Leave without saving?' })
  await leave.getByRole('button', { name: 'Keep editing' }).click()
  await expect(picker.getByRole('button', { name: /^Plate, 1 item/ })).toBeVisible()
  await expect(about).toHaveCount(0)
  await picker.getByRole('link', link).click()
  await leave.getByRole('button', { name: 'Leave' }).click()
  await expect(about).toBeVisible()
})

// Phase 16: a meal logged by its numbers counts in the day and never shows in search.
test('a quick add counts in the meal and the day, and is not offered again', async ({ page }) => {
  const name = unique('Thali')
  const day = randomDay()
  await signIn(page)
  await openDay(page, day)

  await page.getByRole('button', { name: 'Add to Dinner' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  await picker.getByRole('button', { name: 'Quick add' }).click()
  await expectNoAxeViolations(page)
  await picker.getByLabel('Name').fill(name)
  await picker.getByLabel('kcal').fill('850')
  await picker.getByLabel('Protein (g)').fill('30')
  await picker.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(picker).toHaveCount(0)

  await expect(meal(page, 'Dinner')).toContainText(name)
  await expect(meal(page, 'Dinner')).toContainText('850 kcal')

  await page.getByRole('button', { name: 'Add to Lunch' }).click()
  const lunch = page.getByRole('dialog', { name: 'Add to Lunch' })
  await lunch.getByLabel('Search foods and recipes').fill(name)
  await expect(lunch.getByRole('button', { name: new RegExp(`^${name}`) })).toHaveCount(0)
})

test.describe('a log made at 00:30', () => {
  // Half past midnight in India is still the previous evening in UTC.
  test.use({ timezoneId: 'Asia/Kolkata' })

  test('lands on that calendar day (phase 3 criterion)', async ({ page }) => {
    const late = unique('Late snack')
    // A past moment, so the session from sign-in never looks expired to the fixed clock.
    await page.clock.setFixedTime(new Date('2026-03-14T19:00:00Z'))
    await signIn(page)
    await addFood(page, late, '200')
    await openDay(page, null)
    await expect(page.getByRole('heading', { name: 'Today', level: 2 })).toBeVisible()

    await logFromSearch(page, 'Snacks', late)

    await openDay(page, '2026-03-15')
    await expect(meal(page, 'Snacks')).toContainText(late)
    await openDay(page, '2026-03-14')
    await expect(meal(page, 'Snacks')).not.toContainText(late)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the log screen in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('has no axe violations, nor do its dialogs', async ({ page }) => {
      const food = unique('Pear')
      const day = randomDay()
      await signIn(page)
      await addFood(page, food, '60')
      await openDay(page, day)
      await logFromSearch(page, 'Lunch', food)
      await expectNoAxeViolations(page)

      await page.getByRole('button', { name: 'Add to Dinner' }).click()
      const dinner = page.getByRole('dialog', { name: 'Add to Dinner' })
      await expect(dinner).toBeVisible()
      await expectNoAxeViolations(page)
      // Built-in results with their sources shown (phase 26).
      await dinner.getByLabel('Search foods and recipes').fill('roti')
      const builtIn = dinner.getByRole('region', { name: 'Built-in foods' })
      // The chevron turns when its own disclosure opens (decision 0072).
      const chevron = builtIn.locator('summary', { hasText: 'Sources' }).locator('svg')
      const turn = () =>
        chevron.evaluate((icon) => getComputedStyle(icon.parentElement ?? icon).rotate)
      await expect.poll(turn).toBe('none')
      await builtIn.getByText('Sources', { exact: true }).click()
      await expect.poll(turn).toBe('90deg')
      await expect(builtIn.getByText(/Open Government Licence v3\.0/)).toBeVisible()
      await expectNoAxeViolations(page)
      // The plate, and the question before closing with it (phase 15).
      await dinner.getByLabel('Search foods and recipes').fill(food)
      await dinner.getByRole('button', { name: `Add ${food} to the plate` }).click()
      await expect(dinner.getByRole('button', { name: /^Plate, 1 item/ })).toBeVisible()
      await expectNoAxeViolations(page)
      await dinner.getByRole('button', { name: /^Plate, / }).click()
      await expect(dinner.getByRole('region', { name: 'Plate' })).toBeVisible()
      await expectNoAxeViolations(page)
      await dinner.getByRole('button', { name: 'Back to search' }).click()
      // The question shows wherever the list was scrolled to (phase 26).
      // The search's own clear button empties it and leaves the field focused (phase 31).
      await dinner.getByRole('button', { name: 'Clear search' }).click()
      await expect(
        dinner.getByRole('searchbox', { name: 'Search foods and recipes' }),
      ).toBeFocused()
      await expect(dinner.getByRole('searchbox', { name: 'Search foods and recipes' })).toHaveValue(
        '',
      )
      await dinner.getByRole('heading', { name: 'All foods and recipes' }).scrollIntoViewIfNeeded()
      await page.keyboard.press('Escape')
      await expect(dinner.getByRole('button', { name: 'Keep the plate' })).toBeInViewport()
      await expectNoAxeViolations(page)
      // Chrome closes a dialog without asking on a second Escape with no tap between (its
      // close watcher rules), which headless Chromium doesn't reproduce; closing it directly
      // does the same. The sheet must open again, still modal.
      await dinner.evaluate((sheet) => {
        if (sheet instanceof HTMLDialogElement) sheet.close()
      })
      await expect.poll(() => dinner.evaluate((sheet) => sheet.matches(':modal'))).toBe(true)
      await dinner.getByRole('button', { name: 'Discard', exact: true }).click()
      await expect(dinner).toHaveCount(0)

      await meal(page, 'Lunch')
        .getByRole('button', { name: new RegExp(`^${food}`) })
        .click()
      await expect(page.getByRole('dialog', { name: food })).toBeVisible()
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Cancel' }).click()

      await page.getByRole('button', { name: 'Snacks options' }).click()
      await page.getByRole('button', { name: 'Copy from… into Snacks' }).click()
      await expect(page.getByRole('dialog', { name: 'Copy into Snacks' })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}

test.describe('built-in foods (phase 10)', () => {
  // Both projects share the seed user, so one project resets and copies the item.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')

  test('a Hindi name finds a built-in food, and picking it adds it to your foods', async ({
    page,
  }) => {
    removeBuiltInCopies(seedUser.id, 'turmeric')
    const day = randomDay()
    await signIn(page)
    await openDay(page, day)

    await page.getByRole('button', { name: 'Add to Lunch' }).click()
    const picker = page.getByRole('dialog', { name: 'Add to Lunch' })
    await picker.getByLabel('Search foods and recipes').fill('haldi')
    const builtIn = picker.getByRole('region', { name: 'Built-in foods' })
    await expect(builtIn).toContainText('USDA FoodData Central')
    await builtIn.getByRole('button', { name: /^Turmeric/ }).click()
    await expect(picker).toHaveCount(0)
    await expect(meal(page, 'Lunch')).toContainText('Turmeric')
    await expect(meal(page, 'Lunch')).toContainText('9 kcal')

    await page.goto('./#/log/foods')
    await page.getByLabel('Search foods').fill('Turmeric')
    await page.getByRole('link', { name: /Turmeric/ }).click()
    await expect(page.getByText(/Added from the built-in foods/)).toBeVisible()
    await expect(page.getByLabel('Carbs (g)')).toHaveValue('2')
  })
})

// Phase 17: the strip's numbers match the day total, a tap opens a day, and the title opens
// any day.
test('the week strip shows each day’s kcal and opens a day', async ({ page }) => {
  const day = randomDay()
  await signIn(page)
  await openDay(page, day)
  await page.getByRole('button', { name: 'Add to Dinner' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Dinner' })
  await picker.getByRole('button', { name: 'Quick add' }).click()
  await picker.getByLabel('Name').fill(unique('Thali'))
  await picker.getByLabel('kcal').fill('850')
  await picker.getByLabel('Protein (g)').fill('30')
  await picker.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(picker).toHaveCount(0)

  const strip = page.getByRole('navigation', { name: 'This week' })
  await expect(strip.getByRole('link')).toHaveCount(7)
  const shown = strip.locator('[aria-current="date"]')
  await expectDayKcal(page, '850 kcal')
  await expect(shown).toHaveAccessibleName(/, 850 kcal/)
  // Phase 32: the dot under a logged day is said in its name.
  await expect(shown).toHaveAccessibleName(/, 850 kcal.*, logged/)
  await expectNoAxeViolations(page)

  // Any day but the one shown; `hasNot` would check the link's children, not the link.
  const other = strip.locator('a:not([aria-current])').first()
  await other.click()
  await expect(page).not.toHaveURL(new RegExp(`${day}$`))
  await expect(page.getByRole('region', { name: 'Day total' })).toBeVisible()

  // Phase 32: a date field lies over the title (decision 0074). A test can't reach the
  // browser's own picker window, so the day goes into the field, and loads without Show.
  const dayPicker = page.getByLabel(/pick a day$/)
  await expect(dayPicker).toHaveAttribute('type', 'date')
  // The other day's screen, not the one it replaced: its field holds the other day.
  await expect(dayPicker).not.toHaveValue(day)
  await dayPicker.fill(day)
  await expect(page).toHaveURL(new RegExp(`${day}$`))
  await expectDayKcal(page, '850 kcal')

  // Today is one tap from any other day.
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Today', level: 2 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Today', exact: true })).toHaveCount(0)
})

const quickAdd = async (page: Page, mealName: string, name: string, kcal: string) => {
  await page.getByRole('button', { name: `Add to ${mealName}` }).click()
  const picker = page.getByRole('dialog', { name: `Add to ${mealName}` })
  await picker.getByRole('button', { name: 'Quick add' }).click()
  await picker.getByLabel('Name').fill(name)
  await picker.getByLabel('kcal').fill(kcal)
  await picker.getByLabel('Protein (g)').fill('10')
  await picker.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(picker).toHaveCount(0)
}

// Phase 17 criterion: moving three entries to tomorrow's dinner keeps their values and order.
test('three selected entries move to the next day’s dinner', async ({ page }) => {
  const day = randomDay()
  const [a, b, c] = [unique('Poha'), unique('Dal'), unique('Chai')]
  await signIn(page)
  await openDay(page, day)
  await quickAdd(page, 'Breakfast', a, '310')
  await quickAdd(page, 'Breakfast', b, '420')
  await quickAdd(page, 'Snacks', c, '90')

  await page.getByRole('button', { name: 'Day options' }).click()
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  for (const name of [a, b, c]) {
    await page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check()
  }
  const bar = page.getByRole('region', { name: 'Selected entries' })
  await expect(bar).toContainText('3 entries selected')
  await expectNoAxeViolations(page)
  await bar.getByRole('button', { name: 'Move to…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Move 3 entries to…' })
  await dialog.getByLabel('Day').fill(nextDay(day))
  await dialog.getByLabel('Meal').selectOption('dinner')
  await expectNoAxeViolations(page)
  await dialog.getByRole('button', { name: 'Move', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Moved 3 entries.')
  await expectDayKcal(page, '0 kcal')

  await openDay(page, nextDay(day))
  const names = meal(page, 'Dinner').getByRole('button').filter({ hasText: /kcal/ })
  await expect(names).toHaveCount(3)
  await expect(names.nth(0)).toContainText(a)
  await expect(names.nth(0)).toContainText('310 kcal')
  await expect(names.nth(1)).toContainText(b)
  await expect(names.nth(2)).toContainText(c)
  await expect(names.nth(2)).toContainText('90 kcal')
})

// Phase 32 criterion: Select mode's actions stay visible while ticking rows anywhere on the
// page, and at the page's end the bar covers nothing (decision 0077).
test('the selection bar stays in view while ticking, and covers nothing at the end', async ({
  page,
}) => {
  const day = randomDay()
  const names = [unique('Idli'), unique('Rajma'), unique('Paneer'), unique('Chana')]
  await signIn(page)
  await openDay(page, day)
  for (const [index, mealName] of ['Breakfast', 'Lunch', 'Dinner', 'Snacks'].entries()) {
    await quickAdd(page, mealName, names[index] ?? '', '200')
  }

  await page.getByRole('button', { name: 'Day options' }).click()
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  const done = page.getByRole('button', { name: 'Done', exact: true })
  await expect(done).toBeFocused()
  await expect(page.getByRole('button', { name: 'Day options' })).toHaveCount(0)
  const bar = page.getByRole('region', { name: 'Selected entries' })
  // check() taps each box only where nothing covers it, so a tick under the bar fails here.
  for (const [index, name] of names.entries()) {
    await page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check()
    await expect(bar).toBeInViewport()
    await expect(bar.getByRole('button', { name: 'Copy to…' })).toBeInViewport()
    await expect(bar).toContainText(`${index + 1} ${index === 0 ? 'entry' : 'entries'} selected`)
  }
  await expectNoAxeViolations(page)

  // At the end, the bar sits under the last card rather than over it.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const last = page.getByText('Only complete days count toward your weekly estimate.')
  await expect(last).toBeInViewport()
  const lastBox = await last.boundingBox()
  const barBox = await bar.boundingBox()
  expect(lastBox).not.toBeNull()
  expect(barBox).not.toBeNull()
  if (lastBox && barBox) expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(barBox.y)

  await done.click()
  await expect(bar).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Day options' })).toBeFocused()
})

// Phase 32 (decision 0077): at 200% text the bar would take most of a phone's screen, so it
// stops sticking and waits at the page's end.
test('the selection bar sticks only while it takes at most a third of the window', async ({
  page,
}) => {
  const day = randomDay()
  await signIn(page)
  await openDay(page, day)
  await quickAdd(page, 'Breakfast', unique('Upma'), '250')
  await page.getByRole('button', { name: 'Day options' }).click()
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  const bar = page.getByRole('region', { name: 'Selected entries' })
  const position = () => bar.evaluate((element) => getComputedStyle(element).position)
  await expect.poll(position).toBe('sticky')

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  // Its buttons' height is in rem, so it outgrows a third of the desktop window too.
  await expect.poll(position).toBe('static')
  await expectNoAxeViolations(page)
})

// Phase 17 criterion: Make a recipe from two food entries uses those foods and servings.
test('two food entries become a recipe at their servings', async ({ page }) => {
  const day = randomDay()
  const [oats, milk, recipe] = [unique('Oats'), unique('Milk'), unique('Porridge')]
  await signIn(page)
  await addFood(page, oats, '150')
  await addFood(page, milk, '65')
  await openDay(page, day)
  await logFromSearch(page, 'Breakfast', oats)
  await logFromSearch(page, 'Breakfast', milk)
  const oatsEntry = meal(page, 'Breakfast').getByRole('button', { name: new RegExp(`^${oats}`) })
  await oatsEntry.click()
  const entryDialog = page.getByRole('dialog', { name: oats })
  await entryDialog.getByLabel('Servings', { exact: true }).fill('2')
  await entryDialog.getByRole('button', { name: 'Save' }).click()
  await expect(entryDialog).toHaveCount(0)

  await page.getByRole('button', { name: 'Day options' }).click()
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  for (const name of [oats, milk]) {
    await page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check()
  }
  await page.getByRole('button', { name: 'Make a recipe' }).click()
  const dialog = page.getByRole('dialog', { name: 'Make a recipe' })
  await expectNoAxeViolations(page)
  await dialog.getByLabel('Recipe name').fill(recipe)
  await dialog.getByRole('button', { name: 'Make recipe' }).click()

  // 150 × 2 + 65 = 365 kcal, opened in the recipe editor.
  await expect(page.getByLabel('Name')).toHaveValue(recipe)
  await expect(page.getByLabel(`Servings of ${oats}`)).toHaveValue('2')
  await expect(page.getByLabel(`Servings of ${milk}`)).toHaveValue('1')
  await expect(page.getByText('Whole recipe').locator('+ dd')).toContainText('365 kcal')
})

// Phase 25: a tap outside the open day menu closes it and does nothing else.
test('a tap outside the day menu only closes it', async ({ page }, testInfo) => {
  const day = randomDay()
  await signIn(page)
  await openDay(page, day)
  const previous = page.getByRole('link', { name: 'Previous day' })
  const box = await previous.boundingBox()
  expect(box).not.toBeNull()
  const menu = page.getByRole('button', { name: 'Day options' })
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  // Where Previous day sits, now under the menu's layer. A touch tap's click comes after its
  // pointerdown, so the phone project taps; the desktop project clicks.
  const [x, y] = [(box?.x ?? 0) + 22, (box?.y ?? 0) + 22]
  if (testInfo.project.name === 'phone') await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(page).toHaveURL(new RegExp(`#/log/day/${day}$`))

  // Tapping the menu's own button closes it too, rather than opening it again.
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  if (testInfo.project.name === 'phone') {
    const own = await menu.boundingBox()
    await page.touchscreen.tap((own?.x ?? 0) + 22, (own?.y ?? 0) + 22)
  } else await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
})

// Phase 17 criterion: copying a day copies each meal into the same meal on the other day.
test('a day is copied meal by meal into another day', async ({ page }) => {
  const day = randomDay()
  const [poha, dal] = [unique('Poha'), unique('Dal')]
  await signIn(page)
  await openDay(page, day)
  await quickAdd(page, 'Breakfast', poha, '310')
  await quickAdd(page, 'Dinner', dal, '420')

  await openDay(page, nextDay(day))
  await page.getByRole('button', { name: 'Day options' }).click()
  // Phase 25: the day menu passes axe while open (decision 0048).
  await expectNoAxeViolations(page)
  await page.getByRole('button', { name: 'Copy a day from…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Copy a day into this one' })
  await dialog.getByLabel('From date').fill(day)
  await expect(dialog).toContainText('2 entries to copy')
  await expectNoAxeViolations(page)
  await dialog.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Copied 2 entries.')

  await expect(meal(page, 'Breakfast')).toContainText(poha)
  await expect(meal(page, 'Dinner')).toContainText(dal)
  // An empty meal shows its add row (phase 32).
  await expect(meal(page, 'Lunch').getByRole('button', { name: 'Add food to Lunch' })).toBeVisible()
  await expectDayKcal(page, '730 kcal')
})
