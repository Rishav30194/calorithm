import { expect, type Page, test } from '@playwright/test'

import {
  expectNoAxeViolations,
  signInAs,
  unitsUser,
  weighInThroughSheet,
  weightUser,
} from './helpers'

// The local database keeps rows between runs, and the phone and desktop projects share the
// weight user, so each test fixes the clock to its own random past day and deletes its
// weigh-ins at the end. A past moment never makes the session look expired.
const randomDayBetween = (from: number, days: number): string =>
  new Date(from + Math.floor(Math.random() * days) * 86_400_000).toISOString().slice(0, 10)

const randomPastDay = (): string => randomDayBetween(Date.UTC(2001, 0, 1), 8_800)

// The trend counts every earlier weigh-in, including any a failed test left behind, so the
// trend test uses days in 2000, before any other test's: from 2000-01-02, so the day before
// is still one the database accepts.
const randomDayIn2000 = (): string => randomDayBetween(Date.UTC(2000, 0, 2), 360)

// Matches formatDay in src/ui/weight/days.ts.
const shortDay = (page: Page, day: string): Promise<string> =>
  page.evaluate((date) => {
    const [year = 0, month = 1, dayOfMonth = 1] = date.split('-').map(Number)
    return new Intl.DateTimeFormat(navigator.language, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(new Date(year, month - 1, dayOfMonth))
  }, day)

const openWeight = async (page: Page, today: string, user = weightUser) => {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`))
  await signInAs(page, user)
  await page.goto('./#/weight')
  await expect(plus(page)).toBeVisible()
}

// The header's +, which opens the weigh-in sheet (phase 34).
const plus = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Weigh in' })
const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Weigh in' })

const daysBefore = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

const weighIn = weighInThroughSheet

// A listed weigh-in's row, a button named by its day, weight, and trend (decision 0082).
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const row = async (page: Page, day: string) =>
  page
    .getByRole('main')
    .getByRole('button', { name: new RegExp(`^${escaped(await shortDay(page, day))} `) })

// The weigh-in sheet as a row opens it.
const editSheet = async (page: Page, day: string) =>
  page.getByRole('dialog', { name: `Weigh-in for ${await shortDay(page, day)}` })

// Waits until the outbox is empty, so a test's cleanup reaches the server before it ends.
// Reads IndexedDB directly, so it doesn't depend on where the settings screen shows it.
const waitForSync = async (page: Page, userId: string) => {
  await expect
    .poll(
      () =>
        page.evaluate(
          (name) =>
            new Promise<number>((resolve, reject) => {
              const open = indexedDB.open(name)
              open.onerror = () => reject(open.error)
              open.onsuccess = () => {
                const count = open.result.transaction('outbox').objectStore('outbox').count()
                count.onsuccess = () => {
                  resolve(count.result)
                  open.result.close()
                }
                count.onerror = () => reject(count.error)
              }
            }),
          `calorithm-${userId}`,
        ),
      { timeout: 15_000 },
    )
    .toBe(0)
}

const remove = async (page: Page, day: string) => {
  await (await row(page, day)).click()
  await (await editSheet(page, day)).getByRole('button', { name: 'Remove' }).click()
  await expect(await row(page, day)).toHaveCount(0)
}

test('a second weigh-in on the same day replaces the first (phase 4 criterion)', async ({
  page,
}) => {
  const today = randomPastDay()
  await openWeight(page, today)

  await weighIn(page, today, '80.4')
  await expect(await row(page, today)).toContainText('80.4 kg')

  // The sheet says a save replaces the day's weigh-in as it opens on that day.
  await plus(page).click()
  await expect(
    sheetOf(page).getByText('This replaces the weigh-in already saved for this day.'),
  ).toBeVisible()
  await sheetOf(page).getByRole('button', { name: 'Close' }).click()
  await weighIn(page, today, '79.8')
  await expect(await row(page, today)).toHaveCount(1)
  await expect(await row(page, today)).toContainText('79.8 kg')

  // Survives a reload, so it was stored rather than only shown.
  await page.reload()
  await expect(await row(page, today)).toContainText('79.8 kg')

  await remove(page, today)
  await waitForSync(page, weightUser.id)
})

test('weigh-ins show the trend, the chart, and a summary', async ({ page }) => {
  const today = randomDayIn2000()
  const yesterday = daysBefore(today, 1)
  await openWeight(page, today)

  await weighIn(page, yesterday, '81')
  await weighIn(page, today, '80')

  // The trend: 81, then 81 + 0.1 × (80 − 81) = 80.9.
  // The first is the card's; the row's says it too.
  await expect(page.getByText('Trend 80.9 kg', { exact: true }).first()).toBeVisible()
  await expect(await row(page, today)).toHaveAccessibleName(/ 80 kg Trend 80\.9 kg$/)
  const chart = page.getByRole('region', { name: 'Weight chart' })
  await expect(chart).toContainText('weigh-ins between 80 kg and 81 kg')

  // The chart reads one day at a time: it starts on the latest weigh-in, a click near its left
  // edge picks the first day, and the keys move it.
  const todayLine = `${await shortDay(page, today)}: weighed 80 kg, trend 80.9 kg`
  const yesterdayLine = `${await shortDay(page, yesterday)}: weighed 81 kg, trend 81 kg`
  const slider = chart.getByRole('slider', { name: 'Day in the chart' })
  await expect(slider).toHaveAttribute('aria-valuetext', todayLine)
  // The same day shows on one line over the chart; the longest line also sits, unseen, under
  // it to hold its height.
  await expect(
    chart
      .getByText(`${await shortDay(page, today)} · 80 kg · trend 80.9 kg`, { exact: true })
      .filter({ visible: true }),
  ).toBeVisible()
  await slider.click({ position: { x: 2, y: 100 } })
  await expect(slider).toHaveAttribute('aria-valuetext', yesterdayLine)
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', todayLine)

  // The ranges start at 3 months; a week holds both weigh-ins too.
  await expect(page.getByRole('radio', { name: '3 months' })).toBeChecked()
  await page.getByText('1W', { exact: true }).click()
  await expect(page.getByRole('radio', { name: '1 week' })).toBeChecked()
  await expect(page.getByText('Average 80.5 kg')).toBeVisible()
  await expect(page.getByText('Down 0.1 kg over this range')).toBeVisible()

  // Editing a listed weigh-in changes it in place.
  await (await row(page, yesterday)).click()
  const dialog = await editSheet(page, yesterday)
  await dialog.getByLabel('Weight (kg)').fill('82')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(await row(page, yesterday)).toContainText('82 kg')

  await remove(page, today)
  await remove(page, yesterday)
  await waitForSync(page, weightUser.id)
})

test('older months open on demand, and a saved day opens its month', async ({ page }) => {
  const today = randomPastDay()
  // 40 days back is always an earlier month.
  const earlier = daysBefore(today, 40)
  await openWeight(page, today)
  await weighIn(page, today, '80')
  await weighIn(page, earlier, '81')
  await expect(await row(page, earlier)).toContainText('81 kg')

  // After a reload only the latest month is open.
  await page.reload()
  await expect(await row(page, today)).toBeVisible()
  await expect(await row(page, earlier)).toHaveCount(0)
  const month = await page.evaluate(
    (date) =>
      new Intl.DateTimeFormat(navigator.language, { month: 'long', year: 'numeric' }).format(
        new Date(`${date}T12:00:00`),
      ),
    earlier,
  )
  const heading = page.getByRole('button', { name: new RegExp(`^${month}`) })
  await expect(heading).toHaveAttribute('aria-expanded', 'false')
  await heading.click()
  await expect(await row(page, earlier)).toContainText('81 kg')
  await expectNoAxeViolations(page)

  await remove(page, earlier)
  await remove(page, today)
  await waitForSync(page, weightUser.id)
})

// Phase 34 criterion: the card and the header's + sit on the first screen, phone included.
test('weighing in starts from the first screen without scrolling', async ({ page }) => {
  const today = randomPastDay()
  await openWeight(page, today)
  const card = page.getByRole('heading', { name: 'Today’s weigh-in' })
  const cardButton = page.getByRole('main').getByRole('button', { name: 'Weigh in' })
  await expect(card).toBeInViewport()
  await expect(cardButton).toBeInViewport()
  await expect(plus(page)).toBeInViewport()

  // The card opens the sheet with the weight ready to type; Close saves nothing, and focus
  // goes to the header's +, which stays when a save takes the card away.
  await cardButton.click()
  await expect(sheetOf(page).getByLabel('Weight (kg)')).toBeFocused()
  await sheetOf(page).getByLabel('Weight (kg)').fill('80')

  // Browser back can still leave the screen, so a typed weight asks first.
  await page.evaluate(() => {
    window.location.hash = '#/log'
  })
  await page
    .getByRole('dialog', { name: 'Leave without saving?' })
    .getByRole('button', { name: 'Keep editing' })
    .click()
  await expect(sheetOf(page).getByLabel('Weight (kg)')).toHaveValue('80')

  await sheetOf(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheetOf(page)).toHaveCount(0)
  await expect(plus(page)).toBeFocused()
  // Only today's row: the other project's test can list its own weigh-in meanwhile.
  await expect(await row(page, today)).toHaveCount(0)

  // Today's weigh-in through the +, which takes the card away.
  await weighIn(page, today, '80')
  await expect(card).toHaveCount(0)
  await expect(await row(page, today)).toContainText('80 kg')

  await remove(page, today)
  await expect(card).toBeVisible()
  await waitForSync(page, weightUser.id)
})

// Phase 34 (decision 0082): a row opens the weigh-in sheet with its weight, and Remove removes
// it, giving focus to the header's + once the row is gone.
test('a listed weigh-in opens the sheet to change or remove it', async ({ page }) => {
  const today = randomPastDay()
  await openWeight(page, today)
  await weighIn(page, today, '80.4')

  const listed = await row(page, today)
  await listed.click()
  const sheet = await editSheet(page, today)
  await expect(sheet.getByLabel('Weight (kg)')).toHaveValue('80.4')
  await expect(sheet.getByLabel('Weight (kg)')).toBeFocused()
  // The day is fixed: no day row.
  await expect(sheet.getByRole('button', { name: /^Day / })).toHaveCount(0)
  await expectNoAxeViolations(page)

  // Close changes nothing and gives focus back to the row.
  await sheet.getByLabel('Weight (kg)').fill('81')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(listed).toBeFocused()
  await expect(listed).toContainText('80.4 kg')

  await listed.click()
  await sheet.getByRole('button', { name: 'Remove' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(listed).toHaveCount(0)
  await expect(plus(page)).toBeFocused()

  // Stored, not only hidden.
  await page.reload()
  await expect(plus(page)).toBeVisible()
  await expect(await row(page, today)).toHaveCount(0)
  await waitForSync(page, weightUser.id)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the weight screen has no axe violations in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    const today = randomPastDay()
    await openWeight(page, today)
    await expectNoAxeViolations(page)

    await weighIn(page, today, '80')
    await plus(page).click()
    await sheetOf(page).getByLabel('Weight (kg)').fill('5')
    await sheetOf(page).getByRole('button', { name: 'Save' }).click()
    await expect(sheetOf(page).getByText('Enter a weight between 20 kg and 400 kg.')).toBeVisible()
    await expectNoAxeViolations(page)
    await sheetOf(page).getByRole('button', { name: 'Close' }).click()

    await (await row(page, today)).click()
    await expect(await editSheet(page, today)).toBeVisible()
    await expectNoAxeViolations(page)
    await (await editSheet(page, today)).getByRole('button', { name: 'Close' }).click()

    await remove(page, today)
    await waitForSync(page, weightUser.id)
  })
}

test.describe('units', () => {
  // Changes the units user's profile, so only one project runs it, one test at a time.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')
  test.describe.configure({ mode: 'default' })

  const chooseUnits = async (page: Page, name: 'Metric (kg)' | 'Imperial (lb)') => {
    await page.goto('./#/settings/units')
    await page.getByRole('radio', { name }).check()
    await expect(page.getByRole('radio', { name })).toBeChecked()
    await page.goto('./#/weight')
    // The radio shows the choice before it's stored; the weight screen reads the stored unit,
    // and a unit change clears typed text, so typing must wait for the new unit's label.
    const unit = name === 'Metric (kg)' ? 'kg' : 'lb'
    await plus(page).click()
    await expect(sheetOf(page).getByLabel(`Weight (${unit})`)).toBeVisible()
    await sheetOf(page).getByRole('button', { name: 'Close' }).click()
  }

  test('switch without changing stored values (phase 4 criterion)', async ({ page }) => {
    const today = randomPastDay()
    await openWeight(page, today, unitsUser)
    await chooseUnits(page, 'Imperial (lb)')

    await weighIn(page, today, '180')
    await expect(await row(page, today)).toContainText('180 lb')

    // 180 lb is stored as 81.65 kg, shown with one decimal.
    await chooseUnits(page, 'Metric (kg)')
    await expect(await row(page, today)).toContainText('81.7 kg')

    await chooseUnits(page, 'Imperial (lb)')
    await expect(await row(page, today)).toContainText('180 lb')

    await remove(page, today)
    await chooseUnits(page, 'Metric (kg)')
    await waitForSync(page, unitsUser.id)
  })

  // Phase 34: the line over the chart fits on one line at 360 pixels in either unit, with a
  // wide day ("Wed, May 31") and three-digit weights. The trend must equal the weigh-in, so
  // the day is in 2000, before any day the switch test writes, as the trend test's are.
  test('the chart reads one day on one line at 360 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const today = '2000-05-31'
    await openWeight(page, today, unitsUser)
    const chart = page.getByRole('region', { name: 'Weight chart' })
    const oneLine = async (line: string) => {
      const shown = chart.getByText(line, { exact: true }).filter({ visible: true })
      await expect(shown).toBeVisible()
      const lines = await shown.evaluate((element) => {
        const height = element.getBoundingClientRect().height
        return Math.round(height / Number.parseFloat(getComputedStyle(element).lineHeight))
      })
      expect(lines).toBe(1)
    }

    for (const [name, unit] of [
      ['Imperial (lb)', 'lb'],
      ['Metric (kg)', 'kg'],
    ] as const) {
      await chooseUnits(page, name)
      await weighIn(page, today, '188.8')
      await oneLine(`${await shortDay(page, today)} · 188.8 ${unit} · trend 188.8 ${unit}`)
      // Screen readers still hear the whole sentence.
      await expect(chart.getByRole('slider', { name: 'Day in the chart' })).toHaveAttribute(
        'aria-valuetext',
        `${await shortDay(page, today)}: weighed 188.8 ${unit}, trend 188.8 ${unit}`,
      )
      await remove(page, today)
    }
    await waitForSync(page, unitsUser.id)
  })
})
