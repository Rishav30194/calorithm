import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { indexForKey, nearestAt, slotAt } from './readout'

describe('indexForKey', () => {
  it.each([
    ['ArrowRight', 3, 4],
    ['ArrowUp', 3, 4],
    ['ArrowLeft', 3, 2],
    ['ArrowDown', 3, 2],
    ['PageUp', 3, 10],
    ['PageDown', 10, 3],
    ['Home', 12, 0],
    ['End', 3, 29],
    // It stops at both ends.
    ['ArrowLeft', 0, 0],
    ['PageDown', 4, 0],
    ['ArrowRight', 29, 29],
    ['PageUp', 25, 29],
    // Other keys are left to the page.
    ['Tab', 3, null],
    ['a', 3, null],
  ])('%s from day %d of 30 goes to %s', (key, index, expected) => {
    expect(indexForKey(key, index, 30)).toBe(expected)
  })
})

describe('slotAt', () => {
  it('finds the slot under a point across the plot', () => {
    // 30 slots between 4 and 316 of 320: each is 10.4 wide.
    const plot = { width: 320, left: 4, right: 4 }
    expect(slotAt(0, 30, plot)).toBe(0)
    expect(slotAt(4 / 320, 30, plot)).toBe(0)
    expect(slotAt(15 / 320, 30, plot)).toBe(1)
    expect(slotAt(1, 30, plot)).toBe(29)
  })

  it('always gives a slot in range', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -2, max: 3, noNaN: true }),
        fc.integer({ min: 1, max: 400 }),
        (fraction, count) => {
          const slot = slotAt(fraction, count, { width: 320, left: 4, right: 4 })
          expect(Number.isInteger(slot)).toBe(true)
          expect(slot).toBeGreaterThanOrEqual(0)
          expect(slot).toBeLessThan(count)
        },
      ),
    )
  })
})

describe('nearestAt', () => {
  // 5 days from 8 to 312 of 320: one every 76.
  const plot = { width: 320, left: 8, right: 8 }

  it('finds the day nearest a point across the plot', () => {
    expect(nearestAt(0, 5, plot)).toBe(0)
    expect(nearestAt(8 / 320, 5, plot)).toBe(0)
    expect(nearestAt(45 / 320, 5, plot)).toBe(0)
    expect(nearestAt(47 / 320, 5, plot)).toBe(1)
    expect(nearestAt(160 / 320, 5, plot)).toBe(2)
    expect(nearestAt(1, 5, plot)).toBe(4)
  })

  it('gives the only day of a one-day chart', () => {
    expect(nearestAt(0.7, 1, plot)).toBe(0)
  })

  it('always gives a day in range', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -2, max: 3, noNaN: true }),
        fc.integer({ min: 1, max: 4000 }),
        (fraction, count) => {
          const day = nearestAt(fraction, count, plot)
          expect(Number.isInteger(day)).toBe(true)
          expect(day).toBeGreaterThanOrEqual(0)
          expect(day).toBeLessThan(count)
        },
      ),
    )
  })
})
