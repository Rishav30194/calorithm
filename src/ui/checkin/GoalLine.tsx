import type { CSSProperties, ReactNode } from 'react'

import { formatWeight } from '@/domain/format'
import { maintenanceBand } from '@/domain/goal'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { BAND_FROM, BAND_TO, bandShare, lineShare } from './goalShare'

type Props = {
  mode: 'toward_goal' | 'goal_reached' | 'maintaining' | 'returning'
  // The trend where this goal weight began; only a goal still ahead draws from it.
  startKg: number | null
  targetKg: number
  trendKg: number
  unit: WeightUnit
  locale: string
}

const percent = (share: number): string => `${share * 100}%`

// A label over a point on the line, kept inside the line's width at either end.
const Above = ({ share, children }: { share: number; children: ReactNode }) => {
  const style: CSSProperties = {
    left: percent(share),
    transform: `translateX(-${percent(share)})`,
  }
  return (
    <div>
      <span className="relative inline-block font-semibold whitespace-nowrap" style={style}>
        {children}
      </span>
    </div>
  )
}

const Marker = ({ share }: { share: number }) => (
  <div
    className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent"
    style={{ left: percent(share) }}
  />
)

// The goal as a line with the check-in's trend marked (decision 0055): from where this goal
// weight began to the goal, or, once the goal is reached, the band the trend is kept in. The
// text under it holds the same facts, so the line is hidden from screen readers.
export const GoalLine = ({ mode, startKg, targetKg, trendKg, unit, locale }: Props) => {
  const text = strings.checkin
  const weight = (kg: number) => formatWeight(kg, unit, locale)
  const trend = text.lineTrend(weight(trendKg))

  if (mode === 'toward_goal') {
    if (startKg === null) return null
    const share = lineShare(startKg, targetKg, trendKg)
    return (
      <div aria-hidden="true" className="flex flex-col gap-1 text-caption">
        <Above share={share}>{trend}</Above>
        <div className="relative h-2 rounded-full bg-border">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-accent"
            style={{ width: percent(share) }}
          />
          <Marker share={share} />
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 text-muted">
          <span>{text.lineStart(weight(startKg))}</span>
          <span>{text.lineGoal(weight(targetKg))}</span>
        </div>
      </div>
    )
  }

  const { lowKg, highKg } = maintenanceBand(targetKg)
  const share = bandShare(lowKg, highKg, trendKg)
  return (
    <div aria-hidden="true" className="flex flex-col gap-1 text-caption">
      <Above share={share}>{trend}</Above>
      <div className="relative h-2 rounded-full bg-border">
        <div
          className="absolute inset-y-0 rounded-full bg-accent/40"
          style={{ left: percent(BAND_FROM), right: percent(1 - BAND_TO) }}
        />
        <Marker share={share} />
      </div>
      <div
        className="flex flex-wrap justify-between gap-x-3 text-muted"
        style={{ marginInline: percent(BAND_FROM) }}
      >
        <span>{weight(lowKg)}</span>
        <span>{weight(highKg)}</span>
      </div>
    </div>
  )
}
