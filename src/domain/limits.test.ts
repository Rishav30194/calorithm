import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { entryFits, limits, servingFits } from './limits'
import type { Nutrients } from './nutrition'
import { scaleNutrients } from './nutrition'

const food = (overrides: Partial<Nutrients> = {}): Nutrients => ({
  kcal: 80,
  proteinG: 2,
  carbsG: 80,
  fatG: 1,
  ...overrides,
})

describe('entryFits', () => {
  it.each([
    { rule: 'accepts an everyday entry', change: {}, servings: 2, fits: true },
    // 200 servings of an 80 g-carbs food is 16000 g, over the 10000 g a log entry holds.
    { rule: 'refuses a total past the carbs limit', change: {}, servings: 200, fits: false },
    {
      rule: 'accepts carbs exactly at the limit',
      change: { carbsG: 100 },
      servings: 100,
      fits: true,
    },
    {
      rule: 'accepts every total exactly at its limit',
      change: { kcal: 100, proteinG: 10, carbsG: 10, fatG: 10 },
      servings: 1_000,
      fits: true,
    },
    { rule: 'refuses kcal past its limit', change: { kcal: 1_000 }, servings: 101, fits: false },
    {
      rule: 'refuses protein past its limit',
      change: { proteinG: 100 },
      servings: 101,
      fits: false,
    },
    { rule: 'refuses fat past its limit', change: { fatG: 100 }, servings: 101, fits: false },
    {
      rule: 'ignores carbs and fat that are not set',
      change: { carbsG: null, fatG: null },
      servings: 1_000,
      fits: true,
    },
    { rule: 'refuses 0 servings', change: {}, servings: 0, fits: false },
    { rule: 'refuses servings under 0.01', change: {}, servings: 0.001, fits: false },
    { rule: 'refuses servings over 1000', change: {}, servings: 1_000.01, fits: false },
    {
      rule: 'refuses a recipe serving past the per-serving limits',
      change: { kcal: limits.entry.kcal + 1 },
      servings: 0.5,
      fits: false,
    },
  ])('$rule', ({ change, servings, fits }) => {
    expect(entryFits(food(change), servings)).toBe(fits)
  })

  it('agrees with the stored totals for any food the form accepts', () => {
    const grams = fc.integer({ min: 0, max: limits.food.grams * 10 }).map((tenths) => tenths / 10)
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: limits.food.kcal }),
        grams,
        fc.option(grams),
        fc.option(grams),
        fc.integer({ min: 1, max: limits.servings * 100 }).map((hundredths) => hundredths / 100),
        (kcal, proteinG, carbsG, fatG, servings) => {
          const perServing = { kcal, proteinG, carbsG, fatG }
          const total = scaleNutrients(perServing, servings)
          const within =
            total.kcal <= limits.entry.kcal &&
            total.proteinG <= limits.entry.grams &&
            (total.carbsG ?? 0) <= limits.entry.grams &&
            (total.fatG ?? 0) <= limits.entry.grams
          expect(entryFits(perServing, servings)).toBe(within)
        },
      ),
    )
  })
})

describe('servingFits', () => {
  it('accepts a serving within the per-serving limits, and refuses one past them', () => {
    expect(servingFits(food())).toBe(true)
    expect(servingFits(food({ kcal: limits.entry.kcal }))).toBe(true)
    expect(servingFits(food({ kcal: limits.entry.kcal + 1 }))).toBe(false)
    expect(servingFits(food({ fatG: limits.entry.grams + 0.1 }))).toBe(false)
  })
})
