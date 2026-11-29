import { expect, type Page, test } from '@playwright/test'

import { expectNoAxeViolations, signIn } from './helpers'

// The local database keeps rows between runs, and the phone and desktop projects share the
// seed user, so each test fixes the clock to a random past Wednesday of its own and logs a
// uniquely named food. A past moment never makes the session look expired.
const randomWednesday = (): string => {
  // 2001-01-03 was a Wednesday.
  const weeks = Math.floor(Math.random() * 1_200)
  return new Date(Date.UTC(2001, 0, 3) + weeks * 7 * 86_400_000).toISOString().slice(0, 10)
}

const unique = (name: string) =>
  `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const openProgress = async (page: Page, today: string) => {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`))
  await signIn(page)
  await page.goto('./#/progress')
  await expect(page.getByRole('heading', { name: 'This week', level: 2 })).toBeVisible()
}

const logToday = async (page: Page, name: string, kcal: string) => {
  await page.goto('./#/log/foods/new')
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Serving size').fill('40')
  await page.getByLabel('Serving unit').fill('bowl (40 g)')
  await page.getByLabel('kcal per serving').fill(kcal)
  await page.getByLabel('Protein per serving (g)').fill('12.5')
  await page.getByLabel('Carbs per serving (g)').fill('40')
  await page.getByLabel('Fat per serving (g)').fill('8')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 2 })).toBeVisible()
  await page.goto('./#/log')
  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Breakfast' })
  await picker.getByLabel('Search foods and recipes').fill(name)
  await picker.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(picker).toHaveCount(0)
}

test('the progress tab is in the bottom navigation', async ({ page }) => {
  await openProgress(page, randomWednesday())
  const tab = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Progress' })
  await expect(tab).toHaveAttribute('aria-current', 'page')
  // Five tabs at 360 pixels still give each at least 44 by 44.
  const box = await tab.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)
})

test('an empty week says nothing is logged yet', async ({ page }) => {
  await openProgress(page, randomWednesday())
  await expect(page.getByText('Nothing logged this week yet.')).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(8)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`this week in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('shows a logged day and the average, with no axe violations', async ({ page }) => {
      const today = randomWednesday()
      await openProgress(page, today)
      await logToday(page, unique('Poha'), '310')
      await page.goto('./#/progress')

      const row = page.locator('tr[aria-current="date"]')
      await expect(row).toContainText('310 kcal')
      await expect(row).toContainText('12.5 g')
      await expect(page.getByText('Average of 1 logged day.')).toBeVisible()
      await expect(page.getByRole('rowheader', { name: 'Average' })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
