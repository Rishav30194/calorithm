import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { daysBetween, weekdayOf } from './dates'
import { kcalBand } from './targets'
import { checkinInEffect, meter, weekDays } from './week'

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

  // The latest check-in on or before the day, in any order given; null before the first.
  it.each([
    ['the check-ins', checkins, '2026-11-27', { date: '2026-11-21' }],
    ['the check-ins', checkins, '2026-11-28', { date: '2026-11-28' }],
    ['the check-ins', checkins, '2026-12-30', { date: '2026-11-28' }],
    ['the check-ins', checkins, '2026-11-13', null],
    ['no check-ins', [], '2026-11-13', null],
  ])('with %s, on %s, is %o', (_, list, day, found) => {
    expect(checkinInEffect(list, day)).toEqual(found)
  })
})

// Phase 30: how a bar or ring is drawn, in the same bands as the words (decision 0066).
describe('meter', () => {
  it('fills the share eaten under the target, full on it, and scales to the amount past it', () => {
    expect(meter(1000, 2000)).toEqual({ kind: 'under', share: 0.5 })
    expect(meter(0, 2000)).toEqual({ kind: 'under', share: 0 })
    expect(meter(2000, 2000)).toEqual({ kind: 'on' })
    expect(meter(2100, 2000)).toEqual({ kind: 'on' })
    expect(meter(2500, 2000)).toEqual({ kind: 'over', targetShare: 0.8 })
  })

  // Targets come from a calorie floor of at least 1,000 kcal, so this is only a guard.
  it('draws an empty meter without a positive target', () => {
    expect(meter(0, 0)).toEqual({ kind: 'under', share: 0 })
    expect(meter(1500, 0)).toEqual({ kind: 'under', share: 0 })
  })

  it('keeps every share between 0 and 1, and puts the target before the end when over', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30000 }),
        fc.integer({ min: 1, max: 25000 }),
        (e, t) => {
          const result = meter(e, t)
          switch (result.kind) {
            case 'under':
              expect(result.share).toBeGreaterThanOrEqual(0)
              expect(result.share).toBeLessThan(1)
              expect(e).toBeLessThan(t)
              break
            case 'on':
              expect(kcalBand(e, t).band).toBe('on')
              break
            case 'over':
              expect(result.targetShare).toBeGreaterThan(0)
              expect(result.targetShare).toBeLessThan(1)
              expect(kcalBand(e, t).band).toBe('over')
              break
          }
        },
      ),
    )
  })
})
