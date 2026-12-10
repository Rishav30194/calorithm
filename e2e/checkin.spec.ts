import { expect, type Locator, type Page, test } from '@playwright/test'

import { checkinUser, expectNoAxeViolations, signInAs, weighInThroughSheet } from './helpers'

// Check-ins can't be deleted, and the local database keeps them between runs, so each test
// moves the clock 7 days past the latest stored check-in: a check-in is then always due.
const FIRST_DAY = '2090-01-06'

const addDays = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

const localDb = `calorithm-${checkinUser.id}`

// Reads the user's local check-ins once a pull has finished, so the server's are included.
const latestCheckinDate = async (page: Page): Promise<string | null> =>
  page.evaluate(
    (name) =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('checkins').objectStore('checkins').getAll()
          all.onsuccess = () => {
            const dates = (all.result as { date: string }[]).map((row) => row.date).sort()
            resolve(dates.at(-1) ?? null)
            open.result.close()
          }
          all.onerror = () => reject(all.error)
        }
      }),
    localDb,
  )

const waitForSync = async (page: Page) => {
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
          localDb,
        ),
      { timeout: 15_000 },
    )
    .toBe(0)
}

// Signs in on a fresh device, waits for the first pull, and fixes the clock to a day when a
// check-in is due. Returns that day.
const openOnDueDay = async (page: Page): Promise<string> => {
  await signInAs(page, checkinUser)
  await page.goto('./#/settings/sync')
  await expect(page.getByText(/^Last synced/)).toBeVisible({ timeout: 15_000 })
  const latest = await latestCheckinDate(page)
  const today = latest === null ? FIRST_DAY : addDays(latest, 7)
  await page.clock.setFixedTime(new Date(`${today}T12:00:00`))
  await page.reload()
  return today
}

const fillProfile = async (page: Page) => {
  await page.goto('./#/settings/profile')
  await page.getByLabel('Height (cm)').fill('175')
  await page.getByLabel('Birth date').fill('1990-04-12')
  await page.getByRole('radio', { name: 'Male', exact: true }).check()
  await page.getByRole('radio', { name: /^Moderate/ }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('main').getByRole('status').first()).toHaveText('Saved.')
}

const weighIn = async (page: Page, day: string) => {
  await page.goto('./#/weight')
  await weighInThroughSheet(page, day, '80')
}

const markComplete = async (page: Page, day: string) => {
  await page.goto(`./#/log/day/${day}`)
  // The switch's checkbox is visually hidden, so a tap on the row's title turns it on.
  const complete = page.getByRole('switch', { name: 'I logged everything I ate this day' })
  await page.getByText('I logged everything I ate this day', { exact: true }).click()
  await expect(complete).toBeChecked()
  await expect(complete).toBeEnabled()
}

// The Plan tab, by its exact name: "Plan, check-in due" while its badge shows (decision 0083).
const planTab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true })

// Phase 35 (decision 0084): walks the guided check-in from Start to Save, checking each step's
// place and focus, and running axe on it after `onStep`'s own checks. Returns the kcal target
// its save step shows.
const saveThroughSheet = async (
  page: Page,
  steps: number,
  onStep?: (step: number, sheet: Locator) => Promise<void>,
) => {
  await page.getByRole('button', { name: 'Start check-in' }).click()
  const sheet = page.getByRole('dialog', { name: 'Weekly check-in' })
  for (let step = 1; step <= steps; step++) {
    await expect(sheet.getByText(`Step ${step} of ${steps}`)).toBeAttached()
    await expect(sheet.getByRole('heading', { level: 3 })).toBeFocused()
    await onStep?.(step, sheet)
    await expectNoAxeViolations(page)
    if (step < steps) await sheet.getByRole('button', { name: 'Next' }).click()
  }
  const kcal = (await sheet.getByRole('definition').first().textContent()) ?? ''
  await sheet.getByRole('button', { name: 'Save check-in' }).click()
  await expect(sheet).toHaveCount(0)
  return kcal
}

const targetsShown = (page: Page) =>
  page.getByRole('region', { name: 'Daily targets' }).getByRole('definition').first()

