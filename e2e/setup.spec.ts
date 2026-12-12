import { expect, type Page, test } from '@playwright/test'

import { resetSetupUser, writeLayoutHistory } from './database'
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

  // The phase's first criterion: a new user reaches saved targets through the setup alone.
  test('opens at sign-in, goes through every step, and saves the first targets', async ({
    page,
  }) => {
    await signInAs(page, setupUser, { setup: 'keep' })
    await expect(setupHeading(page)).toBeVisible()
    await expect(page).toHaveURL(/#\/setup$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
    await expect(stepHeading(page)).toHaveText('Units')
    await expect(page.getByText('Step 1 of 5')).toBeAttached()

    // Units save as they're chosen, as in Settings.
    await pickSegment(page, 'Imperial (lb)')
    await pickSegment(page, 'Metric (kg)')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(stepHeading(page)).toHaveText('About you')
    await expect(page.getByText('Step 2 of 5')).toBeAttached()

    // Every field is needed for the first targets.
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText('Choose one.')).toHaveCount(2)
    await expect(page).toHaveURL(/#\/setup$/)

    // Back keeps what was typed.
    await page.getByLabel('Height (cm)').fill('172')
    await page.getByRole('button', { name: 'Previous step' }).click()
    await expect(stepHeading(page)).toHaveText('Units')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByLabel('Height (cm)')).toHaveValue('172')

    await fillProfile(page)
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(stepHeading(page)).toHaveText('Your weight')
    await expect(page.getByText('Step 3 of 5')).toBeAttached()

    // The trend needs a weigh-in, so the first can't be left empty.
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText(/^Enter a weight between/)).toBeVisible()
    await page.getByLabel('Weight (kg)').fill('79.5')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(stepHeading(page)).toHaveText('Your goal')
    await expect(page.getByText('Step 4 of 5')).toBeAttached()

    // Back shows the saved weigh-in, which an empty field keeps.
    await page.getByRole('button', { name: 'Previous step' }).click()
    await expect(page.getByText(/^Latest weigh-in: 79\.5 kg, today\./)).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()

    // Only the goal's own fields; Keep starts at the trend weight.
    await expect(page.getByLabel('Weight to keep (kg)')).toHaveValue('79.5')
    await expect(page.getByLabel(/^Protein/)).toHaveCount(0)
    await pickSegment(page, 'Lose weight')
    await page.getByLabel('Amount a week (kg)').fill('0.5')
    await page.getByLabel('Goal weight (kg)').fill('74')
    await page.getByRole('button', { name: 'Next' }).click()

    // The first check-in's targets, worked out from what was just entered, then saved.
    await expect(stepHeading(page)).toHaveText('Your first targets')
    await expect(page.getByText('Step 5 of 5')).toBeAttached()
    await expect(page.getByText('First estimate')).toBeVisible()
    await expect(page.getByText(/^Heading for 74 kg/)).toBeVisible()
    await expectNoAxeViolations(page)
    await page.getByRole('button', { name: 'Save targets' }).click()
    await expect(page).toHaveURL(/#\/log$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
    const day = page.getByRole('region', { name: 'Day total' })
    await expect(day.getByText(/^Target [\d,]+ kcal$/)).toBeVisible()
    await expect(day.getByRole('link', { name: 'Continue setup' })).toHaveCount(0)

    // The check-in ends the setup: Settings no longer offers it, and Plan shows the check-in.
    await page.goto('./#/settings')
    await expect(page.getByRole('link', { name: /^Set up Calorithm/ })).toHaveCount(0)
    await page.goto('./#/plan')
    await expect(page.getByText(/^Last check-in: /)).toBeVisible()
    await page.goto('./#/settings/profile')
    await expect(page.getByLabel('Height (cm)')).toHaveValue('172')

    // The weigh-in and the goal are saved too.
    await page.goto('./#/settings/goal')
    await expect(page.getByLabel('Goal weight (kg)')).toHaveValue('74')
    await expect(page.getByLabel('Amount a week (kg)')).toHaveValue('0.5')
    await page.goto('./#/weight')
    await expect(page.getByText('79.5 kg').first()).toBeVisible()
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

    // Until the first check-in, Log's and Plan's dead ends lead back to it too.
    await page.goto('./#/log')
    await page
      .getByRole('region', { name: 'Day total' })
      .getByRole('link', { name: 'Continue setup' })
      .click()
    await expect(stepHeading(page)).toHaveText('Units')
    await page.goto('./#/plan')
    await page.getByRole('link', { name: 'Continue setup' }).click()
    await expect(stepHeading(page)).toHaveText('Units')
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the setup in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    // Opened by its address for the layout user, whose check-in keeps the setup from opening
    // by itself, so these run beside the tests above; nothing is saved.
    // The layout history gives the layout user a complete profile and weigh-ins, so Next
    // moves on without a save, and its check-in shows the last step as already set; Done
    // isn't pressed. The setup user's test runs axe on the first targets themselves.
    test.beforeAll(() => {
      writeLayoutHistory(layoutUser.id)
    })

    test('has no axe violations on any step', async ({ page }) => {
      await signInAs(page, layoutUser)
      await page.goto('./#/setup')
      await expect(stepHeading(page)).toHaveText('Units')
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Next' }).click()
      await expect(page.getByLabel('Height (cm)')).toBeVisible()
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Next' }).click()
      await expect(stepHeading(page)).toHaveText('Your weight')
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Next' }).click()
      await expect(stepHeading(page)).toHaveText('Your goal')
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: 'Next' }).click()
      await expect(stepHeading(page)).toHaveText('Your first targets')
      await expect(page.getByText('Your targets are already set.')).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
