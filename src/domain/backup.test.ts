import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { EXPORT_REMINDER_DAYS, exportReminder } from './backup'
import { addDays } from './dates'

const day = fc
  .integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10))

const today = '2026-11-21'

describe('exportReminder', () => {
  it.each([
    {
      rule: 'is quiet on a device with no data and no export',
      lastExportDay: null,
      firstDataDay: null,
      reminder: null,
    },
    {
      rule: 'is quiet 30 days after the last export',
      lastExportDay: addDays(today, -30),
      firstDataDay: '2020-01-01',
      reminder: null,
    },
    {
      rule: 'counts from the last export',
      lastExportDay: addDays(today, -31),
      firstDataDay: '2020-01-01',
      reminder: { kind: 'stale', lastExportDay: addDays(today, -31) },
    },
    {
      rule: 'is quiet 30 days after the oldest data when nothing was ever exported',
      lastExportDay: null,
      firstDataDay: addDays(today, -30),
      reminder: null,
    },
    {
      rule: 'counts from the oldest data when nothing was ever exported',
      lastExportDay: null,
      firstDataDay: addDays(today, -31),
      reminder: { kind: 'never' },
    },
  ])('$rule', ({ lastExportDay, firstDataDay, reminder }) => {
    expect(exportReminder({ lastExportDay, firstDataDay, today })).toEqual(reminder)
  })

  it('shows exactly when more than the reminder period has passed', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: -400, max: 400 }), (since, age) => {
        const now = addDays(since, age)
        const due = age > EXPORT_REMINDER_DAYS
        expect(
          exportReminder({ lastExportDay: since, firstDataDay: null, today: now }) !== null,
        ).toBe(due)
        expect(
          exportReminder({ lastExportDay: null, firstDataDay: since, today: now }) !== null,
        ).toBe(due)
      }),
    )
  })
})
