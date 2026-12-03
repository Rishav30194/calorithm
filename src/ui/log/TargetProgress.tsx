import type { TargetView } from '@/data/storage'
import { formatKcal, formatProtein } from '@/domain/format'
import type { DailyTargets } from '@/domain/nutrition'
import { leftOf } from '@/domain/targets'
import { strings } from '@/strings'

import { routeHref } from '../routes'

// trimmed: the calorie floor left the higher-calorie days less than set (decision 0033).
export type ShownTargets = DailyTargets & { trimmed?: boolean }

type Props = {
  total: DailyTargets
  targets: ShownTargets | null
  locale: string
  // Eaten or left, remembered on the device; eaten when left out.
  view?: TargetView
  onViewChange?: (view: TargetView) => void
}

const views: readonly TargetView[] = ['eaten', 'left']

// The bar text for eaten, or for what's left (or over) of the target.
const barText = (
  view: TargetView,
  eaten: number,
  target: number,
  places: number,
  format: (value: number) => string,
): string => {
  const text = strings.targets
  if (view === 'eaten') return text.progress(format(eaten), format(target))
  const { amount, over } = leftOf(eaten, target, places)
  return over
    ? text.overBy(format(amount), format(target))
    : text.leftOf(format(amount), format(target))
}

// The bar repeats the text beside it, so it's hidden from screen readers.
const Bar = ({ label, text, share }: { label: string; text: string; share: number }) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-baseline justify-between gap-2">
      <span className="font-medium">{label}</span>
      <span>{text}</span>
    </div>
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-border">
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }}
      />
    </div>
  </div>
)

// The day's intake against the latest check-in's targets, or a pointer to the check-in.
export const TargetProgress = ({ total, targets, locale, view = 'eaten', onViewChange }: Props) => {
  const text = strings.targets
  if (targets === null) {
    return (
      <p className="text-muted">
        {text.none}{' '}
        <a
          href={routeHref({ tab: 'checkin', screen: 'checkin' })}
          className="font-medium text-text underline"
        >
          {text.goToCheckin}
        </a>
      </p>
    )
  }
  return (
    <section aria-label={text.title} className="flex flex-col gap-3 rounded-card bg-surface p-3">
      {onViewChange && (
        <fieldset className="flex items-center gap-2 self-end">
          <legend className="sr-only">{text.view}</legend>
          {views.map((option) => (
            <label
              key={option}
              className={`flex min-h-11 min-w-16 cursor-pointer items-center justify-center rounded-control border px-3 text-caption font-medium has-focus-visible:outline-2 ${
                view === option
                  ? 'border-accent bg-accent font-semibold text-accent-text'
                  : 'border-control'
              }`}
            >
              <input
                type="radio"
                name="target-view"
                value={option}
                checked={view === option}
                onChange={() => onViewChange(option)}
                className="sr-only"
              />
              {text[option]}
            </label>
          ))}
        </fieldset>
      )}
      <Bar
        label={strings.checkin.kcalTarget}
        text={barText(view, total.kcal, targets.kcal, 0, (value) => formatKcal(value, locale))}
        share={total.kcal / targets.kcal}
      />
      <Bar
        label={strings.checkin.proteinTarget}
        text={barText(view, total.proteinG, targets.proteinG, 1, (value) =>
          formatProtein(value, locale),
        )}
        share={total.proteinG / targets.proteinG}
      />
      {targets.trimmed && <p className="text-caption text-muted">{text.trimmed}</p>}
    </section>
  )
}
