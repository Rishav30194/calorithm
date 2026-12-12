import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

// The synthetic users from supabase/seed.sql.
export const seedUser = {
  id: 'd0000000-0000-4000-8000-000000000001',
  email: 'seed.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

export const secondUser = {
  id: 'd0000000-0000-4000-8000-000000000002',
  email: 'second.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// Weight tests only; its units stay metric, since other tests flip the seed user's units.
export const weightUser = {
  id: 'd0000000-0000-4000-8000-000000000003',
  email: 'weight.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The units switch test only, in the desktop project.
export const unitsUser = {
  id: 'd0000000-0000-4000-8000-000000000004',
  email: 'units.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The profile form test only, in the desktop project; other projects only read its profile.
export const profileUser = {
  id: 'd0000000-0000-4000-8000-000000000005',
  email: 'profile.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The check-in tests only, in the desktop project; its check-ins pile up between local runs.
export const checkinUser = {
  id: 'd0000000-0000-4000-8000-000000000006',
  email: 'checkin.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// Receives imports in the backup tests; its data piles up between local runs.
export const importUser = {
  id: 'd0000000-0000-4000-8000-000000000007',
  email: 'import.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The account deletion test only, in the desktop project: it deletes this user, and
// e2e/database.ts puts it back before each run.
export const deleteMeUser = {
  id: 'd0000000-0000-4000-8000-000000000008',
  email: 'delete.me@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The log screen's fit test and the text-size test. Its one check-in, on 2000-01-01, puts
// targets on every later day. The fit test logs on far-past days, each project its own range;
// the text-size test fills the 30 days up to today (writeLayoutHistory in database.ts).
export const layoutUser = {
  id: 'd0000000-0000-4000-8000-000000000011',
  email: 'layout.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

type SeedUser = typeof seedUser

export const signIn = (page: Page, password = seedUser.password) =>
  signInAs(page, { ...seedUser, password })

export const signInAs = async (page: Page, user: SeedUser) => {
  await page.goto('./')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

// Waits for menus, dialogs, and sheets to finish their entrance (decision 0060): mid-way, a
// dialog is scaled down and a panel part transparent, which a size or contrast check would
// read. A skeleton's pulse never ends, so only finite animations are awaited.
export const entrancesDone = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )

export const expectNoAxeViolations = async (page: Page) => {
  await entrancesDone(page)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations).toEqual([])
}

// The Sync screen, which its Settings row opens only while there's a problem (decision 0088).
// A hash change, not a reload, so the app keeps its state and its sync in flight.
export const openSyncScreen = async (page: Page) => {
  await page.evaluate(() => {
    window.location.hash = '#/settings/sync'
  })
  await expect(page.getByRole('heading', { level: 1, name: 'Sync' })).toBeVisible()
}

// Settings is a list of sections, each its own screen (phase 27). Opens one from the tab bar,
// through the list, by its title.
export const openSettingsSection = async (page: Page, title: string) => {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Settings' })
    .click()
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(`^${title}`) })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

// Phase 34 (decision 0081): a weigh-in goes through the sheet that the header's + opens. Opens
// it on the weight screen, picks the day (null keeps today), saves, and waits for the sheet to
// close and the toast to show. The sync badge in the header is a status too, hence main's.
export const weighInThroughSheet = async (page: Page, day: string | null, weight: string) => {
  await page.getByRole('banner').getByRole('button', { name: 'Weigh in' }).click()
  const sheet = page.getByRole('dialog', { name: 'Weigh in' })
  if (day !== null) {
    await sheet.getByRole('button', { name: /^Day / }).click()
    await sheet.getByLabel('Day', { exact: true }).fill(day)
  }
  await sheet.getByLabel(/^Weight \((kg|lb)\)$/).fill(weight)
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Saved.')
}

// Turns a kit chip on or off. Its switch is visually hidden, so this taps the chip's label, as
// pickSegment does; check() and uncheck() time out on it.
export const setChip = async (page: Page, name: string, on: boolean) => {
  const chip = page.getByRole('switch', { name, exact: true })
  if ((await chip.isChecked()) !== on) await page.locator('label').filter({ has: chip }).click()
  if (on) await expect(chip).toBeChecked()
  else await expect(chip).not.toBeChecked()
}

// A kit SegmentedControl's radio is visually hidden, so check() can't click it: tap the
// segment, its label, and wait for the radio to be checked.
export const pickSegment = async (page: Page, name: string) => {
  const radio = page.getByRole('radio', { name, exact: true })
  await page.locator('label').filter({ has: radio }).click()
  await expect(radio).toBeChecked()
}
