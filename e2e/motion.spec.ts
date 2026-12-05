import { expect, type Page, test } from '@playwright/test'

import { signIn } from './helpers'

// Phase 29 (decision 0060): menus, dialogs, and sheets play a short entrance, and nothing
// animates or transitions with reduced motion on. The page records each animation and
// transition as it starts, since a 120 ms one can finish before a check reads
// document.getAnimations().
const recordAnimations = (page: Page) =>
  page.addInitScript(() => {
    const started: string[] = []
    Object.assign(window, { startedAnimations: started })
    document.addEventListener(
      'animationstart',
      (event) => started.push(event.animationName + event.pseudoElement),
      true,
    )
    document.addEventListener(
      'transitionstart',
      (event) => started.push(`transition ${event.propertyName}`),
      true,
    )
  })

const startedSince = async (page: Page, action: () => Promise<void>) => {
  await page.evaluate(() => {
    ;(window as unknown as { startedAnimations: string[] }).startedAnimations.length = 0
  })
  await action()
  // Past the longest entrance (200 ms), so every one that would start has started; with
  // reduced motion on, nothing may start in that time either.
  await page.waitForTimeout(400)
  return page.evaluate(() => [
    ...(window as unknown as { startedAnimations: string[] }).startedAnimations,
  ])
}

// Opens the day menu, the copy-a-day dialog from it, and then a meal's picker, returning the
// animations each started.
const openEach = async (page: Page) => {
  await signIn(page)
  await page.goto('./#/log')
  await expect(page.getByRole('button', { name: 'Add to Breakfast' })).toBeVisible()
  const menu = await startedSince(page, () =>
    page.getByRole('button', { name: 'Day options' }).click(),
  )
  const dialog = await startedSince(page, async () => {
    await page.getByRole('button', { name: 'Copy a day from…' }).click()
    await expect(page.getByRole('dialog', { name: 'Copy a day into this one' })).toBeVisible()
  })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const sheet = await startedSince(page, async () => {
    await page.getByRole('button', { name: 'Add to Breakfast' }).click()
    await expect(page.getByRole('dialog', { name: 'Add to Breakfast' })).toBeVisible()
  })
  return { menu, dialog, sheet }
}

test('menus, dialogs, and sheets play their entrance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await recordAnimations(page)
  const { menu, dialog, sheet } = await openEach(page)
  expect(menu).toContain('menu-in')
  expect(dialog).toEqual(expect.arrayContaining(['dialog-in', 'fade-in::backdrop']))
  expect(sheet).toEqual(expect.arrayContaining(['sheet-in', 'fade-in::backdrop']))
})

test('nothing animates with reduced motion on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await recordAnimations(page)
  const { menu, dialog, sheet } = await openEach(page)
  expect([...menu, ...dialog, ...sheet]).toEqual([])
})
