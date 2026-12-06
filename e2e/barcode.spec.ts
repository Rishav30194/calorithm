import { expect, test } from '@playwright/test'
import {
  answer,
  enterBarcode,
  found,
  json,
  notFound,
  openDay,
  openPicker,
  randomBarcode,
  randomDay,
} from './barcode'
import { entrancesDone, expectNoAxeViolations, signIn } from './helpers'

test('a pack found on Open Food Facts is checked, saved, and logged; a second lookup works offline', async ({
  page,
  context,
}) => {
  const code = randomBarcode()
  const calls = await answer(page, json(200, found))
  await signIn(page)
  await openDay(page, randomDay())

  const picker = await enterBarcode(page, code)
  await expect(picker.getByText(/^Found on Open Food Facts/)).toBeVisible()
  await expect(picker.getByRole('link', { name: '© Open Food Facts contributors' })).toBeVisible()
  await expect(picker.getByLabel('Name')).toHaveValue('Nutella')
  await expect(picker.getByLabel('kcal', { exact: true })).toHaveValue('539')
  await expect(picker.getByLabel('Barcode (optional)')).toHaveValue(code)
  await picker.getByRole('button', { name: 'Save and log' }).click()
  await expect(picker).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Lunch' })).toContainText('Nutella')

  // Only the barcode goes out, with the app named in X-User-Agent.
  expect(calls).toHaveLength(1)
  expect(calls[0]?.['x-user-agent']).toMatch(
    /^Calorithm\/\S+ \(https:\/\/github\.com\/Rishav30194\/calorithm\)$/,
  )

  await context.setOffline(true)
  const again = await enterBarcode(page, code)
  await expect(again.getByRole('heading', { name: 'Your foods with this barcode' })).toBeVisible()
  await again.getByRole('button', { name: /^Nutella/ }).click()
  await expect(again).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Lunch' }).getByText('Nutella')).toHaveCount(2)
  expect(calls).toHaveLength(1)
  await context.setOffline(false)
})

test('a pack Open Food Facts lists in g can be saved in ml with the same values', async ({
  page,
}) => {
  await answer(page, json(200, found))
  await signIn(page)
  await openDay(page, randomDay())

  const picker = await enterBarcode(page, randomBarcode())
  const measuredBy = picker.getByRole('group', { name: 'Measured by' })
  await expect(measuredBy.getByRole('radio', { name: 'Weight (g)' })).toBeChecked()
  const volume = measuredBy.getByRole('radio', { name: 'Volume (ml)' })
  await entrancesDone(page)
  const target = await measuredBy.locator('label', { hasText: 'Volume (ml)' }).boundingBox()
  expect(target?.height).toBeGreaterThanOrEqual(44)
  await volume.check()
  await expect(picker.getByLabel('Serving unit')).toHaveValue('ml')
  await expect(picker.getByLabel('kcal', { exact: true })).toHaveValue('539')
  await picker.getByRole('button', { name: 'Save and log' }).click()
  await expect(picker).toHaveCount(0)
  await page
    .getByRole('region', { name: 'Lunch' })
    .getByRole('button', { name: /^Nutella/ })
    .click()
  await expect(page.getByRole('dialog', { name: 'Nutella' }).getByLabel('Amount (ml)')).toHaveValue(
    '100',
  )
})

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`the unit choice in the ${scheme} theme`, () => {
    test.use({ colorScheme: scheme })

    test(`an entry measured in ml can be changed in fl oz, and keeps the same servings (${scheme})`, async ({
      page,
    }) => {
      await answer(page, json(200, found))
      await signIn(page)
      await openDay(page, randomDay())

      const picker = await enterBarcode(page, randomBarcode())
      await picker.getByRole('radio', { name: 'Volume (ml)' }).check()
      await picker.getByRole('button', { name: 'Save and log' }).click()
      await expect(picker).toHaveCount(0)

      const lunch = page.getByRole('region', { name: 'Lunch' })
      await lunch.getByRole('button', { name: /^Nutella/ }).click()
      const entry = page.getByRole('dialog', { name: 'Nutella' })
      const unit = entry.getByRole('group', { name: 'Unit' })
      await expect(unit.getByRole('radio', { name: 'ml', exact: true })).toBeChecked()
      await expect(unit.getByRole('radio', { name: 'g', exact: true })).toHaveCount(0)
      await entrancesDone(page)
      const target = await unit.locator('label', { hasText: 'fl oz' }).boundingBox()
      expect(target?.height).toBeGreaterThanOrEqual(44)
      await expectNoAxeViolations(page)

      // The label is tapped, as a person does; the radio under it is visually hidden.
      await unit.locator('label', { hasText: /^fl oz$/ }).click()
      await entry.getByLabel('Amount (fl oz)').fill('8')
      await unit.locator('label', { hasText: /^servings$/ }).click()
      await expect(entry.getByLabel('Servings', { exact: true })).toHaveValue('2.37')
      await entry.getByRole('button', { name: 'Save' }).click()
      await expect(entry).toHaveCount(0)

      await lunch.getByRole('button', { name: /^Nutella/ }).click()
      await expect(entry.getByLabel('Amount (ml)')).toHaveValue('237')
    })
  })
}

test('an unknown barcode opens an empty form with the barcode filled in', async ({ page }) => {
  const code = randomBarcode()
  await answer(page, json(404, notFound))
  await signIn(page)
  await openDay(page, randomDay())

  const picker = await enterBarcode(page, code)
  await expect(picker.getByText(/^Open Food Facts doesn’t have this barcode/)).toBeVisible()
  await expect(picker.getByLabel('Name')).toHaveValue('')
  await expect(picker.getByLabel('Barcode (optional)')).toHaveValue(code)
})

test('no network says so and offers entering the food by hand', async ({ page }) => {
  await answer(page, (route) => route.abort('internetdisconnected'))
  await signIn(page)
  await openDay(page, randomDay())

  const picker = await enterBarcode(page, randomBarcode())
  await expect(picker.getByText(/^Couldn’t reach Open Food Facts/)).toBeVisible()
  await expect(picker.getByRole('button', { name: 'Save and log' })).toBeVisible()
})

test('a mistyped barcode is caught before any lookup', async ({ page }) => {
  const calls = await answer(page, json(200, found))
  await signIn(page)
  await openDay(page, randomDay())

  const picker = await enterBarcode(page, '6291041500214')
  await expect(picker.getByLabel('Barcode', { exact: true })).toHaveAccessibleDescription(
    /last digit doesn’t match/,
  )
  expect(calls).toHaveLength(0)
})

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`barcode screens in the ${scheme} theme`, () => {
    test.use({ colorScheme: scheme })

    test('have no axe violations', async ({ page }) => {
      await answer(page, json(200, found))
      await signIn(page)
      await openDay(page, randomDay())
      const picker = await openPicker(page)
      await picker.getByRole('button', { name: 'Enter barcode' }).click()
      await expectNoAxeViolations(page)
      await picker.getByLabel('Barcode', { exact: true }).fill(randomBarcode())
      await picker.getByRole('button', { name: 'Look up' }).click()
      await expect(picker.getByText(/^Found on Open Food Facts/)).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
}
