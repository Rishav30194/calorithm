import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { averageIntake, type DayProgress } from './progress'

const blank = (date: string): DayProgress => ({
  date,
  logged: false,
  kcal: 0,
  proteinG: 0,
  targetKcal: null,
  targetProteinG: null,
})

const logged = (
  date: string,
  kcal: number,
  proteinG: number,
  targetKcal: number | null = null,
  targetProteinG: number | null = null,
): DayProgress => ({ date, logged: true, kcal, proteinG, targetKcal, targetProteinG })

const today = '2026-11-25'

describe('averageIntake', () => {
  it('is null with no logged day', () => {
    expect(averageIntake([], today)).toBeNull()
    expect(averageIntake([blank('2026-11-23'), blank('2026-11-24')], today)).toBeNull()
  })

  // Hand-computed: (1800 + 2101) / 2 = 1950.5, shown as 1951; (120 + 95.5) / 2 = 107.75.
  it('averages only logged days, rounded as stored', () => {
    const days = [logged('2026-11-23', 1800, 120), blank('2026-11-24'), logged(today, 2101, 95.5)]
    expect(averageIntake(days, today)).toEqual({
      days: 2,
      kcal: 1951,
      proteinG: 107.8,
      targetKcal: null,
      targetProteinG: null,
    })
  })

  it('leaves out days after today', () => {
    const days = [logged('2026-11-24', 2000, 100), logged('2026-11-26', 4000, 300)]
    expect(averageIntake(days, today)).toMatchObject({ days: 1, kcal: 2000, proteinG: 100 })
  })

  // A day marked complete with nothing on it counts as zero eaten.
  it('counts a logged day of zero', () => {
    const days = [logged('2026-11-23', 0, 0), logged('2026-11-24', 2000, 100)]
    expect(averageIntake(days, today)).toMatchObject({ days: 2, kcal: 1000, proteinG: 50 })
  })

  it('averages the targets when every logged day has one', () => {
    const days = [
      logged('2026-11-23', 1800, 120, 2000, 140),
      logged('2026-11-24', 2000, 100, 2101, 150),
      { ...blank(today), targetKcal: 9000, targetProteinG: 900 },
    ]
    expect(averageIntake(days, today)).toEqual({
      days: 2,
      kcal: 1900,
      proteinG: 110,
      targetKcal: 2051,
      targetProteinG: 145,
    })
  })

  // Comparing all days' intake with only some days' target would mislead: here the targeted
  // days averaged 2,050 against 2,000, but all three average 1,867.
  it('has no target when a logged day has none, as before the first check-in', () => {
    const days = [
      logged('2026-11-23', 1500, 80),
      logged('2026-11-24', 2000, 100, 2000, 140),
      logged(today, 2100, 120, 2000, 140),
    ]
    expect(averageIntake(days, today)).toMatchObject({
      days: 3,
      kcal: 1867,
      targetKcal: null,
      targetProteinG: null,
    })
  })
})

const day = fc
  .integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2026, 11, 31) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10))

const progressDay: fc.Arbitrary<DayProgress> = fc.record({
  date: day,
  logged: fc.boolean(),
  kcal: fc.integer({ min: 0, max: 20000 }),
  proteinG: fc.integer({ min: 0, max: 5000 }).map((tenths) => tenths / 10),
  targetKcal: fc.option(fc.integer({ min: 1000, max: 6000 })),
  targetProteinG: fc.option(fc.integer({ min: 0, max: 5000 }).map((tenths) => tenths / 10)),
})

describe('averageIntake properties', () => {
  it('lies between the lowest and highest logged day, counting each once', () => {
    fc.assert(
      fc.property(fc.array(progressDay), day, (days, d) => {
        const counted = days.filter((one) => one.logged && one.date <= d)
        const average = averageIntake(days, d)
        if (counted.length === 0) {
          expect(average).toBeNull()
          return
        }
        expect(average?.days).toBe(counted.length)
        const kcal = counted.map((one) => one.kcal)
        expect(average?.kcal).toBeGreaterThanOrEqual(Math.min(...kcal))
        expect(average?.kcal).toBeLessThanOrEqual(Math.max(...kcal))
        expect(Number.isInteger(average?.kcal)).toBe(true)
        const protein = counted.map((one) => one.proteinG)
        expect(average?.proteinG).toBeGreaterThanOrEqual(Math.min(...protein))
        expect(average?.proteinG).toBeLessThanOrEqual(Math.max(...protein))
        const untargeted = counted.some((one) => one.targetKcal === null)
        expect(average?.targetKcal === null).toBe(untargeted)
      }),
    )
  })
})
