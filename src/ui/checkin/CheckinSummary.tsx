import { type CalorieDays, weekTargets } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal, formatProtein, formatWeight } from '@/domain/format'
import { effectiveRate, type GoalStart, maintenanceBand, projectedGoalDate } from '@/domain/goal'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { Card, CardHeader } from '../kit/Card'
import { Disclosure } from '../kit/Disclosure'
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from '../kit/icons'
import { Stat } from '../kit/Stat'
import { WeekTargets } from '../WeekTargets'
import { GoalLine } from './GoalLine'

type Props = {
  checkin: CheckinFields
  unit: WeightUnit
  locale: string
  // The profile's higher-calorie days (decision 0033); none when left out.
  calorieDays?: CalorieDays
  // Where this check-in's goal weight began (decision 0055); none without a goal weight.
  goalStart?: GoalStart | null
}

type Change = { direction: 'up' | 'down' | 'same' | 'first'; label: string }

const estimateChange = (checkin: CheckinFields, locale: string): Change => {
  const text = strings.checkin
  const previous = checkin.previousMaintenanceKcal
  if (previous === null) return { direction: 'first', label: text.first }
  const from = formatKcal(previous, locale)
  const change = checkin.maintenanceKcal - previous
  if (change === 0) return { direction: 'same', label: text.unchanged(from) }
  const amount = formatKcal(Math.abs(change), locale)
  return change > 0
    ? { direction: 'up', label: text.up(amount, from) }
    : { direction: 'down', label: text.down(amount, from) }
}

const changeIcon = {
  up: <ArrowUpIcon />,
  down: <ArrowDownIcon />,
  same: <MinusIcon />,
  first: null,
} as const

// The change since the last check-in as a small label. Up or down isn't good or bad here, so
// it keeps the text color.
const ChangeLabel = ({ change }: { change: Change }) => (
  <p className="inline-flex items-center gap-1 self-start rounded-full border border-divider px-2 py-0.5 text-caption [&_svg]:size-4">
    {changeIcon[change.direction]}
    {change.label}
  </p>
)

const trendChange = (kg: number, unit: WeightUnit, locale: string): string => {
  const text = strings.checkin
  const amount = formatWeight(Math.abs(kg), unit, locale)
  // Shown with one decimal, so a change that rounds to zero reads as unchanged.
  if (amount === formatWeight(0, unit, locale)) return text.trendFlat
  return kg < 0 ? text.trendDown(amount) : text.trendUp(amount)
}

const count = (value: number, locale: string): string => new Intl.NumberFormat(locale).format(value)

