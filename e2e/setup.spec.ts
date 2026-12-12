import { expect, type Page, test } from '@playwright/test'

import { resetSetupUser } from './database'
import {
  expectNoAxeViolations,
  layoutUser,
  pickSegment,
  setupHeading,
  setupUser,
  signInAs,
} from './helpers'

// Phase 37: the first-run setup opens by itself for a user with no check-in, one step at a
// time, and can be skipped and reopened from Settings.

const stepHeading = (page: Page) => page.getByRole('heading', { level: 2 })

const fillProfile = async (page: Page) => {
  await page.getByLabel('Height (cm)').fill('172')
  await page.getByLabel('Birth date').fill('1991-03-14')
  await page.getByLabel('Female').check()
  await page.getByLabel(/^Light:/).check()
}

// Each test here changes the setup user's profile or the device's skip, so they run one at a
// time, and in the desktop project only, as the profile test does.
test.describe('the first-run setup', () => {
  test.describe.configure({ mode: 'serial' })

  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')

  test.beforeEach(() => {
    resetSetupUser()
  })

  test('opens at sign-in, goes through units and profile, and ends on Plan', async ({ page }) => {
    await signInAs(page, setupUser, { setup: 'keep' })
    await expect(setupHeading(page)).toBeVisible()
    await expect(page).toHaveURL(/#\/setup$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
    await expect(stepHeading(page)).toHaveText('Units')
    await expect(page.getByText('Step 1 of 2')).toBeAttached()

    // Units save as they're chosen, as in Settings.
    await pickSegment(page, 'Imperial (lb)')
    await pickSegment(page, 'Metric (kg)')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(stepHeading(page)).toHaveText('About you')
    await expect(page.getByText('Step 2 of 2')).toBeAttached()

    // Every field is needed for the first targets.
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByText('Choose one.')).toHaveCount(2)
    await expect(page).toHaveURL(/#\/setup$/)

    // Back keeps what was typed.
    await page.getByLabel('Height (cm)').fill('172')
    await page.getByRole('button', { name: 'Previous step' }).click()
    await expect(stepHeading(page)).toHaveText('Units')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByLabel('Height (cm)')).toHaveValue('172')

    await fillProfile(page)
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page).toHaveURL(/#\/plan$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()

    // Until the first check-in, Settings offers the setup again, and the profile is saved.
    await page.goto('./#/settings')
    await expect(page.getByRole('link', { name: /^Set up Calorithm/ })).toBeVisible()
    await page.goto('./#/settings/profile')
    await expect(page.getByLabel('Height (cm)')).toHaveValue('172')
  })

  test('can be skipped, stays closed, and reopens from Settings', async ({ page }) => {
    await signInAs(page, setupUser, { setup: 'keep' })
    await expect(setupHeading(page)).toBeVisible()
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(page).toHaveURL(/#\/log$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()

    // A new start of the app on this device remembers the skip.
    await page.goto('./')
    await expect(page.getByRole('region', { name: 'Breakfast' })).toBeVisible()
    await page.waitForTimeout(1_500)
    await expect(setupHeading(page)).toHaveCount(0)

    await page.goto('./#/settings')
    await page.getByRole('link', { name: /^Set up Calorithm/ }).click()
    await expect(setupHeading(page)).toBeVisible()
    await expect(stepHeading(page)).toHaveText('Units')
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the setup in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    // Opened by its address for the layout user, whose check-in keeps the setup from opening
    // by itself, so these run beside the tests above; nothing is saved.
    test('has no axe violations on either step', async ({ page }) => {
      await signInAs(page, layoutUser)
      await page.goto('./#/setup')
      await expect(stepHeading(page)).toHaveText('Units')
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Next' }).click()
      await expect(page.getByLabel('Height (cm)')).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
