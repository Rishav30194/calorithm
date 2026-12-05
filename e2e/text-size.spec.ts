import { expect, type Page, test } from '@playwright/test'

import { entrancesDone, layoutUser, signInAs } from './helpers'

// Phase 29 criterion (decision 0061): the layout holds at the iPhone's larger text settings
// and at 200% zoom, with no clipped numbers or overlapping controls. Root sizes: Apple's body
// text at its default (17), largest standard (23), and 200% of the browser's 16.
const sizes = ['17px', '23px', '32px'] as const

// Screens whose layout PR 3 fixed; progress and weight follow in PR 4.
const screens = [
  ['log', './#/log'],
  ['check-in', './#/checkin'],
  ['foods', './#/log/foods'],
  ['new food', './#/log/foods/new'],
  ['settings', './#/settings'],
  ['profile', './#/settings/profile'],
  ['account', './#/settings/account'],
] as const

type Problem = string

// What's wrong with the page as laid out: anything in the content crossing its padding, two
// controls overlapping, tab labels overlapping, or the week strip's rings overlapping. Screen
// reader only text is left out.
const layoutProblems = (page: Page): Promise<Problem[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    const main = document.querySelector('main')
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return (
        box.width > 1 &&
        box.height > 1 &&
        style.visibility !== 'hidden' &&
        !element.closest('.sr-only') &&
        !element.closest('[aria-hidden="true"] .sr-only')
      )
    }
    const name = (element: Element) => {
      const box = element.getBoundingClientRect()
      const where = `${Math.round(box.left)} to ${Math.round(box.right)}`
      const label = element.getAttribute('aria-label') ?? element.textContent ?? ''
      return `${element.tagName.toLowerCase()} "${label.trim().slice(0, 30)}" (${where})`
    }
    // A sticky or fixed layer, such as a form's save bar, floats over the content by design.
    const floating = (element: Element) => {
      for (let at: Element | null = element; at && at !== main; at = at.parentElement) {
        const { position } = getComputedStyle(at)
        if (position === 'sticky' || position === 'fixed') return true
      }
      return false
    }
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1

    if (main) {
      const style = getComputedStyle(main)
      const box = main.getBoundingClientRect()
      const left = box.left + Number.parseFloat(style.paddingLeft) - 1
      const right = box.right - Number.parseFloat(style.paddingRight) + 1
      for (const element of main.querySelectorAll('*')) {
        if (!shown(element) || floating(element)) continue
        const rect = element.getBoundingClientRect()
        if (rect.left < left || rect.right > right)
          problems.push(`${name(element)} crosses the edge`)
      }
      const controls = [...main.querySelectorAll('a, button, input, select, textarea, label')]
        .filter((element) => shown(element) && !floating(element))
        .filter((element) => !(element instanceof HTMLInputElement && element.type === 'radio'))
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
      ['week ring', [...document.querySelectorAll('nav[aria-label="Week"] svg')]],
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
    for (const [screen, url] of screens) {
      await page.goto(url)
      await page.evaluate((root) => {
        document.documentElement.style.fontSize = root
      }, size)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // Each screen's own content, not its skeleton.
      await expect(page.locator('[data-skeleton]')).toHaveCount(0)
      await entrancesDone(page)
      found.push(...(await layoutProblems(page)).map((problem) => `${screen}: ${problem}`))
    }
    expect(found).toEqual([])
  })
}

test('the tab labels give way to icons at large text, and keep naming the tabs', async ({
  page,
}, testInfo) => {
  // A desktop window fits the labels even at 200%.
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  await page.goto('./#/log')
  const tab = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Progress' })
  await expect(tab.getByText('Progress')).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px'
  })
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
  await expect(monday.getByText('Mon', { exact: true }).first()).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px'
  })
  await expect(monday.getByText('M', { exact: true })).toBeVisible()
  await expect(monday.getByRole('link')).toHaveAccessibleName(/^Mon /)
})
