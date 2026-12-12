import { type SetupStatus, setupStatus } from '@/domain/setup'

import { latestCheckin } from './checkins'
import type { LocalDb } from './db'
import { checkinsSpec } from './tables'

// Only this device remembers a skip (decision 0091): another device, or a new sign-in here,
// opens the setup again until the first check-in is saved.
export const skipSetup = async (db: LocalDb, day: string): Promise<void> => {
  await db.meta.put({ key: 'setupSkipped', value: day })
}

export const setupSkipped = async (db: LocalDb): Promise<boolean> =>
  (await db.meta.get('setupSkipped')) !== undefined

// `since`: the earliest pull that counts, as a time in milliseconds. Opening the setup at a start
// counts only that start's pull, since an older one may predate a check-in saved on another
// device; Settings' row counts any.
export const setupStatusOf = async (db: LocalDb, since = 0): Promise<SetupStatus> => {
  const [pulled, latest, skipped] = await Promise.all([
    db.sync_state.get(checkinsSpec.name),
    latestCheckin(db),
    setupSkipped(db),
  ])
  return setupStatus({
    pulled: pulled?.lastPullAt != null && pulled.lastPullAt >= since,
    hasCheckin: latest !== null,
    skipped,
  })
}
