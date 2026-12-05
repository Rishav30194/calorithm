import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { BAND_FROM, BAND_TO, bandShare, lineShare } from './goalShare'

const kg = fc.integer({ min: 2000, max: 40000 }).map((h) => h / 100)

describe('lineShare', () => {
  it('places a weight between the ends, in either direction', () => {
    expect(lineShare(84, 76, 80)).toBe(0.5)
    expect(lineShare(60, 70, 62.5)).toBe(0.25)
  })

  it('holds a weight past either end at that end', () => {
    expect(lineShare(84, 76, 85)).toBe(0)
    expect(lineShare(84, 76, 74)).toBe(1)
  })

  it('is the far end when the line has no length', () => {
    expect(lineShare(80, 80, 80)).toBe(1)
  })

  it('is always between 0 and 1', () => {
    fc.assert(
      fc.property(kg, kg, kg, (from, to, value) => {
        const share = lineShare(from, to, value)
        expect(share).toBeGreaterThanOrEqual(0)
        expect(share).toBeLessThanOrEqual(1)
      }),
    )
  })
})

describe('bandShare', () => {
  it('puts the band’s ends at their marks and its middle in the middle', () => {
    expect(bandShare(78.8, 81.2, 78.8)).toBeCloseTo(BAND_FROM, 10)
    expect(bandShare(78.8, 81.2, 81.2)).toBeCloseTo(BAND_TO, 10)
    expect(bandShare(78.8, 81.2, 80)).toBeCloseTo(0.5, 10)
  })

  it('holds a trend far outside the band at the line’s end', () => {
    expect(bandShare(78.8, 81.2, 90)).toBe(1)
    expect(bandShare(78.8, 81.2, 70)).toBe(0)
  })
})
