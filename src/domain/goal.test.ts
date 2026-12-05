import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { addDays, daysBetween } from './dates'
import {
  effectiveRate,
  type GoalCheckin,
  type GoalMode,
  goalAhead,
  goalModes,
  goalPreview,
  goalStart,
  maintenanceBand,
  planGoal,
  projectedGoalDate,
  returnRate,
} from './goal'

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

describe('goalAhead', () => {
  it('needs a loss goal below the trend and a gain goal above it', () => {
    expect(goalAhead(80, -0.5, 75)).toBe(true)
    expect(goalAhead(80, -0.5, 80)).toBe(false)
    expect(goalAhead(80, -0.5, 85)).toBe(false)
    expect(goalAhead(70, 0.25, 75)).toBe(true)
    expect(goalAhead(70, 0.25, 65)).toBe(false)
  })

  it('accepts any weight to keep', () => {
    expect(goalAhead(80, 0, 70)).toBe(true)
    expect(goalAhead(80, 0, 90)).toBe(true)
  })

  it('never gives a goal the check-in reads as already reached', () => {
    fc.assert(
      fc.property(weightKg, rateKgPerWeek, weightKg, (trend, rate, target) => {
        fc.pre(rate !== 0 && goalAhead(trend, rate, target))
        expect(
          planGoal({ trendWeightKg: trend, goalRateKgPerWeek: rate, targetWeightKg: target }).mode,
        ).toBe('toward_goal')
      }),
    )
  })
})

describe('goalPreview', () => {
  const base = {
    today: '2026-11-29',
    maintenanceKcal: 2500,
    trendWeightKg: 80,
    goalRateKgPerWeek: -0.5,
    targetWeightKg: 75,
    calorieFloorKcal: 1200,
  }

  // Hand-computed: 2,500 − 0.5 × 1,100 = 1,950 kcal; 5 kg at 0.5 kg a week is 70 days.
  it('gives the daily kcal and the projected date toward a goal', () => {
    expect(goalPreview(base)).toEqual({
      mode: 'toward_goal',
      kcal: 1950,
      projectedDate: addDays('2026-11-29', 70),
    })
  })

  // Hand-computed: 1% of 80 kg caps the rate at 0.8 kg a week; 5 kg takes 43.75, so 44 days.
  it('projects at the capped rate', () => {
    expect(goalPreview({ ...base, goalRateKgPerWeek: -2 })).toMatchObject({
      kcal: 2500 - 880,
      projectedDate: addDays('2026-11-29', 44),
    })
  })

  it('gives maintenance and no date while keeping a weight', () => {
    expect(goalPreview({ ...base, goalRateKgPerWeek: 0, targetWeightKg: 80 })).toEqual({
      mode: 'maintaining',
      kcal: 2500,
      projectedDate: null,
    })
  })

  // Hand-computed: 1,200 − 1,500 is 300 kcal a day under maintenance, 0.27 kg a week; 5 kg
  // takes 129.6, so 130 days.
  it('applies the calorie floor, and projects at the rate the floor leaves', () => {
    expect(goalPreview({ ...base, maintenanceKcal: 1500, goalRateKgPerWeek: -0.8 })).toEqual({
      mode: 'toward_goal',
      kcal: 1200,
      projectedDate: addDays('2026-11-29', 130),
    })
  })

  it('has no date when the floor leaves no deficit', () => {
    expect(
      goalPreview({ ...base, maintenanceKcal: 1100, goalRateKgPerWeek: -0.5 }).projectedDate,
    ).toBeNull()
  })

  it('moves the date later as the rate slows', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 80 }), fc.integer({ min: 1, max: 80 }), (a, b) => {
        const [slow, fast] = a <= b ? [a, b] : [b, a]
        const at = (h: number) =>
          goalPreview({ ...base, goalRateKgPerWeek: -h / 100 }).projectedDate
        const slowDate = at(slow)
        const fastDate = at(fast)
        if (slowDate === null || fastDate === null) throw new Error('expected a date')
        expect(daysBetween(fastDate, slowDate)).toBeGreaterThanOrEqual(0)
      }),
    )
  })
})

describe('effectiveRate', () => {
  // Hand-computed: 300 kcal a day is 300 × 7 ÷ 7,700 = 0.2727, so −0.27 kg a week.
  it('is the rate a target gives, in hundredths toward zero', () => {
    expect(effectiveRate(1200, 1500)).toBe(-0.27)
    expect(effectiveRate(2750, 2500)).toBe(0.22)
    expect(effectiveRate(2500, 2500)).toBe(0)
  })

  it('is the applied rate when no floor applies', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1500, max: 4000 }), rateKgPerWeek, (maintenance, rate) => {
        const kcal = Math.round(maintenance + (rate * 7700) / 7)
        expect(Math.abs(effectiveRate(kcal, maintenance) - rate)).toBeLessThanOrEqual(0.01)
      }),
    )
  })
})

