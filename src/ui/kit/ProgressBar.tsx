// danger: kcal past its target, where that matters.
export type ProgressTone = 'kcal' | 'protein' | 'accent' | 'danger'

// Static class names, so Tailwind finds each one in the source.
const fillClass: Record<ProgressTone, string> = {
  kcal: 'bg-kcal',
  protein: 'bg-protein',
  accent: 'bg-accent',
  danger: 'bg-danger',
}

type Props = {
  // How full, from 0 to 1; anything outside is clamped, and a missing value shows empty.
  share: number
  tone: ProgressTone
  // Thinner, for a bar inside a table cell.
  thin?: boolean
}

// A bar that repeats a number shown beside it, so it's hidden from screen readers.
export const ProgressBar = ({ share, tone, thin = false }: Props) => {
  const percent = Number.isFinite(share) ? Math.min(100, Math.max(0, share * 100)) : 0
  return (
    <div
      aria-hidden="true"
      className={`${thin ? 'h-1.5' : 'h-2'} overflow-hidden rounded-full bg-border`}
    >
      <div
        data-fill
        className={`h-full rounded-full ${fillClass[tone]}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
