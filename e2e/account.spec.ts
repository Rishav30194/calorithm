import { expect, type Page, test } from '@playwright/test'

import { restoreDeleteMeUser, serverRowsOf } from './database'
import {
  deleteMeUser,
  openSettingsSection,
  openSyncScreen,
  signInAs,
  weighInThroughSheet,
} from './helpers'

const localDatabases = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await indexedDB.databases()).flatMap((db) => db.name ?? []))

const deleteDialog = (page: Page) => page.getByRole('dialog', { name: 'Delete your account?' })

test.describe('deleting the account', () => {
  // Both projects would race to delete the same user.
  test.skip(({ isMobile }) => isMobile, 'Runs in the desktop project only')

  test('removes every row from the server and this device (phase 6)', async ({ page }) => {
    restoreDeleteMeUser()
    await signInAs(page, deleteMeUser)
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Weight' })
      .click()
    await weighInThroughSheet(page, null, '80')
    await openSyncScreen(page)
    await expect(page.getByText('Everything is synced')).toBeVisible({ timeout: 15_000 })
    expect(serverRowsOf(deleteMeUser.id)).toBeGreaterThan(1)

    await openSettingsSection(page, 'Account')
    await page.getByRole('button', { name: 'Delete account' }).click()
    await deleteDialog(page).getByLabel('Password').fill('Not-The-Password-1')
    await deleteDialog(page).getByRole('button', { name: 'Delete account' }).click()
    await expect(deleteDialog(page).getByRole('alert')).toHaveText(
      'That password isn’t right. Nothing was deleted.',
    )
    expect(serverRowsOf(deleteMeUser.id)).toBeGreaterThan(1)

    await deleteDialog(page).getByLabel('Password').fill(deleteMeUser.password)
    await deleteDialog(page).getByRole('button', { name: 'Delete account' }).click()

    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible({ timeout: 15_000 })
    expect(serverRowsOf(deleteMeUser.id)).toBe(0)
    expect(await localDatabases(page)).not.toContain(`calorithm-${deleteMeUser.id}`)

    // The account is gone, so sign-in fails and no setup opens.
    await signInAs(page, deleteMeUser, { setup: 'keep' })
    await expect(page.getByRole('alert')).toContainText('don’t match')
  })
})
