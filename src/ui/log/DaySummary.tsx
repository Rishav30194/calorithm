import type { TargetView } from '@/data/storage'
import { formatGrams, formatKcal, formatProtein } from '@/domain/format'
import type { DailyTargets, Nutrients } from '@/domain/nutrition'
import { leftOf } from '@/domain/targets'
import { strings } from '@/strings'

import { Card } from '../kit/Card'
import { ProgressBar } from '../kit/ProgressBar'
import { SegmentedControl } from '../kit/SegmentedControl'
import { Stat } from '../kit/Stat'
import { routeHref } from '../routes'

// trimmed: the calorie floor left the higher-calorie days less than set (decision 0033).
export type ShownTargets = DailyTargets & { trimmed?: boolean }

type Props = {
  total: Nutrients
  // Today's targets; null before the first check-in, which the card points to. Left out on a
  // day that isn't measured (past days show in the week strip's rings) or while loading.
  targets?: ShownTargets | null | undefined
  // Nothing logged: carbs and fat show as 0 g rather than not set (decision 0025).
  empty?: boolean
  // Some entries have carbs or fat not set, so those totals are partial.
  partial?: boolean
  locale: string
  // Eaten or left, remembered on the device; eaten when left out.
  view?: TargetView
  onViewChange?: (view: TargetView) => void
}

const views: readonly TargetView[] = ['eaten', 'left']

// The large number: kcal eaten, or what's left of the target, or how far past it.
const kcalText = (view: TargetView, eaten: number, target: number | null, locale: string) => {
  const format = (value: number) => formatKcal(value, locale)
  if (view === 'eaten' || target === null) return format(eaten)
  const { amount, over } = leftOf(eaten, target, 0)
  return over
    ? strings.log.summary.kcalOver(format(amount))
    : strings.log.summary.kcalLeft(format(amount))
}

// Protein eaten, or what's left of the target, or how far past it.
const proteinText = (view: TargetView, eaten: number, target: number | null, locale: string) => {
  const format = (value: number) => formatProtein(value, locale)
  const text = strings.targets
  if (target === null) return format(eaten)
  if (view === 'eaten') return text.progress(format(eaten), format(target))
  const { amount, over } = leftOf(eaten, target, 1)
  return over
    ? text.overBy(format(amount), format(target))
    : text.leftOf(format(amount), format(target))
}

// The day's totals in one card: kcal large, protein second, carbs and fat quieter, and on
// today the targets with their bars.
export const DaySummary = ({
  total,
  targets,
  empty = false,
  partial = false,
  locale,
  view = 'eaten',
  onViewChange,
}: Props) => {
  const text = strings.log
  const measured = targets ?? null
  const grams = (value: number | null) =>
    value === null ? (empty ? formatGrams(0, locale) : null) : formatGrams(value, locale)
  return (
    <Card as="section" label={text.dayTotal} className="flex flex-col gap-3">
      <div
        className={`flex items-center justify-between gap-2 ${measured && onViewChange ? 'min-h-11' : ''}`}
      >
        <p className="text-caption font-medium text-muted">{text.dayTotal}</p>
        {measured && onViewChange && (
          <SegmentedControl
            legend={strings.targets.view}
            name="target-view"
            options={views.map((option) => ({ value: option, label: strings.targets[option] }))}
            value={view}
            onChange={onViewChange}
          />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Stat
          value={kcalText(view, total.kcal, measured?.kcal ?? null, locale)}
          {...(measured && {
            detail: text.summary.target(formatKcal(measured.kcal, locale)),
          })}
        />
        {measured && <ProgressBar share={total.kcal / measured.kcal} tone="kcal" />}
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">{strings.checkin.proteinTarget}</span>
          <span>{proteinText(view, total.proteinG, measured?.proteinG ?? null, locale)}</span>
        </div>
        {measured && <ProgressBar share={total.proteinG / measured.proteinG} tone="protein" />}
      </div>
      <p className="text-caption text-muted">
        {text.summary.carbsAndFat(grams(total.carbsG), grams(total.fatG))}
      </p>
      {partial && <p className="text-caption text-muted">{text.missingCarbsOrFat}</p>}
      {measured?.trimmed && <p className="text-caption text-muted">{strings.targets.trimmed}</p>}
      {targets === null && (
        <p className="text-caption text-muted">
          {strings.targets.none}{' '}
          <a
            href={routeHref({ tab: 'checkin', screen: 'checkin' })}
            className="font-medium text-text underline"
          >
            {strings.targets.goToCheckin}
          </a>
        </p>
      )}
    </Card>
  )
}
