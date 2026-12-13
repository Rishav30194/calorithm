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
  it.each([
    // Hand-computed: 1.5% of 80 kg is 1.2 kg.
    { rule: 'is 1.5% either side of the target weight', target: 80, lowKg: 78.8, highKg: 81.2 },
    // Hand-computed: 1.5% of 60 kg is 0.9 kg, under the 1 kg minimum.
    { rule: 'is at least 1 kg either side', target: 60, lowKg: 59, highKg: 61 },
  ])('$rule', ({ target, lowKg, highKg }) => {
    expect(maintenanceBand(target)).toEqual({ lowKg, highKg })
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
  it.each([
    {
      rule: 'uses the profile rate with no target weight',
      trend: 80,
      rate: -0.5,
      target: null,
      mode: null,
      applied: -0.5,
    },
    {
      rule: 'uses the profile rate with no target weight (0)',
      trend: 80,
      rate: 0,
      target: null,
      mode: null,
      applied: 0,
    },
    {
      rule: 'heads for a lower goal weight at the profile rate',
      trend: 80,
      rate: -0.5,
      target: 75,
      mode: 'toward_goal',
      applied: -0.5,
    },
    {
      rule: 'heads for a higher goal weight at the profile rate',
      trend: 70,
      rate: 0.25,
      target: 75,
      mode: 'toward_goal',
      applied: 0.25,
    },
    {
      rule: 'reaches a loss goal at it, and asks for a rate of 0',
      trend: 75,
      rate: -0.5,
      target: 75,
      mode: 'goal_reached',
      applied: 0,
    },
    {
      rule: 'reaches a loss goal past it',
      trend: 74.9,
      rate: -0.5,
      target: 75,
      mode: 'goal_reached',
      applied: 0,
    },
    {
      rule: 'reaches a gain goal past it',
      trend: 75.1,
      rate: 0.25,
      target: 75,
      mode: 'goal_reached',
      applied: 0,
    },
    // Hand-computed: the band around 80 kg is 78.8 to 81.2 kg.
    {
      rule: 'keeps a rate of 0 at the band’s low edge',
      trend: 78.8,
      rate: 0,
      target: 80,
      mode: 'maintaining',
      applied: 0,
    },
    {
      rule: 'keeps a rate of 0 inside the band',
      trend: 80,
      rate: 0,
      target: 80,
      mode: 'maintaining',
      applied: 0,
    },
    {
      rule: 'keeps a rate of 0 at the band’s high edge',
      trend: 81.2,
      rate: 0,
      target: 80,
      mode: 'maintaining',
      applied: 0,
    },
    // Hand-computed: 0.25% of 81.21 kg is 0.203, so 0.2 kg a week; of 78.79 kg, 0.19.
    {
      rule: 'sets the slow rate back down toward the band above it',
      trend: 81.21,
      rate: 0,
      target: 80,
      mode: 'returning',
      applied: -0.2,
    },
    {
      rule: 'sets the slow rate back up toward the band below it',
      trend: 78.79,
      rate: 0,
      target: 80,
      mode: 'returning',
      applied: 0.19,
    },
  ] as const)('$rule', ({ trend, rate, target, mode, applied }) => {
    expect(
      planGoal({ trendWeightKg: trend, goalRateKgPerWeek: rate, targetWeightKg: target }),
    ).toEqual({
      mode,
      rateKgPerWeek: applied,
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
  it.each([
    // Hand-computed: 5 kg at 0.5 kg a week is 10 weeks, 70 days.
    {
      rule: 'counts the weeks left at the applied rate',
      trend: 80,
      goal: 75,
      rate: -0.5,
      days: 70,
    },
    // Hand-computed: 1 kg at 0.3 kg a week is 23.3 days, so the 24th day.
    { rule: 'rounds up to a whole day', trend: 70, goal: 71, rate: 0.3, days: 24 },
    // Hand-computed: 0.29 kg at 0.07 kg a week is exactly 29 days.
    { rule: 'keeps a whole number of days exact', trend: 70, goal: 70.29, rate: 0.07, days: 29 },
    { rule: 'is absent with a rate of 0', trend: 80, goal: 75, rate: 0, days: null },
    {
      rule: 'is absent with a rate away from the goal',
      trend: 80,
      goal: 75,
      rate: 0.5,
      days: null,
    },
    { rule: 'is absent with the goal reached', trend: 75, goal: 75, rate: -0.5, days: null },
  ])('$rule', ({ trend, goal, rate, days }) => {
    expect(projectedGoalDate('2026-11-29', trend, goal, rate)).toBe(
      days === null ? null : addDays('2026-11-29', days),
    )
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
  // A loss goal must be below the trend and a gain goal above it; any weight can be kept.
  it.each([
    [80, -0.5, 75, true],
    [80, -0.5, 80, false],
    [80, -0.5, 85, false],
    [70, 0.25, 75, true],
    [70, 0.25, 65, false],
    [80, 0, 70, true],
    [80, 0, 90, true],
  ])('from %f kg at %f kg a week, a goal of %f kg is ahead: %s', (trend, rate, target, ahead) => {
    expect(goalAhead(trend, rate, target)).toBe(ahead)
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

  it.each([
    // Hand-computed: 2,500 − 0.5 × 1,100 = 1,950 kcal; 5 kg at 0.5 kg a week is 70 days.
    {
      rule: 'gives the daily kcal and the projected date toward a goal',
      change: {},
      expected: { mode: 'toward_goal', kcal: 1950, days: 70 },
    },
    // Hand-computed: 1% of 80 kg caps the rate at 0.8 kg a week; 5 kg takes 43.75, so 44 days.
    {
      rule: 'projects at the capped rate',
      change: { goalRateKgPerWeek: -2 },
      expected: { mode: 'toward_goal', kcal: 2500 - 880, days: 44 },
    },
    {
      rule: 'gives maintenance and no date while keeping a weight',
      change: { goalRateKgPerWeek: 0, targetWeightKg: 80 },
      expected: { mode: 'maintaining', kcal: 2500, days: null },
    },
    // Hand-computed: 1,200 − 1,500 is 300 kcal a day under maintenance, 0.27 kg a week; 5 kg
    // takes 129.6, so 130 days.
    {
      rule: 'applies the calorie floor, and projects at the rate the floor leaves',
      change: { maintenanceKcal: 1500, goalRateKgPerWeek: -0.8 },
      expected: { mode: 'toward_goal', kcal: 1200, days: 130 },
    },
    {
      rule: 'has no date when the floor leaves no deficit',
      change: { maintenanceKcal: 1100, goalRateKgPerWeek: -0.5 },
      expected: { mode: 'toward_goal', kcal: 1200, days: null },
    },
  ] as const)('$rule', ({ change, expected: { mode, kcal, days } }) => {
    expect(goalPreview({ ...base, ...change })).toEqual({
      mode,
      kcal,
      projectedDate: days === null ? null : addDays('2026-11-29', days),
    })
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

  it.each([
    {
      rule: 'is the shown check-in itself when it starts the goal',
      shown: point('2026-11-21', 75, 82),
      earlier: [],
      start: { date: '2026-11-21', trendWeightKg: 82 },
    },
    {
      rule: 'is the earliest check-in in the latest run with the same goal weight',
      shown: point('2026-11-21', 75, 82),
      earlier: [
        point('2026-10-24', 75, 84.5),
        point('2026-11-14', 75, 82.6),
        point('2026-10-31', 72, 84),
        point('2026-11-07', 75, 83.2),
      ],
      start: { date: '2026-11-07', trendWeightKg: 83.2 },
    },
    {
      rule: 'ends a run at a check-in with no goal weight',
      shown: point('2026-11-21', 75, 82),
      earlier: [point('2026-11-07', 75, 83.2), point('2026-11-14', null, 82.6)],
      start: { date: '2026-11-21', trendWeightKg: 82 },
    },
    {
      // Heading for the same weight again after reaching it starts a new run.
      rule: 'ends a run at a check-in that had reached the goal or was keeping a weight',
      shown: point('2026-11-21', 75, 76.8),
      earlier: [
        point('2026-10-03', 75, 90),
        point('2026-10-31', 75, 74.9, 'goal_reached'),
        point('2026-11-07', 75, 76.2, 'returning'),
        point('2026-11-14', 75, 77),
      ],
      start: { date: '2026-11-14', trendWeightKg: 77 },
    },
    {
      rule: 'compares goal weights in whole hundredths, as stored',
      shown: point('2026-11-21', 75, 82),
      earlier: [point('2026-11-14', 75.000_000_1, 82.6)],
      start: { date: '2026-11-14', trendWeightKg: 82.6 },
    },
    {
      rule: 'ignores check-ins dated on or after the shown one',
      shown: point('2026-11-21', 75, 82),
      earlier: [point('2026-11-21', 75, 90), point('2026-11-28', 75, 81)],
      start: { date: '2026-11-21', trendWeightKg: 82 },
    },
    {
      rule: 'is null without a goal weight',
      shown: point('2026-11-21', null, 82),
      earlier: [point('2026-11-14', null, 83)],
      start: null,
    },
    {
      rule: 'is null unless heading for the goal',
      shown: point('2026-11-21', 75, 75.2, 'maintaining'),
      earlier: [],
      start: null,
    },
  ])('$rule', ({ shown, earlier, start }) => {
    expect(goalStart(shown, earlier)).toEqual(start)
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