test.describe('the weekly check-in', () => {
  // The tests share the user's check-ins, so they run in one project, in turn.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')
  test.describe.configure({ mode: 'serial' })

  test('saves targets that the log screen then shows', async ({ page }) => {
    const today = await openOnDueDay(page)
    await fillProfile(page)
    await weighIn(page, today)
    for (let days = 1; days <= 4; days++) await markComplete(page, addDays(today, -days))

    await page.goto('./#/plan')
    await expect(
      page.getByRole('heading', { level: 2, name: 'Your check-in is ready' }),
    ).toBeVisible()
    // Phase 35's first criterion: a due check-in badges its tab, and saving it clears the badge.
    await expect(planTab(page, 'Plan, check-in due')).toBeVisible()
    await expect(page.locator('[data-badge="due"]')).toBeVisible()
    await expectNoAxeViolations(page)
    const kcal = await saveThroughSheet(page, 4)
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Saved. Your targets are updated.',
    )
    await expect(page.getByText(/^Next check-in/)).toBeVisible()
    // Start went with the save, so focus moves to the new last check-in.
    await expect(page.getByText(/^Last check-in/).locator('..')).toBeFocused()
    await expect(targetsShown(page)).toHaveText(kcal)
    await expect(planTab(page, 'Plan')).toBeVisible()
    await expect(page.locator('[data-badge]')).toHaveCount(0)

    await page.goto('./#/log')
    // Phase 25: the summary card holds the targets.
    const bars = page.getByRole('region', { name: 'Day total' })
    await expect(bars.getByText('0 kcal', { exact: true })).toBeVisible()
    await expect(bars).toContainText(`Target ${kcal}`)

    // Phase 17: left instead of eaten, remembered on the device.
    await bars.getByText('Left', { exact: true }).click()
    await expect(bars.getByText(`${kcal} left`, { exact: true })).toBeVisible()
    await expectNoAxeViolations(page)
    await page.reload()
    await expect(bars.getByText(`${kcal} left`, { exact: true })).toBeVisible()
    await waitForSync(page)
  })

  // Phase 5 criterion: a week with fewer than 4 complete days leaves targets unchanged and
  // says why.
  test('a week with too few complete days keeps the targets and says why', async ({ page }) => {
    const today = await openOnDueDay(page)
    await page.emulateMedia({ colorScheme: 'dark' })
    // The badge shows on any screen while a check-in is due, here Settings.
    await expect(planTab(page, 'Plan, check-in due')).toBeVisible()
    await weighIn(page, today)

    await page.goto('./#/plan')
    const before = (await targetsShown(page).textContent()) ?? ''
    const kcal = await saveThroughSheet(page, 2, async (step, sheet) => {
      if (step === 1) {
        await expect(sheet).toContainText(
          'Skipped this week: only 0 of the last 7 days are marked complete, and the check-in needs at least 4. Your targets stay the same.',
        )
      }
    })
    expect(kcal).toBe(before)
    await expect(page.getByText(/^Next check-in/)).toBeVisible()
    await expect(targetsShown(page)).toHaveText(kcal)
    await waitForSync(page)
  })

  // Phase 18: keeping a weight starts at the trend, and the check-in explains the band.
  test('keeping a weight holds the trend inside its band and says so', async ({ page }) => {
    const today = await openOnDueDay(page)
    await weighIn(page, today)
    // Enough complete days that the week updates, not skips, and takes the new mode.
    for (let days = 1; days <= 4; days++) await markComplete(page, addDays(today, -days))
    await page.goto('./#/settings/goal')
    await page.getByRole('radio', { name: 'Keep my weight' }).check()
    // Every weigh-in is 80 kg, so the trend is too.
    await expect(page.getByLabel('Weight to keep (kg)')).toHaveValue('80')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('main').getByRole('status').first()).toHaveText('Saved.')

    await page.goto('./#/plan')
    await saveThroughSheet(page, 4, async (step, sheet) => {
      if (step === 3) await expect(sheet).toContainText('is between 78.8 kg and 81.2 kg')
    })
    await expect(page.getByText(/^Next check-in/)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Goal' })).toContainText(
      'is between 78.8 kg and 81.2 kg',
    )
    await waitForSync(page)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the check-in screen in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    // Reads only, so it runs in both projects.
    test('has no axe violations, nor does the log screen’s target area', async ({ page }) => {
      await signInAs(page, checkinUser)
      // Phase 35 (decision 0083): the old address opens Plan, and the address bar shows the new.
      await page.goto('./#/checkin')
      await expect(page).toHaveURL(/#\/plan$/)
      await expect(planTab(page, 'Plan').or(planTab(page, 'Plan, check-in due'))).toHaveAttribute(
        'aria-current',
        'page',
      )
      // Phase 35: the targets, or a due check-in's card, as Plan's first card.
      await expect(
        page.getByRole('heading', { level: 2, name: /^(Daily targets|Your check-in is)/ }).first(),
      ).toBeVisible()
      await expectNoAxeViolations(page)
      await page.goto('./#/log')
      await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
