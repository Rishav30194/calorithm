import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { ticks } from './ticks'

describe('ticks', () => {
  it.each([
    // The intake chart's scale tops, from 0, with up to 5 lines.
    [0, 500, 5, [0, 200, 400]],
    [0, 1500, 5, [0, 500, 1000, 1500]],
    [0, 2000, 5, [0, 500, 1000, 1500, 2000]],
    [0, 2500, 5, [0, 1000, 2000]],
    [0, 3000, 5, [0, 1000, 2000, 3000]],
    [0, 4500, 5, [0, 1000, 2000, 3000, 4000]],
    // Ranges that don't start at a round value, as weights do.
    [79.3, 80.6, 4, [79.5, 80, 80.5]],
    [71.2, 84.9, 5, [72.5, 75, 77.5, 80, 82.5]],
  ])('from %d to %d with up to %d lines is %j', (low, high, maxCount, expected) => {
    expect(ticks(low, high, maxCount)).toEqual(expected)
  })

  it('skips steps under minStep', () => {
    // 0.25 would give 79.75 and 80.25, which a one-decimal label can't show.
    expect(ticks(79.6, 80.6, 4)).toEqual([79.75, 80, 80.25, 80.5])
    expect(ticks(79.6, 80.6, 4, 0.5)).toEqual([80, 80.5])
    expect(ticks(70, 90, 4, 0.5)).toEqual([70, 80, 90])
  })

  it('is empty for an empty or unknown range', () => {
    expect(ticks(5, 5, 5)).toEqual([])
    expect(ticks(6, 5, 5)).toEqual([])
    expect(ticks(0, Number.NaN, 5)).toEqual([])
    expect(ticks(0, Number.POSITIVE_INFINITY, 5)).toEqual([])
  })

  const range = fc
    .tuple(
      fc.double({ min: -10_000, max: 10_000, noNaN: true }),
      fc.double({ min: 0.01, max: 10_000, noNaN: true }),
    )
    .map(([low, span]) => [low, low + span] as const)

  it('can give 1 value when only 2 are allowed', () => {
    // Steps of 1 give 1, 2, and 3, one too many; steps of 2 give only 2.
    expect(ticks(1, 3, 2)).toEqual([2])
  })

  // From 3 lines up: with 2, the step after one that gives 3 can leave 1 (the case above).
  it('gives 2 to maxCount round values inside the range, evenly spaced', () => {
    fc.assert(
      fc.property(range, fc.integer({ min: 3, max: 8 }), ([low, high], maxCount) => {
        const values = ticks(low, high, maxCount)
        expect(values.length).toBeGreaterThanOrEqual(2)
        expect(values.length).toBeLessThanOrEqual(maxCount)
        const [first = 0, second = 0] = values
        const step = second - first
        // A bound within a billionth of a step of a round value counts as that value.
        for (const value of values) {
          expect(value).toBeGreaterThanOrEqual(low - step * 1e-9)
          expect(value).toBeLessThanOrEqual(high + step * 1e-9)
        }
        // A step of 1, 2, 2.5, or 5 times a power of 10.
        const mantissa = step / 10 ** Math.floor(Math.log10(step) + 1e-9)
        expect([1, 2, 2.5, 5].some((nice) => Math.abs(mantissa - nice) < 1e-6)).toBe(true)
        values.forEach((value, i) => {
          expect(value).toBeCloseTo(first + i * step, 6)
        })
      }),
    )
  })

  it('never steps by less than minStep', () => {
    fc.assert(
      fc.property(
        range,
        fc.integer({ min: 2, max: 8 }),
        fc.constantFrom(0.1, 0.5, 1, 5),
        ([low, high], maxCount, minStep) => {
          const [first, second] = ticks(low, high, maxCount, minStep)
          if (first !== undefined && second !== undefined) {
            expect(second - first).toBeGreaterThanOrEqual(minStep - 1e-9)
          }
        },
      ),
    )
  })
})
