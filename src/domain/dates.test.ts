import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { addDays, daysBetween, EARLIEST_DAY, isDay, weekdayOf, weekStart } from './dates'

const day = fc
  .integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10))

describe('addDays', () => {
  it('moves across month, year, and leap-day boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDays('2026-11-21', -60)).toBe('2026-09-22')
  })

  it('undoes itself and composes', () => {
    fc.assert(
      fc.property(
        day,
        fc.integer({ min: -400, max: 400 }),
        fc.integer({ min: -400, max: 400 }),
        (start, a, b) => {
          expect(addDays(addDays(start, a), -a)).toBe(start)
          expect(addDays(addDays(start, a), b)).toBe(addDays(start, a + b))
          expect(isDay(addDays(start, a))).toBe(true)
        },
      ),
    )
  })

  it('keeps calendar order', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: 1, max: 400 }), (start, n) => {
        expect(addDays(start, n) > start).toBe(true)
      }),
    )
  })
})

describe('isDay', () => {
  it('accepts real calendar days only', () => {
    expect(isDay('2026-11-21')).toBe(true)
    expect(isDay('2028-02-29')).toBe(true)
    expect(isDay('2027-02-29')).toBe(false)
    expect(isDay('2026-13-01')).toBe(false)
    expect(isDay('21/11/2026')).toBe(false)
  })
})

describe('EARLIEST_DAY', () => {
  it('is the first day the database accepts, and a real day', () => {
    expect(EARLIEST_DAY).toBe('2000-01-01')
    expect(isDay(EARLIEST_DAY)).toBe(true)
  })
})

describe('daysBetween', () => {
  it('counts calendar days from one date to another', () => {
    expect(daysBetween('2026-11-21', '2026-11-28')).toBe(7)
    expect(daysBetween('2026-11-28', '2026-11-21')).toBe(-7)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
  })

  it('undoes addDays', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: -400, max: 400 }), (start, days) => {
        expect(daysBetween(start, addDays(start, days))).toBe(days)
      }),
    )
  })
})

describe('weekdayOf', () => {
  it('counts from Monday as 0 to Sunday as 6', () => {
    // 2026-11-23 is a Monday.
    expect(weekdayOf('2026-11-23')).toBe(0)
    expect(weekdayOf('2026-11-28')).toBe(5)
    expect(weekdayOf('2026-11-29')).toBe(6)
    expect(weekdayOf('2000-01-01')).toBe(5)
  })

  it('moves on by one each day', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20_000 }), (offset) => {
        const day = addDays(EARLIEST_DAY, offset)
        expect(weekdayOf(addDays(day, 1))).toBe((weekdayOf(day) + 1) % 7)
      }),
    )
  })
})

describe('weekStart', () => {
  // 2026-11-29 is a Sunday, 2026-11-23 a Monday.
  it('is the Monday on or before the day', () => {
    expect(weekStart('2026-11-29')).toBe('2026-11-23')
    expect(weekStart('2026-11-23')).toBe('2026-11-23')
    expect(weekStart('2027-01-01')).toBe('2026-12-28')
  })

  it('is a Monday within the 6 days before', () => {
    fc.assert(
      fc.property(day, (d) => {
        const start = weekStart(d)
        expect(weekdayOf(start)).toBe(0)
        expect(daysBetween(start, d)).toBeGreaterThanOrEqual(0)
        expect(daysBetween(start, d)).toBeLessThanOrEqual(6)
      }),
    )
  })
})
