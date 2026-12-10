import { expect, type Page, test } from '@playwright/test'

import { checkinUser, expectNoAxeViolations, signInAs } from './helpers'

// Increased contrast (decision 0069): the iPhone's Increase Contrast setting matches
// prefers-contrast: more, which swaps in stronger tokens on the same page colors.
const token = (page: Page, name: string) =>
  page.evaluate(
    (property) => getComputedStyle(document.documentElement).getPropertyValue(property).trim(),
    `--${name}`,
  )

const pageColor = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

// The values src/index.css sets, so a missing or misplaced block fails here. The build
// keeps these six-digit values as written; the page color is read as the browser computes it.
const expected = {
  light: { normal: '#52525b', more: '#3f3f46', page: 'rgb(255, 255, 255)' },
  dark: { normal: '#9aa4a7', more: '#c4cccf', page: 'rgb(11, 15, 16)' },
} as const

const screens = [
  ['./#/log', 'Today', undefined],
  ['./#/progress', 'This week', 2],
  // Plan's first card: the targets, or a due check-in's card (phase 35).
  ['./#/plan', /^(Daily targets|Your check-in is)/, 2],
  ['./#/weight', 'Weight', 1],
] as const

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`increased contrast in the ${colorScheme} theme`, () => {
    test.use({ colorScheme, contrast: 'more' })

    // Reads only, so it runs in both projects.
    test('strengthens the colors, keeps the page color, and passes axe', async ({ page }) => {
      await signInAs(page, checkinUser)
      await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
      expect(await token(page, 'muted')).toBe(expected[colorScheme].more)
      expect(await pageColor(page)).toBe(expected[colorScheme].page)

      for (const [path, heading, level] of screens) {
        await page.goto(path)
        // First, since a due check-in's card and the targets both match Plan's pattern.
        await expect(
          page
            .getByRole('heading', { name: heading, ...(level === undefined ? {} : { level }) })
            .first(),
        ).toBeVisible()
        await expectNoAxeViolations(page)
      }
    })

    test('goes back to the usual colors without it', async ({ page }) => {
      await signInAs(page, checkinUser)
      await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
      await page.emulateMedia({ contrast: 'no-preference' })
      expect(await token(page, 'muted')).toBe(expected[colorScheme].normal)
    })
  })
}
