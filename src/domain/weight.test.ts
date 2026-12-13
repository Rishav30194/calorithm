import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { fromKg, isWeightKgInRange, toKg, WEIGHT_KG_MAX, WEIGHT_KG_MIN } from './weight'

describe('toKg', () => {
  // Kilograms are kept and pounds converted with the exact factor, both rounded to two
  // decimals. 1 lb is exactly 0.45359237 kg: 180 × 0.45359237 = 81.6466266.
  it.each([
    [82.4, 'kg', 82.4],
    [82.345, 'kg', 82.35],
    [180, 'lb', 81.65],
    [1, 'lb', 0.45],
  ] as const)('stores %f %s as %f kg', (value, unit, kg) => {
    expect(toKg(value, unit)).toBe(kg)
  })
})

describe('fromKg', () => {
  it('returns kilograms as stored, and pounds unrounded', () => {
    expect(fromKg(81.65, 'kg')).toBe(81.65)
    expect(fromKg(0.45359237, 'lb')).toBeCloseTo(1, 12)
  })
})

describe('isWeightKgInRange', () => {
  it('accepts 20 to 400 kg inclusive', () => {
    expect(isWeightKgInRange(WEIGHT_KG_MIN)).toBe(true)
    expect(isWeightKgInRange(WEIGHT_KG_MAX)).toBe(true)
    expect(isWeightKgInRange(19.99)).toBe(false)
    expect(isWeightKgInRange(400.01)).toBe(false)
    expect(isWeightKgInRange(Number.NaN)).toBe(false)
  })
})

const decimalsOf = (value: number): number => (String(value).split('.')[1] ?? '').length

const round1 = (value: number): number => Math.round(value * 10) / 10

describe('unit properties', () => {
  it('stores at most two decimals', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1000, noNaN: true }),
        fc.constantFrom('kg', 'lb'),
        (value, unit) => {
          expect(decimalsOf(toKg(value, unit))).toBeLessThanOrEqual(2)
        },
      ),
    )
  })

  // Entry in pounds shows one decimal, so a stored value must show the same number back.
  it('gives back any pound value entered with one decimal', () => {
    fc.assert(
      fc.property(fc.integer({ min: 441, max: 8818 }), (tenths) => {
        const pounds = tenths / 10
        expect(round1(fromKg(toKg(pounds, 'lb'), 'lb'))).toBe(pounds)
      }),
    )
  })

  it('never changes a stored value when entered again in kilograms', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2000, max: 40000 }), (hundredths) => {
        const kg = hundredths / 100
        expect(toKg(fromKg(kg, 'kg'), 'kg')).toBe(kg)
      }),
    )
  })
})
