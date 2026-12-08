import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { kcalBand, proteinGoal, type TargetInput, targets } from './targets'

const base: TargetInput = {
  maintenanceKcal: 2500,
  goalRateKgPerWeek: -0.5,
  trendWeightKg: 82,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
}

// Every input the profile, weights, and checkins tables accept.
const input = fc.record({
  maintenanceKcal: fc.integer({ min: 0, max: 20000 }),
  goalRateKgPerWeek: fc.integer({ min: -200, max: 200 }).map((h) => h / 100),
  trendWeightKg: fc.integer({ min: 2000, max: 40000 }).map((h) => h / 100),
  proteinGPerKg: fc.integer({ min: 16, max: 22 }).map((t) => t / 10),
  calorieFloorKcal: fc.integer({ min: 1000, max: 3000 }),
})

describe('targets', () => {
  // Hand-computed: 2,500 + (−0.5 × 7,700 ÷ 7) = 2,500 − 550 = 1,950 kcal; 1.8 × 82 = 147.6 g.
  it('sets kcal from maintenance and the goal rate, and protein from trend weight', () => {
    expect(targets(base)).toEqual({
      kcal: 1950,
      proteinG: 147.6,
      appliedRateKgPerWeek: -0.5,
      rateCapped: false,
      floorApplied: false,
    })
  })

  // Hand-computed: 1% of 60 kg is 0.6 kg a week; 2,400 − 0.6 × 1,100 = 1,740 kcal.
  it('caps the goal rate at 1% of trend weight a week, for losing or gaining', () => {
    expect(
      targets({ ...base, maintenanceKcal: 2400, trendWeightKg: 60, goalRateKgPerWeek: -1 }),
    ).toMatchObject({
      kcal: 1740,
      appliedRateKgPerWeek: -0.6,
      rateCapped: true,
    })
    expect(
      targets({ ...base, maintenanceKcal: 2400, trendWeightKg: 60, goalRateKgPerWeek: 1 }),
    ).toMatchObject({
      kcal: 3060,
      appliedRateKgPerWeek: 0.6,
      rateCapped: true,
    })
  })

  // 1% of 82.45 kg is 0.8245; the cap rounds down to 0.82 so it never exceeds 1%.
  it('rounds the cap down to whole hundredths', () => {
    expect(
      targets({ ...base, trendWeightKg: 82.45, goalRateKgPerWeek: -1 }).appliedRateKgPerWeek,
    ).toBe(-0.82)
  })

  // Hand-computed: 1,500 − 550 = 950, below the 1,200 floor.
  it('raises a target below the calorie floor to the floor', () => {
    expect(targets({ ...base, maintenanceKcal: 1500 })).toMatchObject({
      kcal: 1200,
      floorApplied: true,
    })
  })

  it('reports both limits when both apply', () => {
    expect(
      targets({ ...base, maintenanceKcal: 1300, trendWeightKg: 50, goalRateKgPerWeek: -1 }),
    ).toMatchObject({
      kcal: 1200,
      appliedRateKgPerWeek: -0.5,
      rateCapped: true,
      floorApplied: true,
    })
  })

  it('keeps maintenance at a goal rate of zero', () => {
    expect(targets({ ...base, goalRateKgPerWeek: 0 })).toMatchObject({
      kcal: 2500,
      appliedRateKgPerWeek: 0,
      rateCapped: false,
    })
  })

  it('never sets a target below the calorie floor', () => {
    fc.assert(
      fc.property(input, (values) => {
        expect(targets(values).kcal).toBeGreaterThanOrEqual(values.calorieFloorKcal)
      }),
    )
  })

  it('never applies a rate above 1% of trend weight a week, or faster than requested', () => {
    fc.assert(
      fc.property(input, (values) => {
        const { appliedRateKgPerWeek: applied } = targets(values)
        // Hundredths as integers, as the database compares them.
        expect(Math.abs(Math.round(applied * 100)) * 100).toBeLessThanOrEqual(
          Math.round(values.trendWeightKg * 100),
        )
        expect(Math.abs(applied)).toBeLessThanOrEqual(Math.abs(values.goalRateKgPerWeek))
        expect(Math.sign(applied) * Math.sign(values.goalRateKgPerWeek)).toBeGreaterThanOrEqual(0)
      }),
    )
  })

  it('reports a limit exactly when it changed the target', () => {
    fc.assert(
      fc.property(input, (values) => {
        const result = targets(values)
        expect(result.rateCapped).toBe(result.appliedRateKgPerWeek !== values.goalRateKgPerWeek)
        const unfloored = Math.round(values.maintenanceKcal + result.appliedRateKgPerWeek * 1100)
        expect(result.floorApplied).toBe(unfloored < values.calorieFloorKcal)
        expect(result.kcal).toBe(result.floorApplied ? values.calorieFloorKcal : unfloored)
      }),
    )
  })

  it('scales protein linearly with trend weight', () => {
    fc.assert(
      fc.property(input, fc.integer({ min: 2, max: 4 }), (values, factor) => {
        fc.pre(values.trendWeightKg * factor <= 400)
        const one = targets(values).proteinG
        const many = targets({ ...values, trendWeightKg: values.trendWeightKg * factor }).proteinG
        // Each result is rounded to 0.1 g, so the scaled one can differ by the rounding alone.
        expect(Math.abs(many - one * factor)).toBeLessThanOrEqual(0.05 * factor + 0.05 + 1e-9)
      }),
    )
  })

  it('returns integer kcal and protein with one decimal, within the checkins ranges', () => {
    fc.assert(
      fc.property(input, (values) => {
        const { kcal, proteinG, appliedRateKgPerWeek } = targets(values)
        expect(Number.isInteger(kcal)).toBe(true)
        expect(kcal).toBeLessThanOrEqual(25000)
        expect(Math.abs(proteinG * 10 - Math.round(proteinG * 10))).toBeLessThan(1e-6)
        expect(proteinG).toBeGreaterThanOrEqual(1)
        expect(proteinG).toBeLessThanOrEqual(999.9)
        expect(
          Math.abs(appliedRateKgPerWeek * 100 - Math.round(appliedRateKgPerWeek * 100)),
        ).toBeLessThan(1e-6)
      }),
    )
  })
})

