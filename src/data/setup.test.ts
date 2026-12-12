import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { CheckinFields } from '@/domain/checkin'
import { exportReminderOn, lastExportDay, recordExport } from './backup/reminder'
import { saveCheckin } from './checkins'
import type { LocalDb } from './db'
import { setupSkipped, setupStatusOf, skipSetup } from './setup'
import { closeAll, manualClock, openDb, userId } from './sync/testing/fixtures'

let db: LocalDb

beforeEach(() => {
  db = openDb('calorithm-test-setup')
})

afterEach(closeAll)

const today = '2026-12-12'

// As a finished pull of the checkins table leaves it.
const pulled = () =>
  db.sync_state.put({ table: 'checkins', cursor: null, lastPullAt: 1, unreadable: [] })

const fields: CheckinFields = {
  date: today,
  status: 'updated',
  skipReason: null,
  method: 'adaptive',
  previousMaintenanceKcal: 2500,
  rawMaintenanceKcal: 2400,
  maintenanceKcal: 2450,
  kcalTarget: 1900,
  proteinTargetG: 147.6,
  trendWeightKg: 82,
  trendChangeKg: -1.2,
  windowDays: 28,
  completeDaysInWindow: 24,
  averageIntakeKcal: 2120,
  completeDaysInWeek: 6,
  goalRateRequestedKgPerWeek: -0.5,
  goalRateAppliedKgPerWeek: -0.5,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
  floorApplied: false,
  rateCapped: false,
  goalMode: null,
  targetWeightKg: null,
}

describe('skipSetup and setupSkipped', () => {
  it('remembers a skip on this device', async () => {
    expect(await setupSkipped(db)).toBe(false)
    await skipSetup(db, today)
    expect(await setupSkipped(db)).toBe(true)
  })

  it('keeps the last export beside it', async () => {
    await recordExport(db, '2026-12-01')
    await skipSetup(db, today)
    expect(await lastExportDay(db)).toBe('2026-12-01')
    expect(await exportReminderOn(db, today)).toBeNull()
  })
})

describe('setupStatusOf', () => {
  it('waits until check-ins have been pulled once', async () => {
    expect(await setupStatusOf(db)).toEqual({ kind: 'waiting' })
    await db.sync_state.put({ table: 'checkins', cursor: null, lastPullAt: null, unreadable: [] })
    expect(await setupStatusOf(db)).toEqual({ kind: 'waiting' })
  })

  it('is needed after a pull finds no check-in, and says whether it was skipped', async () => {
    await pulled()
    expect(await setupStatusOf(db)).toEqual({ kind: 'needed', skipped: false })
    await skipSetup(db, today)
    expect(await setupStatusOf(db)).toEqual({ kind: 'needed', skipped: true })
  })

  // At a later start, the last pull may be from an earlier session; a check-in saved on another
  // device since then isn't here yet.
  it('counts only a pull since the given time', async () => {
    await db.sync_state.put({ table: 'checkins', cursor: null, lastPullAt: 1_000, unreadable: [] })
    expect(await setupStatusOf(db, 1_001)).toEqual({ kind: 'waiting' })
    expect(await setupStatusOf(db, 1_000)).toEqual({ kind: 'needed', skipped: false })
  })

  it('is done once a check-in is saved, even before a pull', async () => {
    await saveCheckin(db, manualClock().clock, userId, fields)
    expect(await setupStatusOf(db)).toEqual({ kind: 'done' })
  })
})
