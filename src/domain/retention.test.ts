import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { needsFullResync, RETENTION_DAYS } from './retention'

const DAY = 86_400_000
const now = Date.UTC(2026, 10, 20)

describe('needsFullResync', () => {
  it.each([
    { rule: 'is true for a device that has never pulled', lastPull: null, full: true },
    {
      rule: 'is false within the retention window',
      lastPull: now - (RETENTION_DAYS - 1) * DAY,
      full: false,
    },
    {
      rule: 'is false at the end of the retention window',
      lastPull: now - RETENTION_DAYS * DAY,
      full: false,
    },
    {
      rule: 'is true past the retention window',
      lastPull: now - RETENTION_DAYS * DAY - 1,
      full: true,
    },
    { rule: 'is false for a pull time ahead of the clock', lastPull: now + DAY, full: false },
  ])('$rule', ({ lastPull, full }) => {
    expect(needsFullResync(lastPull, now)).toBe(full)
  })

  it('agrees with the age of the last pull', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 * DAY }), (age) => {
        expect(needsFullResync(now - age, now)).toBe(age > RETENTION_DAYS * DAY)
      }),
    )
  })
})
