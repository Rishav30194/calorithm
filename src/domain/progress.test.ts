import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, weekdayOf } from './dates'
import {
  averageIntake,
  calendarWeeks,
  type DayProgress,
  habitCounts,
  intakeScaleTop,
  intakeSummary,
} from './progress'

const blank = (date: string): DayProgress => ({
  date,
  logged: false,
  kcal: 0,
  proteinG: 0,
  targetKcal: null,
  targetProteinG: null,
  maintenanceKcal: null,
  complete: false,
  weighedIn: false,
})

const logged = (
  date: string,
  kcal: number,
  proteinG: number,
  targetKcal: number | null = null,
  targetProteinG: number | null = null,
  maintenanceKcal: number | null = null,
): DayProgress => ({
  date,
  logged: true,
  kcal,
  proteinG,
  targetKcal,
  targetProteinG,
  maintenanceKcal,
  complete: false,
  weighedIn: false,
})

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
  maintenanceKcal: fc.option(fc.integer({ min: 1000, max: 6000 })),
  complete: fc.boolean(),
  weighedIn: fc.boolean(),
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

describe('intakeSummary', () => {
  it('is empty with no logged day before today', () => {
    expect(intakeSummary([blank('2026-11-23'), logged(today, 2000, 100, 2000)], today)).toEqual({
      loggedDays: 0,
      averageKcal: null,
      vsTarget: null,
      vsMaintenance: null,
    })
  })

  // Hand-computed: the average of 1800, 2300, and 2001 is 2033.67, so 2,034. Against the
  // target, (−200 + 300) / 2 = 50 over 2 days; against maintenance, (2001 − 2500) on 1 day.
  it('averages the logged days before today, and each day’s difference from its own lines', () => {
    const days = [
      logged('2026-11-20', 1800, 0, 2000),
      blank('2026-11-21'),
      logged('2026-11-22', 2300, 0, 2000),
      logged('2026-11-24', 2001, 0, null, null, 2500),
      logged(today, 9000, 0, 2000, null, 2500),
    ]
    expect(intakeSummary(days, today)).toEqual({
      loggedDays: 3,
      averageKcal: 2034,
      vsTarget: { kcal: 50, days: 2 },
      vsMaintenance: { kcal: -499, days: 1 },
    })
  })

  it('rounds the average difference to whole kcal', () => {
    const days = [logged('2026-11-23', 2001, 0, 2000), logged('2026-11-24', 2002, 0, 2000)]
    expect(intakeSummary(days, today).vsTarget).toEqual({ kcal: 2, days: 2 })
  })
})

describe('intakeSummary properties', () => {
  it('counts each logged day before today once, and differences only days with the line', () => {
    fc.assert(
      fc.property(fc.array(progressDay), day, (days, d) => {
        const counted = days.filter((one) => one.logged && one.date < d)
        const summary = intakeSummary(days, d)
        expect(summary.loggedDays).toBe(counted.length)
        expect(summary.averageKcal === null).toBe(counted.length === 0)
        const targeted = counted.filter((one) => one.targetKcal !== null)
        expect(summary.vsTarget?.days ?? 0).toBe(targeted.length)
        if (summary.vsTarget) {
          const gaps = targeted.map((one) => one.kcal - (one.targetKcal ?? 0))
          expect(summary.vsTarget.kcal).toBeGreaterThanOrEqual(Math.floor(Math.min(...gaps)))
          expect(summary.vsTarget.kcal).toBeLessThanOrEqual(Math.ceil(Math.max(...gaps)))
          expect(Number.isInteger(summary.vsTarget.kcal)).toBe(true)
        }
        const maintained = counted.filter((one) => one.maintenanceKcal !== null)
        expect(summary.vsMaintenance?.days ?? 0).toBe(maintained.length)
      }),
    )
  })
})

