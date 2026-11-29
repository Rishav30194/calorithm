import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { addDays } from './dates'
import { trend, type WeighIn } from './trend'
import { rangeStart, rangeStats, weightRanges } from './weightRange'

const today = '2026-11-29'

describe('rangeStart', () => {
  it('counts each fixed range back from today, today included', () => {
    expect(rangeStart('1w', today, '2020-01-01')).toBe('2026-11-23')
    expect(rangeStart('1m', today, '2020-01-01')).toBe('2026-10-31')
    expect(rangeStart('3m', today, '2020-01-01')).toBe('2026-09-01')
    expect(rangeStart('6m', today, '2020-01-01')).toBe('2026-06-01')
    expect(rangeStart('1y', today, '2020-01-01')).toBe('2025-11-30')
  })

  it('starts all at the first weigh-in, or today without one', () => {
    expect(rangeStart('all', today, '2024-03-02')).toBe('2024-03-02')
    expect(rangeStart('all', today, null)).toBe(today)
  })

  it('never starts after today, and each longer range starts no later', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), (back) => {
        const first = addDays(today, -back)
        const starts = weightRanges.map((range) => rangeStart(range, today, first))
        for (const start of starts) expect(start <= today).toBe(true)
        for (const [i, start] of starts.slice(1, -1).entries()) {
          expect(start <= (starts[i] ?? '')).toBe(true)
        }
      }),
    )
  })
})

describe('rangeStats', () => {
  const points = (weighIns: WeighIn[], from: string) => trend(weighIns, from, today)

  it('is empty without a weigh-in in the range', () => {
    const old = [{ date: '2026-01-01', kg: 80 }]
    expect(rangeStats(points(old, '2026-11-23'), '2026-11-23', today)).toEqual({
      weighIns: 0,
      averageKg: null,
      changeKg: null,
    })
  })

  it('has an average but no change with one weigh-in', () => {
    const weighIns = [{ date: '2026-11-25', kg: 80.37 }]
    expect(rangeStats(points(weighIns, '2026-11-23'), '2026-11-23', today)).toEqual({
      weighIns: 1,
      averageKg: 80.37,
      changeKg: null,
    })
  })

  // Hand-computed: the trend starts at 80 on the 23rd, then 80 + 0.1 × (81 − 80) = 80.1 on the
  // 25th and 80.1 + 0.1 × (79 − 80.1) = 79.99 on the 27th, carried to today: a change of −0.01.
  // The average of 80, 81, and 79 is 80; the weigh-in before the range is left out of it.
  it('averages the weigh-ins in the range, and takes the trend from the first to today', () => {
    const weighIns = [
      { date: '2026-11-01', kg: 90 },
      { date: '2026-11-23', kg: 80 },
      { date: '2026-11-25', kg: 81 },
      { date: '2026-11-27', kg: 79 },
    ]
    const all = trend(weighIns, '2026-11-01', today)
    const fromFirst = trend(weighIns.slice(1), '2026-11-23', today)
    expect(rangeStats(fromFirst, '2026-11-23', today)).toEqual({
      weighIns: 3,
      averageKg: 80,
      changeKg: -0.01,
    })
    // With the earlier weigh-in, the trend inside the range differs, and so does the change.
    const withHistory = rangeStats(all, '2026-11-23', today)
    expect(withHistory.averageKg).toBe(80)
    expect(withHistory.changeKg).not.toBe(-0.01)
  })

  it('lies between the lowest and highest weigh-in, for any weigh-ins', () => {
    const weighIn = fc.record({
      date: fc.integer({ min: 0, max: 400 }).map((back) => addDays(today, -back)),
      kg: fc.integer({ min: 3000, max: 20000 }).map((hundredths) => hundredths / 100),
    })
    fc.assert(
      fc.property(fc.array(weighIn), fc.integer({ min: 0, max: 400 }), (weighIns, back) => {
        const from = addDays(today, -back)
        const stats = rangeStats(trend(weighIns, from, today), from, today)
        const unique = new Map(weighIns.map((one) => [one.date, one.kg]))
        const inRange = [...unique].filter(([date]) => date >= from).map(([, kg]) => kg)
        expect(stats.weighIns).toBe(inRange.length)
        if (inRange.length === 0) return
        expect(stats.averageKg).toBeGreaterThanOrEqual(Math.min(...inRange))
        expect(stats.averageKg).toBeLessThanOrEqual(Math.max(...inRange))
        expect(stats.changeKg === null).toBe(inRange.length < 2)
      }),
    )
  })
})
