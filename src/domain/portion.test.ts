import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import {
  type AmountUnit,
  amountForServings,
  amountInUnit,
  amountUnitsFor,
  convertAmount,
  entryAmount,
  isMeasuredByWeight,
  portionInUnit,
  servingsForAmount,
  servingsForAmountIn,
  weightPerServing,
} from './portion'

describe('weightPerServing', () => {
  it('reads a serving given in grams or ml, and in kg or litres', () => {
    expect(weightPerServing(100, 'g')).toEqual({ amount: 100, unit: 'g' })
    expect(weightPerServing(40, ' Grams ')).toEqual({ amount: 40, unit: 'g' })
    expect(weightPerServing(250, 'ml')).toEqual({ amount: 250, unit: 'ml' })
    expect(weightPerServing(0.5, 'kg')).toEqual({ amount: 500, unit: 'g' })
    expect(weightPerServing(1, 'l')).toEqual({ amount: 1000, unit: 'ml' })
  })

  it('reads a serving in ounces or US fluid ounces as grams or ml (decision 0043)', () => {
    expect(weightPerServing(1, 'oz')).toEqual({ amount: 28.35, unit: 'g' })
    expect(weightPerServing(4, ' Ounces ')).toEqual({ amount: 113.4, unit: 'g' })
    expect(weightPerServing(8, 'fl oz')).toEqual({ amount: 236.59, unit: 'ml' })
    expect(weightPerServing(1, 'FL. OZ')).toEqual({ amount: 29.57, unit: 'ml' })
  })

  it('reads ounces however a pack punctuates or spells them', () => {
    for (const unit of ['oz.', 'Ounce']) {
      expect(weightPerServing(1, unit)).toEqual({ amount: 28.35, unit: 'g' })
    }
    for (const unit of ['fl.oz', 'fl oz.', 'fl  oz', 'floz', 'fluid ounce', 'Fluid Ounces']) {
      expect(weightPerServing(1, unit)).toEqual({ amount: 29.57, unit: 'ml' })
    }
  })

  it('reads ounces in brackets too', () => {
    expect(weightPerServing(1, 'cup (8 fl oz)')).toEqual({ amount: 236.59, unit: 'ml' })
    expect(weightPerServing(2, 'slice (1 oz)')).toEqual({ amount: 56.7, unit: 'g' })
    expect(weightPerServing(1, 'glass (6 fl. oz)')).toEqual({ amount: 177.44, unit: 'ml' })
  })

  it('reads the weight in brackets, as the built-in foods give it, per serving counted', () => {
    expect(weightPerServing(1, 'tsp (3 g)')).toEqual({ amount: 3, unit: 'g' })
    expect(weightPerServing(2, 'slice (30 g)')).toEqual({ amount: 60, unit: 'g' })
    expect(weightPerServing(1, 'tsp, ground (2.3 g)')).toEqual({ amount: 2.3, unit: 'g' })
    expect(weightPerServing(1, 'cup (240 ml)')).toEqual({ amount: 240, unit: 'ml' })
  })

  it('has no weight for a serving counted in pieces', () => {
    expect(weightPerServing(1, 'roti')).toBeNull()
    expect(weightPerServing(2, 'eggs')).toBeNull()
    expect(weightPerServing(1, 'glass')).toBeNull()
  })
})

describe('isMeasuredByWeight', () => {
  it('is true only when the serving itself is a weight or volume', () => {
    expect(isMeasuredByWeight('g')).toBe(true)
    expect(isMeasuredByWeight('ML')).toBe(true)
    expect(isMeasuredByWeight('oz')).toBe(true)
    expect(isMeasuredByWeight('fl oz')).toBe(true)
    expect(isMeasuredByWeight('tsp (3 g)')).toBe(false)
    expect(isMeasuredByWeight('roti')).toBe(false)
  })
})

describe('servingsForAmount and amountForServings', () => {
  const hundred = { amount: 100, unit: 'g' } as const

  it('turns 70 g of a 100 g serving into 0.7 servings, and back', () => {
    expect(servingsForAmount(70, hundred)).toBe(0.7)
    expect(servingsForAmount(150, hundred)).toBe(1.5)
    expect(amountForServings(0.7, hundred)).toBe(70)
  })

  it('rounds servings to the two decimals stored', () => {
    expect(servingsForAmount(5, { amount: 3, unit: 'g' })).toBe(1.67)
    expect(amountForServings(1.67, { amount: 3, unit: 'g' })).toBe(5)
  })

  it('round-trips any whole number of grams of a 100 g serving exactly', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000 }), (grams) => {
        expect(amountForServings(servingsForAmount(grams, hundred), hundred)).toBe(grams)
      }),
    )
  })

  it('stays within one stored step of the amount for any serving weight', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10_000 }),
        fc.integer({ min: 1, max: 100_000 }).map((tenths) => tenths / 10),
        (grams, weight) => {
          const perServing = { amount: weight, unit: 'g' } as const
          const back = amountForServings(servingsForAmount(grams, perServing), perServing)
          expect(Math.abs(back - grams)).toBeLessThanOrEqual(weight * 0.005 + 0.05)
        },
      ),
    )
  })
})

