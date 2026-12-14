import { expect, type Page, test } from '@playwright/test'

import { expectNoAxeViolations, pickSegment, profileUser, setChip, signInAs } from './helpers'

const sectionTitles = {
  profile: 'Profile',
  goal: 'Goal and targets',
  'higher-days': 'Higher-calorie days',
} as const

// Signs in, unless already, and opens one of the profile's settings sections.
const openSection = async (page: Page, section: keyof typeof sectionTitles, signIn = true) => {
  if (signIn) await signInAs(page, profileUser)
  await page.goto(`./#/settings/${section}`)
  await expect(page.getByRole('heading', { name: sectionTitles[section], level: 1 })).toBeVisible()
}

const saveButton = (page: Page) => page.getByRole('button', { name: 'Save', exact: true })

const saved = async (page: Page) => {
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Saved.')
}

// Waits until the outbox is empty, so the saved profile reaches the server before the test ends.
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
          `calorithm-${profileUser.id}`,
        ),
      { timeout: 15_000 },
    )
    .toBe(0)
}

test.describe('the profile form', () => {
  // Each test writes the profile user's one profile row, so they run in one project, in turn.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')
  test.describe.configure({ mode: 'serial' })

  test('saves every setting, and keeps them across a reload', async ({ page }) => {
    // A random height and floor, so values left by an earlier run can't make the test pass.
    const height = String(150 + Math.floor(Math.random() * 50))
    const floor = String(1000 + Math.floor(Math.random() * 2000))
    // The profile user has no weigh-ins, so any goal weight is accepted.
    const goal = String(55 + Math.floor(Math.random() * 20))
    await openSection(page, 'profile')

    await page.getByLabel('Height (cm)').fill(height)
    await page.getByLabel('Birth date').fill('1990-04-12')
    await page.getByRole('radio', { name: 'Female' }).check()
    await page.getByRole('radio', { name: /^Light/ }).check()
    await saveButton(page).click()
    await saved(page)

    await openSection(page, 'goal', false)
    await pickSegment(page, 'Lose weight')
    await page.getByLabel('Amount a week (kg)').fill('0.4')
    await page.getByLabel('Goal weight (kg)').fill(goal)
    await page.getByLabel('Protein (g per kg of body weight)').selectOption('2')
    await page.getByLabel('Calorie floor (kcal)').fill(floor)
    await saveButton(page).click()
    await saved(page)
    await waitForSync(page)

    await page.reload()
    await expect(page.getByRole('radio', { name: 'Lose weight' })).toBeChecked()
    await expect(page.getByLabel('Amount a week (kg)')).toHaveValue('0.4')
    await expect(page.getByLabel('Goal weight (kg)')).toHaveValue(goal)
    await expect(page.getByLabel('Protein (g per kg of body weight)')).toHaveValue('2')
    await expect(page.getByLabel('Calorie floor (kcal)')).toHaveValue(floor)

    // Saving the goal left the profile section's values as saved.
    await openSection(page, 'profile', false)
    await expect(page.getByLabel('Height (cm)')).toHaveValue(height)
    await expect(page.getByLabel('Birth date')).toHaveValue('1990-04-12')
    await expect(page.getByRole('radio', { name: 'Female' })).toBeChecked()
    await expect(page.getByRole('radio', { name: /^Light/ })).toBeChecked()
  })

  // Phase 19: higher-calorie days reach the server and come back.
  test('saves higher-calorie days, and keeps them across a reload', async ({ page }) => {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    // A random day and extra, so values left by an earlier run can't make the test pass.
    const day = days[Math.floor(Math.random() * 7)] ?? 'Saturday'
    const extra = String(100 + Math.floor(Math.random() * 800))
    await openSection(page, 'higher-days')

    for (const name of days) await setChip(page, name, false)
    await setChip(page, day, true)
    await page.getByLabel('Extra kcal on each of these days').fill(extra)
    await saveButton(page).click()
    await saved(page)
    await waitForSync(page)

    await page.reload()
    await expect(page.getByRole('switch', { name: day })).toBeChecked()
    await expect(page.getByRole('switch', { checked: true })).toHaveCount(1)
    await expect(page.getByLabel('Extra kcal on each of these days')).toHaveValue(extra)

    // Phase 36 (decision 0087): the Settings list names the day, by its short name.
    await page.goto('./#/settings')
    await expect(
      page
        .getByRole('main')
        .getByRole('region', { name: 'Your plan' })
        .getByRole('link', { name: `Higher-calorie days ${day.slice(0, 3)}`, exact: true }),
    ).toBeVisible()
  })

  test('a new device shows the saved profile, not defaults', async ({ page, browser }) => {
    const floor = String(1000 + Math.floor(Math.random() * 2000))
    await openSection(page, 'goal')
    await page.getByLabel('Calorie floor (kcal)').fill(floor)
    await saveButton(page).click()
    await saved(page)
    await waitForSync(page)

    // A fresh context has no local database, like a second device.
    const other = await browser.newContext()
    const fresh = await other.newPage()
    await openSection(fresh, 'goal')
    await expect(fresh.getByLabel('Calorie floor (kcal)')).toHaveValue(floor)
    await other.close()
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the settings screens in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('have no axe violations, nor does the delete account dialog, with the forms’ errors showing', async ({
      page,
    }) => {
      await signInAs(page, profileUser)
      await page.goto('./#/settings')
      await expect(page.getByRole('link', { name: /^Account/ })).toBeVisible()
      await expectNoAxeViolations(page)
      for (const [slug, title] of [
        ['units', 'Units'],
        ['sync', 'Sync'],
        ['data', 'Your data'],
        ['about', 'About'],
        ['account', 'Account'],
      ] as const) {
        await page.goto(`./#/settings/${slug}`)
        await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
        await expectNoAxeViolations(page)
      }
      // Account, the last, opens the delete dialog; Cancel closes it.
      await page.getByRole('button', { name: 'Delete account' }).click()
      const deleteDialog = page.getByRole('dialog', { name: 'Delete your account?' })
      await expect(deleteDialog).toBeVisible()
      await expectNoAxeViolations(page)
      await deleteDialog.getByRole('button', { name: 'Cancel' }).click()
      await expect(deleteDialog).toHaveCount(0)

      // Nothing is saved: each form shows an error instead.
      await openSection(page, 'profile', false)
      await expectNoAxeViolations(page)
      await page.getByLabel('Height (cm)').fill('20')
      await saveButton(page).click()
      await expect(page.getByText('Enter a height from 100 to 250 cm.')).toBeVisible()
      await expectNoAxeViolations(page)

      // The height typed is unsaved, so going back asks first.
      await page.getByRole('link', { name: 'Back to settings' }).click()
      await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible()
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Leave' }).click()
      await page.getByRole('link', { name: /^Goal and targets/ }).click()
      await expect(page.getByRole('heading', { name: 'Goal and targets', level: 1 })).toBeVisible()
      await page.getByLabel('Calorie floor (kcal)').fill('800')
      await saveButton(page).click()
      await expect(page.getByText('Enter a whole number from 1000 to 3000.')).toBeVisible()
      await expect(page.getByRole('main').getByRole('status')).toHaveText('')
      await expectNoAxeViolations(page)

      await page.getByRole('link', { name: 'Back to settings' }).click()
      await page.getByRole('button', { name: 'Leave' }).click()
      await page.getByRole('link', { name: /^Higher-calorie days/ }).click()
      await expect(
        page.getByRole('heading', { name: 'Higher-calorie days', level: 1 }),
      ).toBeVisible()
      await setChip(page, 'Saturday', true)
      await page.getByLabel('Extra kcal on each of these days').fill('9999')
      await saveButton(page).click()
      await expect(page.getByText('Enter a whole number from 1 to 5000.')).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
