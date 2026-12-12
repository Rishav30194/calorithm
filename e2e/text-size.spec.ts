import { expect, type Locator, type Page, test } from '@playwright/test'

import { writeLayoutHistory } from './database'
import { entrancesDone, layoutUser, signInAs } from './helpers'

// Phase 29 criterion (decision 0061): the layout holds at the iPhone's larger text settings
// and at 200% zoom, with no clipped numbers or overlapping controls. Root sizes: the browser's
// 16, Apple's body text at its standard sizes from the default (17) to the largest (23),
// unverified on a device, and 200% of 16.
const sizes = ['16px', '17px', '19px', '21px', '23px', '32px'] as const

// Every screen with something its own content shows once loaded. Progress and weight show
// the layout user's synthetic history (writeLayoutHistory).
const screens: [string, string, (page: Page) => Locator][] = [
  ['log', './#/log', (page) => page.getByRole('region', { name: 'Breakfast' })],
  // Another day puts Today beside the day menu in the header (decision 0074); a Wednesday has
  // the longest English day name.
  [
    'log, another day',
    './#/log/day/2001-01-31',
    (page) => page.getByRole('link', { name: 'Today', exact: true }),
  ],
  // The intake chart shows only once the synced history has logged days in it.
  ['progress', './#/progress', (page) => page.getByRole('slider', { name: 'Day in the chart' })],
  ['weight', './#/weight', (page) => page.getByRole('slider', { name: 'Day in the chart' })],
  [
    'plan',
    './#/plan',
    (page) => page.getByRole('heading', { name: /^(Daily targets|Your check-in is)/ }).first(),
  ],
  ['foods', './#/log/foods', (page) => page.getByRole('searchbox', { name: 'Search foods' })],
  ['new food', './#/log/foods/new', (page) => page.getByRole('textbox', { name: 'Name' })],
  ['settings', './#/settings', (page) => page.getByRole('link', { name: /^Profile/ })],
  ['profile', './#/settings/profile', (page) => page.getByLabel('Height (cm)')],
  // The weekday chips go to one letter at large text and wrap rather than overflow.
  [
    'higher-calorie days',
    './#/settings/higher-days',
    (page) => page.getByRole('switch', { name: 'Saturday' }),
  ],
  ['account', './#/settings/account', (page) => page.getByRole('button', { name: 'Sign out' })],
  ['data', './#/settings/data', (page) => page.getByRole('button', { name: 'Export data' })],
  ['about', './#/settings/about', (page) => page.getByRole('region', { name: 'Privacy' })],
]

const setRoot = (page: Page, size: string) =>
  page.evaluate((root) => {
    document.documentElement.style.fontSize = root
  }, size)

// What's wrong with the page as laid out: anything in the content crossing its padding, or in
// the header or an open dialog crossing its edges; two controls overlapping; tab labels
// overlapping; or the week strip's rings, numbers, and dots overlapping. Screen reader only
// text, and sticky or fixed layers inside a region (a form's save bar floats over the content
// by design), are left out.
const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    // Inside a box clipped to a pixel: screen reader only, whether by the sr-only class or a
    // variant of it such as a stacked table's header row.
    const clipped = (element: Element) => {
      for (let at: Element | null = element; at; at = at.parentElement) {
        const box = at.getBoundingClientRect()
        if (box.width <= 1 && getComputedStyle(at).overflow === 'hidden') return true
      }
      return false
    }
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect()
      return (
        box.width > 1 &&
        box.height > 1 &&
        getComputedStyle(element).visibility !== 'hidden' &&
        !clipped(element)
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
        // A table cell's content can spill into the next cell without reaching the edge, as
        // can a segment's text into the next segment (decision 0070).
        if (
          element.matches('td, th, fieldset label') &&
          element.scrollWidth > element.clientWidth + 1
        )
          problems.push(`${name(element)} spills out of its cell`)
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
      // Each day's ring or its empty room, number, and dot, against all the others (phase 32).
      [
        'week strip part',
        [
          ...document.querySelectorAll(
            'nav[aria-label="This week"] :is(svg, [data-ring], [data-day-number], [data-dot])',
          ),
        ],
      ],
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

test.beforeAll(() => {
  writeLayoutHistory(layoutUser.id)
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
    // The intake chart's table of each day, closed at first.
    await page.goto('./#/progress')
    await setRoot(page, size)
    await page.locator('summary', { hasText: 'Show each day' }).click()
    await expect(page.locator('details[open]').getByRole('rowheader').first()).toBeVisible()
    await check('progress days')
    // The week strip's rings are checked for overlap, so they must be there.
    await page.goto('./#/log')
    await setRoot(page, size)
    await expect(page.locator('nav[aria-label="This week"] svg')).toHaveCount(7)
    await check('log again')
    await page.getByRole('button', { name: 'Add to Breakfast' }).click()
    await expect(page.getByRole('dialog', { name: 'Add to Breakfast' })).toBeVisible()
    await check('picker')
    // Phase 34: the weigh-in sheet, its day field open (decision 0081).
    await page.goto('./#/weight')
    await setRoot(page, size)
    await page.getByRole('banner').getByRole('button', { name: 'Weigh in' }).click()
    const sheet = page.getByRole('dialog', { name: 'Weigh in' })
    await sheet.getByRole('button', { name: /^Day / }).click()
    await expect(sheet.getByLabel('Day', { exact: true })).toBeVisible()
    await check('weigh-in sheet')
    // Phase 35: each step of the guided check-in (decision 0084). The layout user's only
    // check-in is from 2000, so one is always due; nothing is saved.
    await page.goto('./#/plan')
    await setRoot(page, size)
    await page.getByRole('button', { name: 'Start check-in' }).click()
    const checkin = page.getByRole('dialog', { name: 'Weekly check-in' })
    for (let step = 1; step <= 4; step++) {
      await expect(checkin.getByText(`Step ${step} of 4`)).toBeAttached()
      await check(`check-in step ${step}`)
      if (step < 4) await checkin.getByRole('button', { name: 'Next' }).click()
    }
    // Phase 37: each step of the first-run setup, opened by its address; nothing is saved.
    await page.goto('./#/setup')
    await setRoot(page, size)
    await expect(page.getByRole('heading', { level: 2, name: 'Units' })).toBeVisible()
    await check('setup units')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByLabel('Height (cm)')).toBeVisible()
    await check('setup profile')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Your weight' })).toBeVisible()
    await check('setup weigh-in')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Your goal' })).toBeVisible()
    await check('setup goal')
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Your first targets' })).toBeVisible()
    await check('setup targets')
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

    await page.goto('./#/progress')
    await setRoot(page, '17px')
    const kcal = page
      .getByRole('region', { name: 'This week' })
      .getByRole('columnheader', { name: 'Calories' })
    await expect.poll(async () => (await kcal.boundingBox())?.width ?? 0).toBeGreaterThan(1)
    await expect(habitNames(page)).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  }
  // One row of ranges where the screen has room for it.
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#/weight')
  await setRoot(page, '17px')
  const tops = await rangeTops(page)
  expect(new Set(tops).size).toBe(1)
})

