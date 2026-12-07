import type { Meter } from '@/domain/week'

export type ProgressTone = 'kcal' | 'protein'

// Static class names, so Tailwind finds each one in the source.
const fillClass: Record<ProgressTone, string> = {
  kcal: 'bg-kcal',
  protein: 'bg-protein',
}

type Props = {
  // How full, from 0 to 1; anything outside is clamped, and a missing value shows empty.
  share: number
  tone: ProgressTone
  // Past the target: where the target falls on a bar that runs to the amount eaten. The bar
  // is full, a gap in the track's color marks the target, and the part past it is in the
  // text color (decision 0066).
  targetShare?: number
}

// A day's meter as a bar's props.
export const meterBar = (meter: Meter): { share: number; targetShare?: number } => {
  switch (meter.kind) {
    case 'under':
      return { share: meter.share }
    case 'on':
      return { share: 1 }
    case 'over':
      return { share: 1, targetShare: meter.targetShare }
  }
}

const percentOf = (share: number) =>
  Number.isFinite(share) ? Math.min(100, Math.max(0, share * 100)) : 0

// A bar that repeats a number shown beside it, so it's hidden from screen readers.
export const ProgressBar = ({ share, tone, targetShare }: Props) => {
  const target = targetShare === undefined ? null : percentOf(targetShare)
  return (
    <div aria-hidden="true" className="relative h-2 overflow-hidden rounded-full bg-border">
      <div
        data-fill
        className={`h-full rounded-full ${fillClass[tone]}`}
        style={{ width: target === null ? `${percentOf(share)}%` : `calc(${target}% - 1px)` }}
      />
      {target !== null && (
        <div
          data-past
          className="absolute inset-y-0 right-0 rounded-full bg-text"
          style={{ left: `calc(${target}% + 1px)` }}
        />
      )}
    </div>
  )
}
