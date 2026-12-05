import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import type { TrendPoint } from '@/domain/trend'
import { formatMonth, groupByMonth, monthOf } from './months'

const point = (date: string, weighInKg: number | null): TrendPoint => ({
  date,
  trendKg: 80,
  weighInKg,
})

describe('groupByMonth', () => {
  it('groups weigh-ins by month, newest month and day first, skipping days without one', () => {
    const groups = groupByMonth([
      point('2026-10-30', 81),
      point('2026-10-31', null),
      point('2026-11-01', 80),
      point('2026-11-02', null),
      point('2026-11-21', 79),
    ])
    expect(groups.map((group) => group.month)).toEqual(['2026-11', '2026-10'])
    expect(groups[0]?.points.map((p) => p.date)).toEqual(['2026-11-21', '2026-11-01'])
    expect(groups[1]?.points.map((p) => p.date)).toEqual(['2026-10-30'])
  })

  it('leaves out a month with no weigh-in and returns nothing without one', () => {
    expect(groupByMonth([point('2026-09-30', 80), point('2026-10-15', null)])).toHaveLength(1)
    expect(groupByMonth([point('2026-10-15', null)])).toEqual([])
  })

  it('keeps every weigh-in once, in its own month', () => {
    const day = fc
      .tuple(
        fc.integer({ min: 2000, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
      )
      .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(day, fc.option(fc.integer({ min: 20, max: 400 }))), {
          selector: ([date]) => date,
        }),
        (rows) => {
          const points = rows
            .map(([date, kg]) => point(date, kg))
            .sort((a, b) => a.date.localeCompare(b.date))
          const groups = groupByMonth(points)
          const listed = groups.flatMap((group) => group.points)
          expect(listed.map((p) => p.date)).toEqual(
            points
              .filter((p) => p.weighInKg !== null)
              .map((p) => p.date)
              .reverse(),
          )
          for (const group of groups) {
            for (const p of group.points) expect(monthOf(p.date)).toBe(group.month)
          }
        },
      ),
    )
  })
})

describe('formatMonth', () => {
  it('names the month and year in the locale, whatever the time zone', () => {
    expect(formatMonth('2026-11', 'en-GB')).toBe('November 2026')
    expect(formatMonth('2027-01', 'en-US')).toBe('January 2027')
  })
})