describe('goalStart', () => {
  const point = (
    date: string,
    targetWeightKg: number | null,
    trendWeightKg: number,
    goalMode: GoalMode | null = targetWeightKg === null ? null : 'toward_goal',
  ): GoalCheckin => ({ date, goalMode, targetWeightKg, trendWeightKg })

  it('is the shown check-in itself when it starts the goal', () => {
    expect(goalStart(point('2026-11-21', 75, 82), [])).toEqual({
      date: '2026-11-21',
      trendWeightKg: 82,
    })
  })

  it('is the earliest check-in in the latest run with the same goal weight', () => {
    const earlier = [
      point('2026-10-24', 75, 84.5),
      point('2026-11-14', 75, 82.6),
      point('2026-10-31', 72, 84),
      point('2026-11-07', 75, 83.2),
    ]
    expect(goalStart(point('2026-11-21', 75, 82), earlier)).toEqual({
      date: '2026-11-07',
      trendWeightKg: 83.2,
    })
  })

  it('ends a run at a check-in with no goal weight', () => {
    const earlier = [point('2026-11-07', 75, 83.2), point('2026-11-14', null, 82.6)]
    expect(goalStart(point('2026-11-21', 75, 82), earlier)).toEqual({
      date: '2026-11-21',
      trendWeightKg: 82,
    })
  })

  // Heading for the same weight again after reaching it starts a new run.
  it('ends a run at a check-in that had reached the goal or was keeping a weight', () => {
    const earlier = [
      point('2026-10-03', 75, 90),
      point('2026-10-31', 75, 74.9, 'goal_reached'),
      point('2026-11-07', 75, 76.2, 'returning'),
      point('2026-11-14', 75, 77),
    ]
    expect(goalStart(point('2026-11-21', 75, 76.8), earlier)).toEqual({
      date: '2026-11-14',
      trendWeightKg: 77,
    })
  })

  it('compares goal weights in whole hundredths, as stored', () => {
    const earlier = [point('2026-11-14', 75.000_000_1, 82.6)]
    expect(goalStart(point('2026-11-21', 75, 82), earlier)?.date).toBe('2026-11-14')
  })

  it('ignores check-ins dated on or after the shown one', () => {
    const earlier = [point('2026-11-21', 75, 90), point('2026-11-28', 75, 81)]
    expect(goalStart(point('2026-11-21', 75, 82), earlier)?.trendWeightKg).toBe(82)
  })

  it('is null without a goal weight, or unless heading for the goal', () => {
    expect(goalStart(point('2026-11-21', null, 82), [point('2026-11-14', null, 83)])).toBeNull()
    expect(goalStart(point('2026-11-21', 75, 75.2, 'maintaining'), [])).toBeNull()
  })

  it('is the start of the run that ends at the shown check-in, and no earlier', () => {
    const day = fc.integer({ min: 0, max: 200 }).map((n) => addDays('2026-01-01', n))
    const checkin = fc.record({
      date: day,
      goalMode: fc.constantFrom(null, ...goalModes),
      targetWeightKg: fc.constantFrom(null, 72, 75),
      trendWeightKg: weightKg,
    })
    fc.assert(
      fc.property(
        // One check-in a day, as stored.
        fc.uniqueArray(checkin, { selector: (c) => c.date }),
        checkin,
        (earlier, shown) => {
          const start = goalStart(shown, earlier)
          const inRun = (c: GoalCheckin) =>
            c.goalMode === 'toward_goal' && c.targetWeightKg === shown.targetWeightKg
          if (shown.targetWeightKg === null || shown.goalMode !== 'toward_goal') {
            expect(start).toBeNull()
            return
          }
          if (start === null) throw new Error('expected a start')
          const before = earlier.filter((c) => c.date < shown.date)
          const inside = before.filter((c) => c.date >= start.date)
          expect(inside.every(inRun)).toBe(true)
          // The start's trend is that check-in's, and the one before it isn't in the run.
          const at = start.date === shown.date ? shown : before.find((c) => c.date === start.date)
          expect(at?.trendWeightKg).toBe(start.trendWeightKg)
          const previous = before
            .filter((c) => c.date < start.date)
            .sort((a, b) => b.date.localeCompare(a.date))[0]
          if (previous !== undefined) expect(inRun(previous)).toBe(false)
        },
      ),
    )
  })
})
