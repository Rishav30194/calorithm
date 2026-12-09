import { expect, test } from '@playwright/test'

import { expectNoAxeViolations, signIn } from './helpers'

test('a wrong password shows an error and stays on sign-in', async ({ page }) => {
  await signIn(page, 'Not-The-Password-1')

  await expect(page.getByRole('alert')).toContainText('don’t match')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled()
})

test('signing in shows the shell, tabs navigate, and sign-out returns to sign-in', async ({
  page,
}) => {
  await signIn(page)

  await expect(page.getByRole('heading', { name: 'Log' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Main' })

  await nav.getByRole('link', { name: 'Weight' }).click()
  await expect(page).toHaveURL(/#\/weight$/)
  await expect(page.getByRole('heading', { name: 'Weight' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Weight' })).toHaveAttribute('aria-current', 'page')

  // A refresh keeps both the screen and the session.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Weight' })).toBeVisible()

  await nav.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByText('seed.user@calorithm.test')).toBeVisible()
  await page.getByRole('link', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility in the ${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('the sign-in screen has no axe violations', async ({ page }) => {
      await page.goto('./')
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('the failed sign-in message has no axe violations', async ({ page }) => {
      await signIn(page, 'Not-The-Password-1')
      await expect(page.getByRole('alert')).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('every shell tab has no axe violations', async ({ page }) => {
      await signIn(page)
      for (const tab of ['Log', 'Weight', 'Check-in', 'Settings']) {
        await page.getByRole('navigation').getByRole('link', { name: tab }).click()
        // Exact, because a due check-in adds a "Weekly check-in" heading to the Check-in tab.
        await expect(page.getByRole('heading', { name: tab, exact: true })).toBeVisible()
        await expectNoAxeViolations(page)
      }
    })
  })
}

// Phase 24: each tab keeps its scroll position; inner screens open at the top. A short window
// makes the log screen scroll even with nothing logged.
test('each tab keeps its scroll position, and inner screens open at the top', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 })
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Log' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Main' })
  const scrollY = () => page.evaluate(() => window.scrollY)
  // The meals render after the day loads, and the header's sync badge goes once the first
  // sync ends; both change the page's height, so scroll once they've settled.
  await expect(page.getByRole('region', { name: 'Snacks' })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('status')).toHaveCount(0)

  await page.evaluate(() => window.scrollTo(0, 300))
  await expect.poll(scrollY).toBe(300)

  await nav.getByRole('link', { name: 'Weight' }).click()
  await expect(page.getByRole('heading', { name: 'Weight' })).toBeVisible()
  await expect.poll(scrollY).toBe(0)

  await nav.getByRole('link', { name: 'Log' }).click()
  await expect(page.getByRole('heading', { name: 'Log' })).toBeVisible()
  await expect.poll(scrollY).toBe(300)

  // Foods, an inner screen of Settings (decision 0078), opens at the top, and back to
  // Settings returns to its place. Foods opens through its link's address, since a click
  // could first scroll the link into view.
  await nav.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  const foods = await page
    .getByRole('main')
    .getByRole('link', { name: /^Foods/ })
    .getAttribute('href')
  await page.evaluate(() => window.scrollTo(0, 100))
  await expect.poll(scrollY).toBe(100)
  // The scroll event that saves the position comes on the next frame; the address changing
  // in the same frame, as no reader could, would leave it unsaved.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await page.evaluate((hash) => {
    window.location.hash = hash ?? ''
  }, foods)
  await expect(page.getByRole('heading', { name: 'Foods', level: 1 })).toBeVisible()
  await expect.poll(scrollY).toBe(0)
  await page.getByRole('link', { name: 'Back to settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect.poll(scrollY).toBe(100)
})