// Phase 30: protein is a goal to reach, so past it is met, never "over" (decision 0067).
describe('proteinGoal', () => {
  it('is what is left below the target, and met at or past it', () => {
    expect(proteinGoal(100, 147.6)).toEqual({ met: false, left: 47.6 })
    expect(proteinGoal(147.6, 147.6)).toEqual({ met: true })
    expect(proteinGoal(160.4, 147.6)).toEqual({ met: true })
  })

  it('compares at the one decimal shown', () => {
    expect(proteinGoal(100.04, 147.6)).toEqual({ met: false, left: 47.6 })
    // 147.56 shows as 147.6, so it never reads as 0 g left.
    expect(proteinGoal(147.56, 147.6)).toEqual({ met: true })
    expect(proteinGoal(147.54, 147.6)).toEqual({ met: false, left: 0.1 })
  })

  it('has no band below the target', () => {
    expect(proteinGoal(145, 147.6)).toEqual({ met: false, left: 2.6 })
  })

  it('is met exactly when the shown amount reaches the target, and adds back up to it', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20000 }),
        fc.integer({ min: 1, max: 9999 }),
        (eatenTenths, targetTenths) => {
          const goal = proteinGoal(eatenTenths / 10, targetTenths / 10)
          expect(goal.met).toBe(eatenTenths >= targetTenths)
          if (!goal.met) {
            expect(goal.left).toBeGreaterThan(0)
            expect(Math.round((eatenTenths / 10 + goal.left) * 10)).toBe(targetTenths)
          }
        },
      ),
    )
  })
})

// Phase 30: kcal up to 5% past the target reads as on target (decision 0066).
describe('kcalBand', () => {
  it('is under with what is left, on target up to 5% over, and over past that', () => {
    expect(kcalBand(1200, 2000)).toEqual({ band: 'under', left: 800 })
    expect(kcalBand(2000, 2000)).toEqual({ band: 'on' })
    // 5% of 2,000 is 100.
    expect(kcalBand(2100, 2000)).toEqual({ band: 'on' })
    expect(kcalBand(2101, 2000)).toEqual({ band: 'over', over: 101 })
    expect(kcalBand(0, 2000)).toEqual({ band: 'under', left: 2000 })
  })

  it('rounds to whole kcal, as shown', () => {
    expect(kcalBand(1999.6, 2000)).toEqual({ band: 'on' })
    expect(kcalBand(1999.4, 2000)).toEqual({ band: 'under', left: 1 })
  })

  it('places every day in one band, with amounts that add back up to the target', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30000 }),
        fc.integer({ min: 1, max: 25000 }),
        (e, t) => {
          const result = kcalBand(e, t)
          switch (result.band) {
            case 'under':
              expect(result.left).toBeGreaterThan(0)
              expect(e + result.left).toBe(t)
              break
            case 'on':
              expect(e).toBeGreaterThanOrEqual(t)
              expect(e * 100).toBeLessThanOrEqual(t * 105)
              break
            case 'over':
              expect(e * 100).toBeGreaterThan(t * 105)
              expect(e - result.over).toBe(t)
              break
          }
        },
      ),
    )
  })
})
