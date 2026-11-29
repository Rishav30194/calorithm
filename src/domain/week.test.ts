import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { daysBetween, weekdayOf } from './dates'
import { checkinInEffect, ringShare, weekDays } from './week'

const checkins = [{ date: '2026-11-14' }, { date: '2026-11-28' }, { date: '2026-11-21' }]

describe('weekDays', () => {
  it('is the seven days from Monday to Sunday', () => {
    expect(weekDays('2026-11-25')).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
  })
})

const day = fc
  .integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10))

describe('weekDays properties', () => {
  it('is 7 days in a row from a Monday, holding the day', () => {
    fc.assert(
      fc.property(day, (d) => {
        const days = weekDays(d)
        expect(days).toHaveLength(7)
        expect(weekdayOf(days[0] ?? '')).toBe(0)
        expect(days).toContain(d)
        for (const [i, next] of days.slice(1).entries()) {
          expect(daysBetween(days[i] ?? '', next)).toBe(1)
        }
      }),
    )
  })
})

describe('checkinInEffect', () => {
  it('is the latest on or before the day, for any check-ins in any order', () => {
    fc.assert(
      fc.property(fc.array(day.map((date) => ({ date }))), day, (list, d) => {
        const found = checkinInEffect(list, d)
        const before = list.filter((checkin) => checkin.date <= d).map((checkin) => checkin.date)
        expect(found?.date ?? null).toBe(before.length === 0 ? null : before.sort().at(-1))
      }),
    )
  })

  it('is the latest check-in on or before the day, in any order given', () => {
    expect(checkinInEffect(checkins, '2026-11-27')).toEqual({ date: '2026-11-21' })
    expect(checkinInEffect(checkins, '2026-11-28')).toEqual({ date: '2026-11-28' })
    expect(checkinInEffect(checkins, '2026-12-30')).toEqual({ date: '2026-11-28' })
  })

  it('is null before the first check-in', () => {
    expect(checkinInEffect(checkins, '2026-11-13')).toBeNull()
    expect(checkinInEffect([], '2026-11-13')).toBeNull()
  })
})

describe('ringShare', () => {
  it('is the share of the target eaten, full and over past it', () => {
    expect(ringShare(1000, 2000)).toEqual({ share: 0.5, over: false })
    expect(ringShare(2000, 2000)).toEqual({ share: 1, over: false })
    expect(ringShare(2500, 2000)).toEqual({ share: 1, over: true })
    expect(ringShare(0, 2000)).toEqual({ share: 0, over: false })
  })

  it('is always between 0 and 1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30000 }),
        fc.integer({ min: 1, max: 25000 }),
        (e, t) => {
          const { share, over } = ringShare(e, t)
          expect(share).toBeGreaterThanOrEqual(0)
          expect(share).toBeLessThanOrEqual(1)
          expect(over).toBe(e > t)
        },
      ),
    )
  })
})
