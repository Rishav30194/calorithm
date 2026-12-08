import type { TargetView } from '@/data/storage'
import { formatKcal, formatPercent, formatProtein } from '@/domain/format'
import { type DailyTargets, energySplit, macros, type Nutrients } from '@/domain/nutrition'
import { kcalBand, proteinGoal } from '@/domain/targets'
import { meter } from '@/domain/week'
import { strings } from '@/strings'

import { Card } from '../kit/Card'
import { CheckIcon } from '../kit/icons'
import { meterBar, ProgressBar } from '../kit/ProgressBar'
import { SegmentedControl } from '../kit/SegmentedControl'
import { MacroSwatch, SplitBar } from '../kit/SplitBar'
import { Stat } from '../kit/Stat'
import { carbsAndFatText, kcalBandText } from '../macros'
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

// The large number: kcal eaten, or where it sits against the target.
const kcalText = (view: TargetView, eaten: number, target: number | null, locale: string) =>
  view === 'eaten' || target === null
    ? formatKcal(eaten, locale)
    : kcalBandText(kcalBand(eaten, target), locale)

// Protein eaten, or what's left of the target, or met at or past it with a check (decision
// 0067). The check repeats the words, so the icon is hidden from screen readers.
const proteinText = (view: TargetView, eaten: number, target: number | null, locale: string) => {
  const format = (value: number) => formatProtein(value, locale)
  const text = strings.targets
  if (target === null) return format(eaten)
  if (view === 'eaten') return text.progress(format(eaten), format(target))
  const goal = proteinGoal(eaten, target)
  if (!goal.met) return text.leftOf(format(goal.left), format(target))
  return (
    // Centred on its own, so the row's baseline comes from the words and lines up with the
    // Protein label.
    <span className="inline-flex items-baseline gap-1">
      <span className="self-center">
        <CheckIcon />
      </span>
      {text.met}
    </span>
  )
}

// The day's totals in one card: kcal large, protein second, carbs and fat quieter with each
// macro's share of energy, and on today the targets with their bars.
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
  // Each macro's share of energy, hidden while carbs or fat are partial (decision 0068).
  const split = empty || partial ? null : energySplit(total)
  return (
    <Card as="section" label={text.dayTotal} className="flex flex-col gap-3">
      <div
        className={`flex items-center justify-between gap-2 ${measured && onViewChange ? 'min-h-11' : ''}`}
      >
        {/* The region already carries this name; hidden so it isn't read twice. */}
        <p aria-hidden="true" className="text-caption font-medium text-muted">
          {text.dayTotal}
        </p>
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
        {measured && <ProgressBar tone="kcal" {...meterBar(meter(total.kcal, measured.kcal))} />}
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">{strings.checkin.proteinTarget}</span>
          <span>{proteinText(view, total.proteinG, measured?.proteinG ?? null, locale)}</span>
        </div>
        {measured && <ProgressBar share={total.proteinG / measured.proteinG} tone="protein" />}
      </div>
      <p className="text-caption text-muted">{carbsAndFatText(total, locale, empty)}</p>
      {split && (
        <div className="flex flex-col gap-1.5">
          <SplitBar percents={split.percents} />
          <ul
            // biome-ignore lint/a11y/noRedundantRoles: Safari drops a list's meaning, and so its name, under list-style: none, which Tailwind sets; the role puts it back (decision 0068)
            role="list"
            aria-label={text.summary.energySplit}
            className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted"
          >
            {macros.map((macro) => (
              <li key={macro} className="inline-flex items-center gap-1.5">
                <MacroSwatch macro={macro} />
                {text.summary.share(
                  text.summary.macros[macro],
                  formatPercent(split.percents[macro], locale),
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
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
