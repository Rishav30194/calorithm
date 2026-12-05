import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { trend } from '@/domain/trend'

import { CHART, chartGeometry } from './chart'

const bottom = CHART.height - CHART.bottom
const right = CHART.width - CHART.right
const plotHeight = bottom - CHART.top

describe('chartGeometry', () => {
  it('is null without points', () => {
    expect(chartGeometry([], '2026-11-01', '2026-11-30', 'kg')).toBeNull()
  })

  it('spans the days across and the weights down, highest at the top', () => {
    const points = trend(
      [
        { date: '2026-11-01', kg: 82 },
        { date: '2026-11-03', kg: 80 },
      ],
      '2026-11-01',
      '2026-11-03',
    )
    const geometry = chartGeometry(points, '2026-11-01', '2026-11-03', 'kg')
    expect(geometry?.lowKg).toBe(80)
    expect(geometry?.highKg).toBe(82)
    expect(geometry?.dots).toEqual([
      { date: '2026-11-01', x: CHART.left, y: CHART.top },
      { date: '2026-11-03', x: right, y: bottom },
    ])
    // The middle day sits at 8 + 304 ÷ 2 = 160. The trend: 82, carried at 82, then
    // 82 + 0.1 × (80 − 82) = 81.8, which is 8 + (0.2 ÷ 2) × 204 = 28.4 down.
    expect(geometry?.trendPath).toBe(`M${CHART.left} ${CHART.top} L160 ${CHART.top} L${right} 28.4`)
    expect(geometry?.days).toEqual([
      { date: '2026-11-01', x: CHART.left, y: CHART.top },
      { date: '2026-11-02', x: 160, y: CHART.top },
      { date: '2026-11-03', x: right, y: 28.4 },
    ])
  })

  it('puts gridlines on round weights, at their height', () => {
    const points = trend(
      [
        { date: '2026-11-01', kg: 82 },
        { date: '2026-11-03', kg: 80 },
      ],
      '2026-11-01',
      '2026-11-03',
    )
    // 80 to 82 kg with up to 4 lines: steps of 0.5 give 5, so steps of 1.
    expect(chartGeometry(points, '2026-11-01', '2026-11-03', 'kg')?.grid).toEqual([
      { value: 80, y: bottom },
      { value: 81, y: CHART.top + plotHeight / 2 },
      { value: 82, y: CHART.top },
    ])
  })

  it('puts gridlines on round pounds for a chart in lb', () => {
    const points = trend(
      [
        { date: '2026-11-01', kg: 82 },
        { date: '2026-11-03', kg: 80 },
      ],
      '2026-11-01',
      '2026-11-03',
    )
    // 80 to 82 kg is 176.37 to 180.78 lb: steps of 1 give 4, from 177 to 180.
    const grid = chartGeometry(points, '2026-11-01', '2026-11-03', 'lb')?.grid ?? []
    expect(grid.map((line) => line.value)).toEqual([177, 178, 179, 180])
    // 180 lb is 81.65 kg, (82 − 81.65) ÷ 2 of the way down.
    expect(grid.at(-1)?.y).toBeCloseTo(CHART.top + ((82 - 180 * 0.45359237) / 2) * plotHeight, 1)
  })

  it('never puts gridlines a quarter apart', () => {
    // 79.6 to 80.6 kg would take 0.25 steps without a minimum.
    const points = trend(
      [
        { date: '2026-11-01', kg: 79.6 },
        { date: '2026-11-02', kg: 80.6 },
      ],
      '2026-11-01',
      '2026-11-02',
    )
    const geometry = chartGeometry(points, '2026-11-01', '2026-11-02', 'kg')
    expect(geometry?.grid.map((line) => line.value)).toEqual([80, 80.5])
  })

  it('widens a range under 1 kg around its middle', () => {
    const points = trend([{ date: '2026-11-01', kg: 80 }], '2026-11-01', '2026-11-01')
    const geometry = chartGeometry(points, '2026-11-01', '2026-11-01', 'kg')
    expect(geometry?.lowKg).toBe(79.5)
    expect(geometry?.highKg).toBe(80.5)
    expect(geometry?.dots[0]?.y).toBe(CHART.top + plotHeight / 2)
    expect(geometry?.grid.map((line) => line.value)).toEqual([79.5, 80, 80.5])
  })

  it('keeps every point and gridline inside the plot, with 2 to 4 gridlines', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 20, max: 400, noNaN: true }), { minLength: 1, maxLength: 120 }),
        fc.constantFrom('kg' as const, 'lb' as const),
        (weights, unit) => {
          const weighIns = weights.map((kg, index) => ({
            date: new Date(Date.UTC(2026, 7, 24 + index)).toISOString().slice(0, 10),
            kg,
          }))
          const last = weighIns.at(-1)?.date ?? '2026-08-24'
          const geometry = chartGeometry(
            trend(weighIns, '2026-08-24', last),
            '2026-08-24',
            last,
            unit,
          )
          for (const point of [...(geometry?.dots ?? []), ...(geometry?.days ?? [])]) {
            expect(point.x).toBeGreaterThanOrEqual(CHART.left)
            expect(point.x).toBeLessThanOrEqual(right)
            expect(point.y).toBeGreaterThanOrEqual(CHART.top)
            expect(point.y).toBeLessThanOrEqual(bottom)
          }
          const grid = geometry?.grid ?? []
          expect(grid.length).toBeGreaterThanOrEqual(2)
          expect(grid.length).toBeLessThanOrEqual(4)
          for (const line of grid) {
            expect(line.y).toBeGreaterThanOrEqual(CHART.top)
            expect(line.y).toBeLessThanOrEqual(bottom)
          }
        },
      ),
    )
  })
})
