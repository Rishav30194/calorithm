import { expect, type Locator, type Page, test } from '@playwright/test'

import { entrancesDone, layoutUser, signInAs } from './helpers'

// Phase 29 criterion (decision 0061): the layout holds at the iPhone's larger text settings
// and at 200% zoom, with no clipped numbers or overlapping controls. Root sizes: the browser's
// 16, Apple's body text at its standard sizes from the default (17) to the largest (23),
// unverified on a device, and 200% of 16.
const sizes = ['16px', '17px', '19px', '21px', '23px', '32px'] as const

// Screens whose layout PR 3 fixed, each with something its own content shows once loaded;
// progress and weight follow in PR 4.
const screens: [string, string, (page: Page) => Locator][] = [
  ['log', './#/log', (page) => page.getByRole('region', { name: 'Breakfast' })],
  ['check-in', './#/checkin', (page) => page.getByRole('heading', { name: 'Weekly check-in' })],
  ['foods', './#/log/foods', (page) => page.getByRole('searchbox', { name: 'Search foods' })],
  ['new food', './#/log/foods/new', (page) => page.getByRole('textbox', { name: 'Name' })],
  ['settings', './#/settings', (page) => page.getByRole('link', { name: /^Profile/ })],
  ['profile', './#/settings/profile', (page) => page.getByLabel('Height (cm)')],
  ['account', './#/settings/account', (page) => page.getByRole('button', { name: 'Sign out' })],
  ['data', './#/settings/data', (page) => page.getByRole('button', { name: 'Export data' })],
]

const setRoot = (page: Page, size: string) =>
  page.evaluate((root) => {
    document.documentElement.style.fontSize = root
  }, size)

// What's wrong with the page as laid out: anything in the content crossing its padding, or in
// the header or an open dialog crossing its edges; two controls overlapping; tab labels
// overlapping; or the week strip's rings overlapping. Screen reader only text, and sticky or
// fixed layers inside a region (a form's save bar floats over the content by design), are
// left out.
const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect()
      return (
        box.width > 1 &&
        box.height > 1 &&
        getComputedStyle(element).visibility !== 'hidden' &&
        !element.closest('.sr-only')
      )
    }
    const name = (element: Element) => {
      const box = element.getBoundingClientRect()
      const label = element.getAttribute('aria-label') ?? element.textContent ?? ''
      return `${element.tagName.toLowerCase()} "${label.trim().slice(0, 30)}" (${Math.round(box.left)} to ${Math.round(box.right)})`
    }
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1

    const dialog = document.querySelector('dialog[open]')
    // With a dialog open, the page under it doesn't count.
    const regions: [Element, boolean][] = dialog
      ? [[dialog, false]]
      : (
          [
            [document.querySelector('main'), true],
            [document.querySelector('header'), false],
          ] as const
        ).flatMap(([region, insidePadding]): [Element, boolean][] =>
          region ? [[region, insidePadding]] : [],
        )
    for (const [region, insidePadding] of regions) {
      const floating = (element: Element) => {
        for (let at: Element | null = element; at && at !== region; at = at.parentElement) {
          const { position } = getComputedStyle(at)
          if (position === 'sticky' || position === 'fixed') return true
        }
        return false
      }
      const style = getComputedStyle(region)
      const box = region.getBoundingClientRect()
      const left = box.left + (insidePadding ? Number.parseFloat(style.paddingLeft) : 0) - 1
      const right = box.right - (insidePadding ? Number.parseFloat(style.paddingRight) : 0) + 1
      const elements = [...region.querySelectorAll('*')].filter(
        (element) => shown(element) && !floating(element),
      )
      for (const element of elements) {
        const rect = element.getBoundingClientRect()
        if (rect.left < left || rect.right > right)
          problems.push(`${name(element)} crosses the edge`)
      }
      const controls = elements.filter(
        (element) =>
          element.matches('a, button, input, select, textarea, label') &&
          !(element instanceof HTMLInputElement && element.type === 'radio'),
      )
      controls.forEach((a, i) => {
        for (const b of controls.slice(i + 1)) {
          if (a.contains(b) || b.contains(a)) continue
          if (overlap(a.getBoundingClientRect(), b.getBoundingClientRect())) {
            problems.push(`${name(a)} overlaps ${name(b)}`)
          }
        }
      })
    }
    const groups = [
      ['tab label', [...document.querySelectorAll('nav[aria-label="Main"] a > span:last-child')]],
      ['week ring', [...document.querySelectorAll('nav[aria-label="This week"] svg')]],
    ] as const
    for (const [what, elements] of groups) {
      const visible = elements.filter(shown)
      visible.forEach((a, i) => {
        for (const b of visible.slice(i + 1)) {
          if (overlap(a.getBoundingClientRect(), b.getBoundingClientRect())) {
            problems.push(`${what} ${name(a)} overlaps ${name(b)}`)
          }
        }
      })
    }
    return problems
  })

test.beforeEach(async ({ page }) => {
  await signInAs(page, layoutUser)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

for (const size of sizes) {
  test(`every screen holds its layout with ${size} text`, async ({ page }) => {
    const found: string[] = []
    const check = async (where: string) => {
      await entrancesDone(page)
      found.push(...(await layoutProblems(page)).map((problem) => `${where}: ${problem}`))
    }
    for (const [screen, url, loaded] of screens) {
      await page.goto(url)
      await setRoot(page, size)
      await expect(loaded(page)).toBeVisible()
      await check(screen)
    }
    // The week strip's rings are checked for overlap, so they must be there.
    await page.goto('./#/log')
    await setRoot(page, size)
    await expect(page.locator('nav[aria-label="This week"] svg')).toHaveCount(7)
    await check('log again')
    await page.getByRole('button', { name: 'Add to Breakfast' }).click()
    await expect(page.getByRole('dialog', { name: 'Add to Breakfast' })).toBeVisible()
    await check('picker')
    expect(found).toEqual([])
  })
}

test('normal text keeps the tab labels and short day names, even 320 pixels wide', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('./#/log')
    await setRoot(page, '17px')
    const label = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Progress' })
      .getByText('Progress')
    await expect.poll(async () => (await label.boundingBox())?.width ?? 0).toBeGreaterThan(1)
    const monday = page.getByRole('navigation', { name: 'This week' }).getByRole('listitem').first()
    await expect(monday.getByText('Mon', { exact: true }).first()).toBeVisible()
  }
})

test('the tab labels give way to icons at large text, and keep naming the tabs', async ({
  page,
}, testInfo) => {
  // A desktop window fits the labels even at 200%.
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  await page.goto('./#/log')
  const tab = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Progress' })
  await setRoot(page, '32px')
  // Kept for screen readers only: Playwright counts a 1-pixel screen reader box as visible.
  await expect
    .poll(async () => (await tab.getByText('Progress').boundingBox())?.width ?? 0)
    .toBeLessThanOrEqual(1)
  await expect(tab).toHaveAccessibleName('Progress')
})

test('the week strip shows one letter per day at large text, and still says each day', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  await page.goto('./#/log')
  const monday = page.getByRole('navigation', { name: 'This week' }).getByRole('listitem').first()
  await setRoot(page, '32px')
  await expect(monday.getByText('M', { exact: true })).toBeVisible()
  await expect(monday.getByRole('link')).toHaveAccessibleName(/^Mon /)
})
