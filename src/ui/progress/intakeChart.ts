import type { DayProgress } from '@/domain/progress'

export const INTAKE_CHART = { width: 320, height: 220, left: 4, right: 4, top: 8, bottom: 4 }

export type Bar = { date: string; x: number; y: number; width: number; height: number }

export type IntakeGeometry = {
  // One per logged day; an unlogged day is a gap, not a bar of 0.
  bars: Bar[]
  // SVG paths of the target and maintenance as steps, one per day; empty without any.
  targetPath: string
  maintenancePath: string
  // Each gridline's kcal and height, and each day's centre across the plot, for the readout.
  grid: { value: number; y: number }[]
  centers: number[]
}

const round = (value: number) => Math.round(value * 10) / 10

// Places each day in an equal slot across the chart, and kcal from 0 at the bottom to `top`.
// gridValues are the kcal of the gridlines, from `ticks`.
export const intakeGeometry = (
  days: readonly DayProgress[],
  topKcal: number,
  gridValues: readonly number[] = [],
): IntakeGeometry => {
  const { width, height, left, right, top, bottom } = INTAKE_CHART
  const slot = (width - left - right) / Math.max(1, days.length)
  const plotHeight = height - top - bottom
  const y = (kcal: number) => top + (1 - Math.min(kcal, topKcal) / topKcal) * plotHeight

  const steps = (lineOf: (day: DayProgress) => number | null): string => {
    const parts: string[] = []
    let previous: number | null = null
    days.forEach((day, i) => {
      const value = lineOf(day)
      if (value === null) {
        previous = null
        return
      }
      if (previous === null) parts.push(`M${round(left + i * slot)} ${round(y(value))}`)
      else if (value !== previous) parts.push(`V${round(y(value))}`)
      parts.push(`H${round(left + (i + 1) * slot)}`)
      previous = value
    })
    // Consecutive equal days add one H each; keep only the last of a run.
    return parts
      .filter((part, i) => !(part.startsWith('H') && parts[i + 1]?.startsWith('H')))
      .join(' ')
  }

  return {
    bars: days.flatMap((day, i) => {
      if (!day.logged) return []
      const barTop = y(day.kcal)
      return [
        {
          date: day.date,
          x: round(left + i * slot + slot * 0.15),
          y: round(barTop),
          width: round(slot * 0.7),
          height: round(top + plotHeight - barTop),
        },
      ]
    }),
    targetPath: steps((day) => day.targetKcal),
    maintenancePath: steps((day) => day.maintenanceKcal),
    grid: gridValues.map((value) => ({ value, y: y(value) })),
    centers: days.map((_, i) => left + (i + 0.5) * slot),
  }
}
