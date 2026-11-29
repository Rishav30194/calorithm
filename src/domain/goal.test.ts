import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { addDays, daysBetween } from './dates'
import { maintenanceBand, planGoal, projectedGoalDate, returnRate } from './goal'

// Weights and rates in whole hundredths, across every value the tables accept.
const weightKg = fc.integer({ min: 2000, max: 40000 }).map((h) => h / 100)
const rateKgPerWeek = fc.integer({ min: -200, max: 200 }).map((h) => h / 100)
const hundredths = (value: number): number => Math.round(value * 100)

describe('maintenanceBand', () => {
  // Hand-computed: 1.5% of 80 kg is 1.2 kg.
  it('is 1.5% either side of the target weight', () => {
    expect(maintenanceBand(80)).toEqual({ lowKg: 78.8, highKg: 81.2 })
  })

  // Hand-computed: 1.5% of 60 kg is 0.9 kg, under the 1 kg minimum.
  it('is at least 1 kg either side', () => {
    expect(maintenanceBand(60)).toEqual({ lowKg: 59, highKg: 61 })
  })

  it('holds the target, is symmetric, and is in whole hundredths', () => {
    fc.assert(
      fc.property(weightKg, (target) => {
        const { lowKg, highKg } = maintenanceBand(target)
        const half = hundredths(highKg) - hundredths(target)
        expect(hundredths(target) - hundredths(lowKg)).toBe(half)
        expect(half).toBeGreaterThanOrEqual(100)
        expect(half).toBeGreaterThanOrEqual(Math.round(hundredths(target) * 0.015))
        expect(Math.abs(lowKg * 100 - hundredths(lowKg))).toBeLessThan(1e-6)
        expect(Math.abs(highKg * 100 - hundredths(highKg))).toBeLessThan(1e-6)
      }),
    )
  })
})

describe('returnRate', () => {
  // Hand-computed: 0.25% of 70 kg is 0.175, rounded down to 0.17 kg a week.
  it('is 0.25% of trend weight a week, rounded down to hundredths', () => {
    expect(returnRate(70)).toBe(0.17)
    expect(returnRate(80)).toBe(0.2)
  })

  it('is positive and never above 0.25% or the 1% cap', () => {
    fc.assert(
      fc.property(weightKg, (trend) => {
        const rate = returnRate(trend)
        expect(rate).toBeGreaterThan(0)
        expect(hundredths(rate)).toBeLessThanOrEqual(hundredths(trend) * 0.0025)
        expect(hundredths(rate)).toBeLessThanOrEqual(Math.floor(hundredths(trend) * 0.01))
      }),
    )
  })
})