describe('amountUnitsFor', () => {
  it('offers ounces for a weight and fluid ounces for a volume, never across', () => {
    expect(amountUnitsFor('g')).toEqual(['g', 'oz'])
    expect(amountUnitsFor('ml')).toEqual(['ml', 'fl oz'])
  })
})

describe('amountInUnit and servingsForAmountIn', () => {
  const hundredMl = { amount: 100, unit: 'ml' } as const
  const hundredG = { amount: 100, unit: 'g' } as const

  it('stores the same servings for 8 fl oz as for 236.6 ml of a 100 ml serving', () => {
    expect(servingsForAmountIn(8, hundredMl, 'fl oz')).toBe(2.37)
    expect(servingsForAmountIn(236.6, hundredMl, 'ml')).toBe(2.37)
  })

  it('shows servings in the unit chosen, to one decimal in g or ml and two in ounces', () => {
    expect(amountInUnit(1, hundredG, 'oz')).toBe(3.53)
    expect(amountInUnit(1, hundredG, 'g')).toBe(100)
    expect(amountInUnit(2.37, hundredMl, 'fl oz')).toBe(8.01)
    // Ounces get two decimals, so a gram of something isn't 0 oz.
    expect(amountInUnit(1, { amount: 1, unit: 'g' }, 'oz')).toBe(0.04)
  })

  it('refuses a unit from the other dimension, which would need the food’s density', () => {
    expect(() => servingsForAmountIn(1, hundredG, 'fl oz')).toThrow()
    expect(() => amountInUnit(1, hundredMl, 'oz')).toThrow()
  })

  it('gives one serving in the unit chosen to two decimals, for the hint', () => {
    expect(portionInUnit({ amount: 28.35, unit: 'g' }, 'g')).toBe(28.35)
    expect(portionInUnit({ amount: 1, unit: 'g' }, 'oz')).toBe(0.04)
    expect(portionInUnit(hundredMl, 'fl oz')).toBe(3.38)
  })

  it('round-trips servings through any unit within one shown step', () => {
    const units: AmountUnit[] = ['g', 'oz', 'ml', 'fl oz']
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100_000 }).map((hundredths) => hundredths / 100),
        fc.integer({ min: 1, max: 100_000 }).map((tenths) => tenths / 10),
        fc.constantFrom(...units),
        (servings, weight, unit) => {
          const base = unit === 'g' || unit === 'oz' ? 'g' : 'ml'
          const perServing = { amount: weight, unit: base } as const
          const back = servingsForAmountIn(
            amountInUnit(servings, perServing, unit),
            perServing,
            unit,
          )
          // One shown step is 0.1 of the unit; an ounce is under 30 g or ml.
          const step = unit === 'g' || unit === 'ml' ? 0.1 : 3
          expect(Math.abs(back - servings)).toBeLessThanOrEqual(step / 2 / weight + 0.005)
        },
      ),
    )
  })

  it('matches the plain functions when the unit is the serving’s own', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000 }), (grams) => {
        expect(servingsForAmountIn(grams, hundredG, 'g')).toBe(servingsForAmount(grams, hundredG))
      }),
    )
  })
})

describe('convertAmount', () => {
  it('converts a typed amount within weight or volume, rounded for the unit', () => {
    expect(convertAmount(5, 'oz', 'g')).toBe(141.7)
    expect(convertAmount(0.1, 'oz', 'g')).toBe(2.8)
    expect(convertAmount(141.7, 'g', 'oz')).toBe(5)
    expect(convertAmount(8, 'fl oz', 'ml')).toBe(236.6)
    expect(convertAmount(100, 'ml', 'ml')).toBe(100)
  })

  it('refuses to convert between weight and volume', () => {
    expect(() => convertAmount(1, 'g', 'fl oz')).toThrow()
    expect(() => convertAmount(1, 'oz', 'ml')).toThrow()
  })

  it('round-trips an amount through the other unit within the rounding', () => {
    const pairs: [AmountUnit, AmountUnit][] = [
      ['g', 'oz'],
      ['ml', 'fl oz'],
    ]
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }).map((tenths) => tenths / 10),
        fc.constantFrom(...pairs),
        (amount, [metric, imperial]) => {
          const back = convertAmount(convertAmount(amount, metric, imperial), imperial, metric)
          // Half a hundredth of an ounce is under 0.15 g or ml, then a tenth rounds.
          expect(Math.abs(back - amount)).toBeLessThanOrEqual(0.15 + 0.05)
        },
      ),
    )
  })
})

