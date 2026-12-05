import { describe, expect, it } from 'vitest'

import type { DayProgress } from '@/domain/progress'

import { INTAKE_CHART, intakeGeometry } from './intakeChart'

const day = (date: string, overrides: Partial<DayProgress> = {}): DayProgress => ({
  date,
  logged: false,
  kcal: 0,
  proteinG: 0,
  targetKcal: null,
  targetProteinG: null,
  maintenanceKcal: null,
  complete: false,
  weighedIn: false,
  ...overrides,
})

const { left, top, bottom, height, width, right } = INTAKE_CHART
const plotHeight = height - top - bottom
const plotWidth = width - left - right

describe('intakeGeometry', () => {
  it('draws a bar only for a logged day, scaled to the top', () => {
    const days = [
      day('2026-11-01', { logged: true, kcal: 1000 }),
      day('2026-11-02'),
      day('2026-11-03', { logged: true, kcal: 0 }),
      day('2026-11-04', { logged: true, kcal: 2000 }),
    ]
    const { bars } = intakeGeometry(days, 2000)
    expect(bars.map((bar) => bar.date)).toEqual(['2026-11-01', '2026-11-03', '2026-11-04'])
    // Four slots of plotWidth / 4; each bar is 70% of its slot, centred.
    const slot = plotWidth / 4
    expect(bars[0]?.x).toBeCloseTo(left + slot * 0.15, 1)
    expect(bars[0]?.width).toBeCloseTo(slot * 0.7, 1)
    expect(bars[0]?.height).toBeCloseTo(plotHeight / 2, 1)
    expect(bars[1]?.height).toBe(0)
    expect(bars[2]?.y).toBe(top)
    expect(bars[2]?.height).toBeCloseTo(plotHeight, 1)
  })

  it('draws each line as steps, broken where a day has none', () => {
    const days = [
      day('2026-11-01'),
      day('2026-11-02', { targetKcal: 2000 }),
      day('2026-11-03', { targetKcal: 1000 }),
    ]
    const slot = plotWidth / 3
    const y = (kcal: number) => top + (1 - kcal / 2000) * plotHeight
    const round = (value: number) => Math.round(value * 10) / 10
    const { targetPath, maintenancePath } = intakeGeometry(days, 2000)
    expect(targetPath).toBe(
      `M${round(left + slot)} ${round(y(2000))} H${round(left + slot * 2)} V${round(y(1000))} H${round(left + slot * 3)}`,
    )
    expect(maintenancePath).toBe('')
  })

  it('starts a new run after a gap', () => {
    const days = [
      day('2026-11-01', { maintenanceKcal: 2000 }),
      day('2026-11-02'),
      day('2026-11-03', { maintenanceKcal: 2000 }),
    ]
    const path = intakeGeometry(days, 2000).maintenancePath
    expect(path.match(/M/g)).toHaveLength(2)
  })

  it('places each gridline at its value and the centre of each day across the plot', () => {
    const days = [day('2026-11-01'), day('2026-11-02')]
    const { grid, centers } = intakeGeometry(days, 2000, [0, 1000, 2000])
    expect(grid).toEqual([
      { value: 0, y: top + plotHeight },
      { value: 1000, y: top + plotHeight / 2 },
      { value: 2000, y: top },
    ])
    expect(centers).toEqual([left + plotWidth / 4, left + (plotWidth * 3) / 4])
  })

  it('draws nothing for no days', () => {
    expect(intakeGeometry([], 500)).toEqual({
      bars: [],
      targetPath: '',
      maintenancePath: '',
      grid: [],
      centers: [],
    })
  })
})
