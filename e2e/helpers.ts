import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

// Tests that measure text against a 360-pixel screen need the iPhone's font, San Francisco,
// which only macOS has. CI's Linux machine draws wider text, with DejaVu Sans or Inter alike,
// and wraps lines that fit on the iPhone (phase 42). The local `check:full` runs these tests
// before every PR. Call it first in the test.
export const needsAppleFont = () =>
  test.skip(process.platform !== 'darwin', 'Measures text in San Francisco, which only macOS has')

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

// The units tests only.
export const unitsUser = {
  id: 'd0000000-0000-4000-8000-000000000004',
  email: 'units.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The profile form tests only; other tests only read its profile.
export const profileUser = {
  id: 'd0000000-0000-4000-8000-000000000005',
  email: 'profile.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

// The check-in tests only; its check-ins pile up between local runs.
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

// The account deletion test only: it deletes this user, and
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

// The setup tests only (phase 37): an empty profile and no check-in, so the first-run setup
// opens at sign-in. Only the setup's own tests change its profile and units.
export const setupUser = {
  id: 'd0000000-0000-4000-8000-000000000012',
  email: 'setup.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}

type SeedUser = typeof seedUser

// A wrong password never reaches the app, so there's no setup to wait for.
export const signIn = (page: Page, password = seedUser.password) =>
  signInAs(
    page,
    { ...seedUser, password },
    { setup: password === seedUser.password ? 'skip' : 'keep' },
  )

// The first-run setup opens about a second after sign-in for a user with no check-in (phase
// 37). Unless a test asks to keep it, sign-in waits for that and skips it, so every other test
// starts on the log as before.
export const signInAs = async (
  page: Page,
  user: SeedUser,
  { setup = 'skip' }: { setup?: 'skip' | 'keep' } = {},
) => {
  await page.goto('./')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  if (setup === 'skip') await skipSetup(page, user.id)
}

export const setupHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Set up Calorithm' })

// Whether this device has pulled check-ins and holds a live one: then the app has decided not to
// open the setup, as useOpenSetup does. Read from the device's own database, so the test agrees
// with the app even while another test saves a check-in on the server. indexedDB.open would
// create a database that doesn't exist yet, so it's looked for first.
const keepsSetupClosed = (page: Page, userId: string): Promise<boolean> =>
  page.evaluate(async (name) => {
    const names = (await indexedDB.databases()).map((db) => db.name)
    if (!names.includes(name)) return false
    return new Promise<boolean>((resolve) => {
      const request = indexedDB.open(name)
      request.onerror = () => resolve(false)
      request.onsuccess = () => {
        const db = request.result
        const done = (value: boolean) => {
          db.close()
          resolve(value)
        }
        if (
          !db.objectStoreNames.contains('sync_state') ||
          !db.objectStoreNames.contains('checkins')
        ) {
          done(false)
          return
        }
        const tx = db.transaction(['sync_state', 'checkins'], 'readonly')
        const state = tx.objectStore('sync_state').get('checkins')
        const rows = tx.objectStore('checkins').getAll()
        tx.oncomplete = () =>
          done(
            state.result?.lastPullAt != null &&
              rows.result.some((row: { deleted_at: unknown }) => row.deleted_at === null),
          )
        tx.onerror = () => done(false)
      }
    })
  }, `calorithm-${userId}`)

// Waits until the app has decided about the setup, and skips it if it opened.
export const skipSetup = async (page: Page, userId: string) => {
  const heading = setupHeading(page)
  await expect
    .poll(async () => (await heading.isVisible()) || (await keepsSetupClosed(page, userId)), {
      timeout: 15_000,
    })
    .toBe(true)
  if (await heading.isVisible()) {
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(heading).toBeHidden()
  }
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