describe('entryAmount', () => {
  it('shows a weighed or measured serving as its amount, in the units chosen (decision 0043)', () => {
    expect(entryAmount(0.8, { size: 100, unit: 'g' }, false)).toEqual({
      kind: 'measured',
      amount: 80,
      unit: 'g',
    })
    expect(entryAmount(1, { size: 250, unit: 'ml' }, false)).toEqual({
      kind: 'measured',
      amount: 250,
      unit: 'ml',
    })
    expect(entryAmount(0.25, { size: 1, unit: 'kg' }, false)).toEqual({
      kind: 'measured',
      amount: 250,
      unit: 'g',
    })
    expect(entryAmount(0.8, { size: 100, unit: 'g' }, true)).toEqual({
      kind: 'measured',
      amount: 2.82,
      unit: 'oz',
    })
    expect(entryAmount(1, { size: 250, unit: 'ml' }, true)).toEqual({
      kind: 'measured',
      amount: 8.45,
      unit: 'fl oz',
    })
  })

  it('counts pieces by their unit, without the weight in brackets', () => {
    expect(entryAmount(3, { size: 1, unit: 'piece' }, false)).toEqual({
      kind: 'count',
      servings: 3,
      size: null,
      unit: 'piece',
    })
    expect(entryAmount(2, { size: 1, unit: 'medium (118 g)' }, true)).toEqual({
      kind: 'count',
      servings: 2,
      size: null,
      unit: 'medium',
    })
    expect(entryAmount(1.5, { size: 1, unit: 'tbsp, ground (7 g)' }, false)).toEqual({
      kind: 'count',
      servings: 1.5,
      size: null,
      unit: 'tbsp, ground',
    })
    expect(entryAmount(1, { size: 1, unit: 'cup (240 g' }, false)).toEqual({
      kind: 'count',
      servings: 1,
      size: null,
      unit: 'cup 240 g',
    })
  })

  it('keeps the serving size only when a serving isn’t one piece', () => {
    expect(entryAmount(3, { size: 0.5, unit: 'cup' }, false)).toEqual({
      kind: 'count',
      servings: 3,
      size: 0.5,
      unit: 'cup',
    })
    expect(entryAmount(2, { size: 2, unit: 'slice' }, false)).toEqual({
      kind: 'count',
      servings: 2,
      size: 2,
      unit: 'slice',
    })
  })

  it('falls back to servings for recipes, quick adds, older entries, and a unit that is only a bracket', () => {
    expect(entryAmount(1, null, false)).toEqual({ kind: 'servings', servings: 1 })
    expect(entryAmount(1.5, null, true)).toEqual({ kind: 'servings', servings: 1.5 })
    expect(entryAmount(2, { size: 1, unit: ' (30 g) ' }, false)).toEqual({
      kind: 'servings',
      servings: 2,
    })
    expect(entryAmount(2, { size: 1, unit: '  ' }, false)).toEqual({
      kind: 'servings',
      servings: 2,
    })
  })

  const servingsArb = fc.integer({ min: 1, max: 100_000 }).map((hundredths) => hundredths / 100)
  const measuredUnitArb = fc.constantFrom('g', 'ml', 'kg', 'l', 'oz', 'fl oz', 'Grams')

  it('matches the amount the entry dialog starts with, for any measured serving', () => {
    fc.assert(
      fc.property(
        servingsArb,
        fc.integer({ min: 1, max: 100_000 }).map((tenths) => tenths / 10),
        measuredUnitArb,
        fc.boolean(),
        (servings, size, unit, imperial) => {
          const portion = weightPerServing(size, unit)
          if (!portion) return false
          const shown = amountUnitsFor(portion.unit)[imperial ? 1 : 0]
          expect(entryAmount(servings, { size, unit }, imperial)).toEqual({
            kind: 'measured',
            amount: amountInUnit(servings, portion, shown),
            unit: shown,
          })
          return true
        },
      ),
    )
  })

  it('keeps the servings logged and never shows a bracket, for any other serving', () => {
    fc.assert(
      fc.property(
        servingsArb,
        fc.integer({ min: 1, max: 1000 }),
        fc.string({ minLength: 0, maxLength: 20 }),
        fc.boolean(),
        (servings, size, unit, imperial) => {
          fc.pre(!isMeasuredByWeight(unit))
          const shown = entryAmount(servings, { size, unit }, imperial)
          expect(shown.kind).not.toBe('measured')
          if (shown.kind === 'measured') return
          expect(shown.servings).toBe(servings)
          if (shown.kind === 'count') {
            expect(shown.size).toBe(size === 1 ? null : size)
            expect(shown.unit).not.toMatch(/[()]/)
            expect(shown.unit).toBe(shown.unit.trim())
            expect(shown.unit).not.toBe('')
          }
        },
      ),
    )
  })
})
