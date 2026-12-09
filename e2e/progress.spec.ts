import { expect, type Page, test } from '@playwright/test'

import { clearDaysOf } from './database'
import { expectNoAxeViolations, seedUser, signIn } from './helpers'

// The local database keeps rows between runs, and the phone and desktop projects share the
// seed user. Each test gets its own past Wednesday, apart for each project, and clears the 35
// days before it to the end of its week first, so earlier runs never show up in its counts. A
// past moment never makes the session look expired.
const wednesdayFor = (slot: number, project: string): string => {
  // 2001-01-03 was a Wednesday; slots sit 10 weeks apart, and the projects 500 weeks apart.
  const weeks = (project === 'desktop' ? 500 : 0) + slot * 10
  const day = new Date(Date.UTC(2001, 0, 3) + weeks * 7 * 86_400_000).toISOString().slice(0, 10)
  clearDaysOf(seedUser.id, addDays(day, -35), addDays(day, 7))
  return day
}

const addDays = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

const unique = (name: string) =>
  `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const openProgress = async (page: Page, today: string) => {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`))
  await signIn(page)
  await page.goto('./#/progress')
  await expect(page.getByRole('heading', { name: 'This week', level: 2 })).toBeVisible()
}

const logOn = async (page: Page, day: string | null, name: string, kcal: string) => {
  await page.goto('./#/log/foods/new')
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Serving size').fill('40')
  await page.getByLabel('Serving unit').fill('bowl (40 g)')
  await page.getByLabel('kcal', { exact: true }).fill(kcal)
  await page.getByLabel('Protein (g)').fill('12.5')
  await page.getByLabel('Carbs (g)').fill('40')
  await page.getByLabel('Fat (g)').fill('8')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await page.goto(day ? `./#/log/day/${day}` : './#/log')
  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to Breakfast' })
  await picker.getByLabel('Search foods and recipes').fill(name)
  await picker.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(picker).toHaveCount(0)
}

test('the progress tab is in the bottom navigation', async ({ page }, testInfo) => {
  await openProgress(page, wednesdayFor(0, testInfo.project.name))
  const tab = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Progress' })
  await expect(tab).toHaveAttribute('aria-current', 'page')
  // Five tabs at 360 pixels still give each at least 44 by 44.
  const box = await tab.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)
})

test('an empty week and month say nothing is logged, with no chart', async ({ page }, testInfo) => {
  await openProgress(page, wednesdayFor(1, testInfo.project.name))
  await expect(page.getByText('Nothing logged this week yet.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'This week' }).getByRole('row')).toHaveCount(8)
  await expect(page.getByText('Nothing logged in the 30 days before today.')).toBeVisible()
  await expect(page.getByRole('main').locator('svg')).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`this week in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('shows a logged day and the average, with no axe violations', async ({
      page,
    }, testInfo) => {
      const today = wednesdayFor(colorScheme === 'light' ? 2 : 3, testInfo.project.name)
      await openProgress(page, today)
      await logOn(page, null, unique('Poha'), '310')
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

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the last 30 days in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('shows the average, the chart, and each day, with no axe violations', async ({
      page,
    }, testInfo) => {
      const today = wednesdayFor(colorScheme === 'light' ? 4 : 5, testInfo.project.name)
      await openProgress(page, today)
      await logOn(page, addDays(today, -1), unique('Upma'), '420')
      await page.goto('./#/progress')

      const intake = page.getByRole('region', { name: 'Last 30 days' })
      await expect(intake.getByText('Average 420 kcal over 1 logged day.')).toBeVisible()
      await expect(intake.locator('svg rect.fill-kcal')).toHaveCount(1)

      // The chart's slider starts on the latest logged day, yesterday.
      const slider = intake.getByRole('slider', { name: 'Day in the chart' })
      await expect(slider).toHaveAttribute('aria-valuenow', '30')
      await expect(slider).toHaveAttribute('aria-valuetext', /: 420 kcal eaten$/)
      await slider.focus()
      await page.keyboard.press('ArrowLeft')
      await expect(slider).toHaveAttribute('aria-valuetext', /: not logged$/)
      // A tap near the left edge picks the first day.
      await slider.click({ position: { x: 3, y: 20 } })
      await expect(slider).toHaveAttribute('aria-valuenow', '1')

      await intake.getByText('Show each day', { exact: true }).click()
      await expect(intake.getByRole('row')).toHaveCount(31)
      await expect(intake.getByRole('row').nth(1)).toContainText('420')
      await expectNoAxeViolations(page)
    })
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`habits in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('show today weighed in and marked complete, with no axe violations', async ({
      page,
    }, testInfo) => {
      const today = wednesdayFor(colorScheme === 'light' ? 6 : 7, testInfo.project.name)
      await openProgress(page, today)
      const weighIns = page.getByRole('region', { name: 'Weigh-ins' })
      const complete = page.getByRole('region', { name: 'Days marked complete' })
      await expect(weighIns).toContainText('0 of 7 this week · 0 of the last 30 days')
      await expect(weighIns.getByRole('cell')).toHaveCount(35)

      await page.goto('./#/weight')
      // The day field opens from the day button beside Save.
      await page.getByRole('button', { name: /^Day: / }).click()
      await page.getByLabel('Day', { exact: true }).fill(today)
      await page.getByLabel(/^Weight \((kg|lb)\)$/).fill('80')
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page.getByRole('main').getByRole('status')).toHaveText('Saved.')
      await page.goto('./#/log')
      // A switch since phase 32, its checkbox visually hidden: a tap on its title turns it on,
      // and it's enabled again once stored.
      const completeSwitch = page.getByRole('switch', { name: /^I logged everything/ })
      await page.getByText('I logged everything I ate this day', { exact: true }).click()
      await expect(completeSwitch).toBeChecked()
      await expect(completeSwitch).toBeEnabled()
      await page.goto('./#/progress')

      await expect(weighIns).toContainText('1 of 7 this week · 1 of the last 30 days')
      await expect(complete).toContainText('1 of 7 this week · 1 of the last 30 days')
      await expect(weighIns.getByText(/, weighed in, today$/)).toHaveCount(1)
      await expectNoAxeViolations(page)
    })
  })
}