// The applied rate in hundredths, rounded down, so it never reads above the 1% cap.
const cappedRate = (kg: number, unit: WeightUnit, locale: string): string => {
  const value = Math.floor(fromKg(Math.abs(kg), unit) * 100 + 1e-9) / 100
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} ${unit}`
}

const howEstimated = (checkin: CheckinFields, unit: WeightUnit, locale: string): string => {
  const { completeDaysInWindow, windowDays, trendChangeKg } = checkin
  if (completeDaysInWindow === null || windowDays === null || trendChangeKg === null) {
    return strings.checkin.formula
  }
  return strings.checkin.adaptive(
    count(completeDaysInWindow, locale),
    count(windowDays, locale),
    trendChange(trendChangeKg, unit, locale),
  )
}

// What the goal mode did this week (decision 0035); none without a target weight, or for a
// skipped week, which carries last week's mode and trend unchanged.
const goalLines = (
  checkin: CheckinFields,
  start: GoalStart | null,
  unit: WeightUnit,
  locale: string,
): string[] => {
  const text = strings.checkin
  const target = checkin.targetWeightKg
  if (checkin.status === 'skipped' || checkin.goalMode === null || target === null) return []
  const weight = (kg: number) => formatWeight(kg, unit, locale)
  const { lowKg, highKg } = maintenanceBand(target)
  const trend = weight(checkin.trendWeightKg)
  // A floor that raised the target slows the week below the applied rate.
  const rateKg = checkin.floorApplied
    ? effectiveRate(checkin.kcalTarget, checkin.maintenanceKcal)
    : checkin.goalRateAppliedKgPerWeek
  const rate = cappedRate(rateKg, unit, locale)
  switch (checkin.goalMode) {
    case 'toward_goal': {
      const date = projectedGoalDate(checkin.date, checkin.trendWeightKg, target, rateKg)
      const lines = [text.towardGoal(weight(target), rate)]
      if (date !== null) lines.push(text.projected(longDate(date, locale)))
      if (start !== null) {
        lines.push(text.started(weight(start.trendWeightKg), longDate(start.date, locale)))
      }
      return lines
    }
    case 'goal_reached':
      return [text.goalReached(weight(target), weight(lowKg), weight(highKg))]
    case 'maintaining':
      return [text.maintaining(trend, weight(lowKg), weight(highKg))]
    case 'returning':
      return checkin.trendWeightKg > highKg
        ? [text.returningDown(trend, weight(highKg), rate)]
        : [text.returningUp(trend, weight(lowKg), rate)]
  }
}

// A check-in as cards: its targets, then its estimate and how it changed, the goal, and the
// targets by day; for a skipped week, why the targets stayed the same first (decision 0055).
// Each card's title is a level-2 heading under the header's Plan (phase 35).
export const CheckinSummary = ({ checkin, unit, locale, calorieDays, goalStart = null }: Props) => {
  const text = strings.checkin
  const week = calorieDays
    ? weekTargets(checkin.kcalTarget, checkin.calorieFloorKcal, calorieDays)
    : null
  const varies = week !== null && (week.extraKcal > 0 || week.trimmed)
  const goal = goalLines(checkin, goalStart, unit, locale)
  return (
    <div className="flex flex-col gap-4">
      {checkin.status === 'skipped' && (
        <Card as="p">{text.skipped(count(checkin.completeDaysInWeek, locale))}</Card>
      )}
      <Card as="section" label={text.targets} className="flex flex-col gap-2">
        <CardHeader title={text.targets} level={2} />
        {/* Two columns while both fit; one under the other at large text sizes. */}
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
          <div>
            <dt className="text-caption text-muted">{text.kcalTarget}</dt>
            <dd className="text-title font-semibold tabular-nums">
              {formatKcal(checkin.kcalTarget, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-muted">{text.proteinTarget}</dt>
            <dd className="text-title font-semibold tabular-nums">
              {formatProtein(checkin.proteinTargetG, locale)}
            </dd>
          </div>
        </dl>
        {checkin.floorApplied && (
          <p className="text-caption">
            {text.floorApplied(formatKcal(checkin.calorieFloorKcal, locale))}
          </p>
        )}
        {checkin.rateCapped && (
          <p className="text-caption">
            {text.rateCapped(cappedRate(checkin.goalRateAppliedKgPerWeek, unit, locale))}
          </p>
        )}
      </Card>
      {checkin.status !== 'skipped' && (
        <Card as="section" label={text.estimate} className="flex flex-col gap-1">
          <CardHeader title={text.estimate} level={2} />
          <Stat value={text.perDay(formatKcal(checkin.maintenanceKcal, locale))} />
          <ChangeLabel change={estimateChange(checkin, locale)} />
          <Disclosure summary={text.howWorkedOut}>
            <p className="text-caption">{howEstimated(checkin, unit, locale)}</p>
          </Disclosure>
        </Card>
      )}
      {goal.length > 0 && checkin.goalMode !== null && checkin.targetWeightKg !== null && (
        <Card as="section" label={text.goal} className="flex flex-col gap-2">
          <CardHeader title={text.goal} level={2} />
          <GoalLine
            mode={checkin.goalMode}
            startKg={goalStart?.trendWeightKg ?? null}
            targetKg={checkin.targetWeightKg}
            trendKg={checkin.trendWeightKg}
            unit={unit}
            locale={locale}
          />
          {goal.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Card>
      )}
      {varies && (
        <Card as="section" label={text.week} className="flex flex-col gap-2">
          <CardHeader title={text.week} level={2} />
          {week.extraKcal === 0 ? (
            <p>{text.weekNone}</p>
          ) : (
            <>
              <p className="text-caption text-muted">{text.weekHint}</p>
              <WeekTargets kcal={week.kcal} locale={locale} />
              {week.trimmed && <p>{text.weekTrimmed(formatKcal(week.extraKcal, locale))}</p>}
            </>
          )}
        </Card>
      )}
    </div>
  )
}