// The visible day names over the weigh-ins grid; each also has a screen reader copy.
const habitNames = (page: Page) =>
  page.getByRole('region', { name: 'Weigh-ins' }).locator('thead span[aria-hidden="true"]:visible')

// The top of each weight range's button, rounded to a pixel.
const rangeTops = async (page: Page): Promise<number[]> => {
  const ranges = page.getByRole('group', { name: 'Range' }).locator('label')
  await expect(ranges).toHaveCount(6)
  return Promise.all(
    (await ranges.all()).map(async (range) => Math.round((await range.boundingBox())?.y ?? -1)),
  )
}

test('progress and weight stack at large text, and keep naming each value', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  await page.goto('./#/progress')
  await setRoot(page, '32px')
  const week = page.getByRole('region', { name: 'This week' })
  // The header row is kept for screen readers, and each value shows its column's name.
  const kcal = week.getByRole('columnheader', { name: 'Calories' })
  await expect(kcal).toBeAttached()
  const header = week.getByRole('rowgroup').first()
  await expect.poll(async () => (await header.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)
  await expect(week.getByRole('cell').getByText('Calories').first()).toBeVisible()
  // Every tr keeps its row role. Both counts are taken on each try, since a day can still
  // arrive while the screen fills in; counting the tr elements once failed under load.
  await expect
    .poll(async () => {
      const [rows, trs] = [await week.getByRole('row').count(), await week.locator('tr').count()]
      return rows === trs ? 'every tr is a row' : `${rows} rows for ${trs} tr elements`
    })
    .toBe('every tr is a row')
  await expect(habitNames(page)).toHaveText(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
  await expect(
    page.getByRole('region', { name: 'Weigh-ins' }).getByRole('columnheader').first(),
  ).toHaveAccessibleName(/^Mon/)

  await page.goto('./#/weight')
  await setRoot(page, '32px')
  expect(new Set(await rangeTops(page)).size).toBeGreaterThan(1)
  // A weigh-in row puts its weight under its day (decision 0082), and its name keeps the day,
  // the weight, and the trend.
  const weighIn = page
    .getByRole('region', { name: 'Weigh-ins' })
    .getByRole('button', { name: /^\S.* \d.*kg Trend \d.*kg$/ })
    .first()
  const day = await weighIn.locator('.font-medium').first().boundingBox()
  const weight = await weighIn.getByText(/kg$/).first().boundingBox()
  if (!day || !weight) throw new Error('no day or weight in the weigh-in row')
  expect(weight.y).toBeGreaterThanOrEqual(day.y + day.height - 1)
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

// Phase 33 review: at large text a menu's panel is wider than the room beside its button, so
// it moves in from the screen's edge rather than hiding its end, such as the current meal's
// check. Fixed layers are left out of layoutProblems, so the panels are measured here.
test('open menus stay on the screen at large text', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone width only')
  const panelOf = async (button: Locator) =>
    page.locator(`[id="${await button.getAttribute('aria-controls')}"]`)
  const onScreen = (panel: Locator) =>
    panel.evaluate((element) => {
      const box = element.getBoundingClientRect()
      return box.left >= 0 && box.right <= document.documentElement.clientWidth
    })

  await page.goto('./#/log')
  await setRoot(page, '32px')
  const day = page.getByRole('button', { name: 'Day options' })
  await day.click()
  const dayPanel = await panelOf(day)
  await expect(dayPanel).toBeVisible()
  await expect.poll(() => onScreen(dayPanel)).toBe(true)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  const title = page.getByRole('dialog').getByRole('heading', { level: 2 }).getByRole('button')
  await entrancesDone(page)
  await title.click()
  const meals = await panelOf(title)
  await expect(meals.getByRole('button', { name: 'Breakfast', exact: true })).toBeVisible()
  await expect.poll(() => onScreen(meals)).toBe(true)
})
