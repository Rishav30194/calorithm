import { readFile } from 'node:fs/promises'

import { expect, type Page, test } from '@playwright/test'

import {
  expectNoAxeViolations,
  openSettingsSection,
  secondUser,
  seedUser,
  signInAs,
} from './helpers'

const openSync = (page: Page) => openSettingsSection(page, 'Sync')
const openAccount = (page: Page) => openSettingsSection(page, 'Account')

const localDatabases = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await indexedDB.databases()).flatMap((db) => db.name ?? []))

const dbName = (user: { id: string }) => `calorithm-${user.id}`

// The units stored in a user's profile row on this device, or null before the row exists.
const storedUnits = (page: Page, user: { id: string }) =>
  page.evaluate(
    ({ name, id }) =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const row = open.result.transaction('profile').objectStore('profile').get(id)
          row.onsuccess = () => {
            resolve(row.result?.units ?? null)
            open.result.close()
          }
          row.onerror = () => reject(row.error)
        }
      }),
    { name: dbName(user), id: user.id },
  )

const signOutButton = (page: Page) => page.getByRole('button', { name: 'Sign out', exact: true })
const signInButton = (page: Page) => page.getByRole('button', { name: 'Sign in' })

// Sync case 14.
test('sign-out deletes the local database', async ({ page }) => {
  await signInAs(page, seedUser)
  await openSync(page)
  await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
  expect(await localDatabases(page)).toContain(dbName(seedUser))

  await openAccount(page)
  await signOutButton(page).click()

  await expect(signInButton(page)).toBeVisible()
  expect(await localDatabases(page)).not.toContain(dbName(seedUser))
})

// Another tab holds the database open; the delete must still go through.
test('sign-out deletes the database while another tab has it open', async ({ page }) => {
  await signInAs(page, seedUser)
  await openSync(page)
  await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
  const otherTab = await page.context().newPage()
  const errors: Error[] = []
  otherTab.on('pageerror', (error) => errors.push(error))
  await otherTab.goto('./#/settings/sync')
  await expect(otherTab.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })

  await openAccount(page)
  await signOutButton(page).click()

  await expect(signInButton(page)).toBeVisible()
  expect(await localDatabases(page)).not.toContain(dbName(seedUser))
  await expect(signInButton(otherTab)).toBeVisible()
  // The other tab must not have reopened, and so recreated, the deleted database.
  expect(await localDatabases(otherTab)).not.toContain(dbName(seedUser))
  expect(errors).toEqual([])
})

// Sync case 17.
test('a second user on the same device gets only their own database', async ({ page }) => {
  await signInAs(page, seedUser)
  await openSync(page)
  await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
  await openAccount(page)
  await signOutButton(page).click()
  await expect(signInButton(page)).toBeVisible()

  await signInAs(page, secondUser)
  await openAccount(page)
  await expect(page.getByText('second.user@calorithm.test')).toBeVisible()

  const names = (await localDatabases(page)).filter((name) => name.startsWith('calorithm-'))
  expect(names).toEqual([dbName(secondUser)])
})

test.describe('unsent changes at sign-out', () => {
  // These change the second user's profile; the phone project would race on the same row.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')
  test.describe.configure({ mode: 'serial' })

  // Signs in as the second user, goes offline, and changes units, leaving one unsent change.
  const leaveUnsentChange = async (page: Page) => {
    await signInAs(page, secondUser)
    await openSync(page)
    await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
    await openSettingsSection(page, 'Units')
    const current = (await page.getByRole('radio', { name: 'Metric (kg)' }).isChecked())
      ? 'Metric (kg)'
      : 'Imperial (lb)'
    const other = current === 'Metric (kg)' ? 'Imperial (lb)' : 'Metric (kg)'
    // Units can't change offline until the profile exists on this device, so one change
    // goes out online first. The stored row proves the write, and its outbox entry, landed;
    // the Sync screen may already show it sent, since a fast machine can send it before the
    // screen opens (CI did on 2026-12-05).
    await page.getByRole('radio', { name: other }).check()
    await expect
      .poll(() => storedUnits(page, secondUser))
      .toBe(other === 'Metric (kg)' ? 'metric' : 'imperial')
    await openSync(page)
    await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
    await page.context().setOffline(true)
    await openSettingsSection(page, 'Units')
    await page.getByRole('radio', { name: current }).check()
    await openSync(page)
    await expect(page.getByText('1 change waiting to sync')).toBeVisible()
    await openAccount(page)
  }

  const warning = (page: Page) =>
    page.getByRole('dialog', { name: 'Sign out and lose unsent changes?' })

  // Sync case 15.
  test('warns, exports, and keeps everything on cancel', async ({ page }) => {
    await leaveUnsentChange(page)

    await signOutButton(page).click()
    await expect(warning(page)).toBeVisible()
    await expect(warning(page)).toContainText('1 change hasn’t reached the server')

    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export changes' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toMatch(
      /^calorithm-unsent-changes-\d{4}-\d{2}-\d{2}\.json$/,
    )
    const file = JSON.parse(await readFile(await download.path(), 'utf8'))
    expect(file).toMatchObject({ format: 'calorithm-unsent-changes', version: 1 })
    expect(file.changes).toEqual([
      expect.objectContaining({
        table: 'profile',
        row: expect.objectContaining({ id: secondUser.id }),
      }),
    ])

    await page.keyboard.press('Escape')
    await expect(warning(page)).toHaveCount(0)
    expect(await localDatabases(page)).toContain(dbName(secondUser))

    await page.context().setOffline(false)
    await openSync(page)
    await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
  })

  test('deletes the unsent change when signing out anyway', async ({ page }) => {
    await leaveUnsentChange(page)

    await signOutButton(page).click()
    await page.getByRole('button', { name: 'Sign out anyway' }).click()

    await expect(signInButton(page)).toBeVisible()
    expect(await localDatabases(page)).not.toContain(dbName(secondUser))
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the warning has no axe violations in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await leaveUnsentChange(page)

      await signOutButton(page).click()
      await expect(warning(page)).toBeVisible()
      await expectNoAxeViolations(page)

      await page.getByRole('button', { name: 'Cancel' }).click()
      await page.context().setOffline(false)
      await openSync(page)
      await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
    })
  }
})