describe('planGoal', () => {
  it('uses the profile rate with no target weight', () => {
    expect(planGoal({ trendWeightKg: 80, goalRateKgPerWeek: -0.5, targetWeightKg: null })).toEqual({
      mode: null,
      rateKgPerWeek: -0.5,
    })
    expect(planGoal({ trendWeightKg: 80, goalRateKgPerWeek: 0, targetWeightKg: null })).toEqual({
      mode: null,
      rateKgPerWeek: 0,
    })
  })

  it('heads for the goal weight at the profile rate until the trend reaches it', () => {
    expect(planGoal({ trendWeightKg: 80, goalRateKgPerWeek: -0.5, targetWeightKg: 75 })).toEqual({
      mode: 'toward_goal',
      rateKgPerWeek: -0.5,
    })
    expect(planGoal({ trendWeightKg: 70, goalRateKgPerWeek: 0.25, targetWeightKg: 75 })).toEqual({
      mode: 'toward_goal',
      rateKgPerWeek: 0.25,
    })
  })

  it('reaches the goal at or past it, and asks for a rate of 0', () => {
    for (const trendWeightKg of [75, 74.9]) {
      expect(planGoal({ trendWeightKg, goalRateKgPerWeek: -0.5, targetWeightKg: 75 })).toEqual({
        mode: 'goal_reached',
        rateKgPerWeek: 0,
      })
    }
    expect(planGoal({ trendWeightKg: 75.1, goalRateKgPerWeek: 0.25, targetWeightKg: 75 })).toEqual({
      mode: 'goal_reached',
      rateKgPerWeek: 0,
    })
  })

  // Hand-computed: the band around 80 kg is 78.8 to 81.2 kg.
  it('keeps a rate of 0 inside the band, edges included', () => {
    for (const trendWeightKg of [78.8, 80, 81.2]) {
      expect(planGoal({ trendWeightKg, goalRateKgPerWeek: 0, targetWeightKg: 80 })).toEqual({
        mode: 'maintaining',
        rateKgPerWeek: 0,
      })
    }
  })

  // Hand-computed: 0.25% of 81.21 kg is 0.203, so 0.2 kg a week; of 78.79 kg, 0.19.
  it('sets the slow rate back toward the band outside it', () => {
    expect(planGoal({ trendWeightKg: 81.21, goalRateKgPerWeek: 0, targetWeightKg: 80 })).toEqual({
      mode: 'returning',
      rateKgPerWeek: -0.2,
    })
    expect(planGoal({ trendWeightKg: 78.79, goalRateKgPerWeek: 0, targetWeightKg: 80 })).toEqual({
      mode: 'returning',
      rateKgPerWeek: 0.19,
    })
  })

  it('always asks for a rate that moves toward the target, or 0', () => {
    fc.assert(
      fc.property(weightKg, rateKgPerWeek, weightKg, (trend, rate, target) => {
        const plan = planGoal({
          trendWeightKg: trend,
          goalRateKgPerWeek: rate,
          targetWeightKg: target,
        })
        switch (plan.mode) {
          case 'toward_goal':
            expect(plan.rateKgPerWeek).toBe(rate)
            expect(Math.sign(target - trend)).toBe(Math.sign(rate))
            break
          case 'goal_reached':
          case 'maintaining':
            expect(plan.rateKgPerWeek).toBe(0)
            break
          case 'returning':
            expect(rate).toBe(0)
            expect(Math.sign(plan.rateKgPerWeek)).toBe(Math.sign(target - trend))
            expect(Math.abs(plan.rateKgPerWeek)).toBe(returnRate(trend))
            break
          case null:
            throw new Error('a target weight always gives a mode')
        }
      }),
    )
  })

  it('is maintaining exactly when a rate of 0 has the trend inside the band', () => {
    fc.assert(
      fc.property(weightKg, weightKg, (trend, target) => {
        const { lowKg, highKg } = maintenanceBand(target)
        const inside = trend >= lowKg && trend <= highKg
        const { mode } = planGoal({
          trendWeightKg: trend,
          goalRateKgPerWeek: 0,
          targetWeightKg: target,
        })
        expect(mode).toBe(inside ? 'maintaining' : 'returning')
      }),
    )
  })
})

describe('projectedGoalDate', () => {
  // Hand-computed: 5 kg at 0.5 kg a week is 10 weeks, 70 days.
  it('counts the weeks left at the applied rate', () => {
    expect(projectedGoalDate('2026-11-29', 80, 75, -0.5)).toBe(addDays('2026-11-29', 70))
  })

  // Hand-computed: 1 kg at 0.3 kg a week is 23.3 days, so the 24th day.
  it('rounds up to a whole day', () => {
    expect(projectedGoalDate('2026-11-29', 70, 71, 0.3)).toBe(addDays('2026-11-29', 24))
  })

  // Hand-computed: 0.29 kg at 0.07 kg a week is exactly 29 days.
  it('keeps a whole number of days exact', () => {
    expect(projectedGoalDate('2026-11-29', 70, 70.29, 0.07)).toBe(addDays('2026-11-29', 29))
  })

  it('is absent with a rate of 0, a rate away from the goal, or the goal reached', () => {
    expect(projectedGoalDate('2026-11-29', 80, 75, 0)).toBeNull()
    expect(projectedGoalDate('2026-11-29', 80, 75, 0.5)).toBeNull()
    expect(projectedGoalDate('2026-11-29', 75, 75, -0.5)).toBeNull()
  })

  it('moves later as the rate slows, and is never before tomorrow', () => {
    fc.assert(
      fc.property(
        weightKg,
        weightKg,
        fc.integer({ min: 1, max: 200 }),
        fc.integer({ min: 1, max: 200 }),
        (trend, goal, a, b) => {
          fc.pre(trend !== goal)
          const direction = Math.sign(goal - trend)
          const [slow, fast] = a <= b ? [a, b] : [b, a]
          const slowDate = projectedGoalDate('2026-11-29', trend, goal, (direction * slow) / 100)
          const fastDate = projectedGoalDate('2026-11-29', trend, goal, (direction * fast) / 100)
          if (slowDate === null || fastDate === null) throw new Error('expected a date')
          expect(daysBetween(fastDate, slowDate)).toBeGreaterThanOrEqual(0)
          expect(daysBetween('2026-11-29', fastDate)).toBeGreaterThanOrEqual(1)
        },
      ),
    )
  })
})