describe('intakeScaleTop', () => {
  it('is 500 kcal for an empty or all-zero range, so the chart never divides by zero', () => {
    expect(intakeScaleTop([])).toBe(500)
    expect(intakeScaleTop([blank('2026-11-23'), logged('2026-11-24', 0, 0)])).toBe(500)
  })

  it('rounds the highest intake, target, or maintenance up to the next 500 kcal', () => {
    expect(intakeScaleTop([logged('2026-11-23', 1800, 0, 2000, null, 2499)])).toBe(2500)
    expect(intakeScaleTop([logged('2026-11-23', 2500, 0, 2000)])).toBe(2500)
    expect(intakeScaleTop([logged('2026-11-23', 2501, 0)])).toBe(3000)
  })

  it('is at least every value shown, for any days', () => {
    fc.assert(
      fc.property(fc.array(progressDay), (days) => {
        const top = intakeScaleTop(days)
        expect(top % 500).toBe(0)
        expect(top).toBeGreaterThan(0)
        for (const one of days) {
          expect(top).toBeGreaterThanOrEqual(one.kcal)
          expect(top).toBeGreaterThanOrEqual(one.targetKcal ?? 0)
          expect(top).toBeGreaterThanOrEqual(one.maintenanceKcal ?? 0)
        }
      }),
    )
  })
})

describe('calendarWeeks', () => {
  // 2026-11-01 is a Sunday and 2026-11-04 a Wednesday.
  it('lays the days out Monday to Sunday, with no day outside the range', () => {
    expect(calendarWeeks('2026-11-01', '2026-11-04')).toEqual([
      [null, null, null, null, null, null, '2026-11-01'],
      ['2026-11-02', '2026-11-03', '2026-11-04', null, null, null, null],
    ])
  })

  it('is empty when the range is', () => {
    expect(calendarWeeks('2026-11-04', '2026-11-03')).toEqual([])
  })

  it('holds every day once, each in its weekday’s column', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: 0, max: 400 }), (first, length) => {
        const last = addDays(first, length)
        const weeks = calendarWeeks(first, last)
        const shown = weeks.flat().filter((one) => one !== null)
        expect(shown).toHaveLength(daysBetween(first, last) + 1)
        expect(shown[0]).toBe(first)
        expect(shown.at(-1)).toBe(last)
        for (const week of weeks) {
          expect(week).toHaveLength(7)
          week.forEach((one, column) => {
            if (one !== null) expect(weekdayOf(one)).toBe(column)
          })
        }
      }),
    )
  })
})

describe('habitCounts', () => {
  const mark = (date: string, complete: boolean, weighedIn: boolean): DayProgress => ({
    ...blank(date),
    complete,
    weighedIn,
  })

  // 2026-11-25 is a Wednesday: this week so far is Monday 23 to Wednesday 25.
  it('counts this week up to today, and the whole range up to today', () => {
    const days = [
      mark('2026-11-20', true, true),
      mark('2026-11-22', true, false),
      mark('2026-11-23', false, true),
      mark('2026-11-24', true, true),
      mark(today, false, true),
      mark('2026-11-26', true, true),
    ]
    expect(habitCounts(days, today)).toEqual({
      weighedIn: { week: 3, range: 4 },
      complete: { week: 1, range: 3 },
    })
  })

  it('is zero for no days', () => {
    expect(habitCounts([], today)).toEqual({
      weighedIn: { week: 0, range: 0 },
      complete: { week: 0, range: 0 },
    })
  })

  it('never counts more than 7 this week, nor more in the week than in the range', () => {
    fc.assert(
      fc.property(fc.array(progressDay), day, (days, d) => {
        const unique = [...new Map(days.map((one) => [one.date, one])).values()]
        const counts = habitCounts(unique, d)
        for (const habit of [counts.weighedIn, counts.complete]) {
          expect(habit.week).toBeLessThanOrEqual(7)
          expect(habit.week).toBeLessThanOrEqual(habit.range)
        }
      }),
    )
  })
})
