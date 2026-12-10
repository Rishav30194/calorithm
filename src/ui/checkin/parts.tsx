import { type CalorieDays, weekTargets } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal, formatProtein, formatWeight } from '@/domain/format'
import { effectiveRate, type GoalStart, maintenanceBand, projectedGoalDate } from '@/domain/goal'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from '../kit/icons'
import { WeekTargets } from '../WeekTargets'
import { GoalLine } from './GoalLine'

// What Plan's cards and the guided check-in's steps both show of a check-in, so the two read
// the same (phase 35).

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
export const ChangeLabel = ({ checkin, locale }: { checkin: CheckinFields; locale: string }) => {
  const change = estimateChange(checkin, locale)
  return (
    <p className="inline-flex items-center gap-1 self-start rounded-full border border-divider px-2 py-0.5 text-caption [&_svg]:size-4">
      {changeIcon[change.direction]}
      {change.label}
    </p>
  )
}

type ChangeWords = {
  down: (amount: string) => string
  up: (amount: string) => string
  flat: string
}

// A weight change in the given words. Shown with one decimal, so a change that rounds to zero
// reads as unchanged.
export const weightChange = (
  kg: number,
  unit: WeightUnit,
  locale: string,
  words: ChangeWords,
): string => {
  const amount = formatWeight(Math.abs(kg), unit, locale)
  if (amount === formatWeight(0, unit, locale)) return words.flat
  return kg < 0 ? words.down(amount) : words.up(amount)
}

const trendChange = (kg: number, unit: WeightUnit, locale: string): string => {
  const text = strings.checkin
  return weightChange(kg, unit, locale, {
    down: text.trendDown,
    up: text.trendUp,
    flat: text.trendFlat,
  })
}

export const count = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale).format(value)

// The applied rate in hundredths, rounded down, so it never reads above the 1% cap.
const cappedRate = (kg: number, unit: WeightUnit, locale: string): string => {
  const value = Math.floor(fromKg(Math.abs(kg), unit) * 100 + 1e-9) / 100
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} ${unit}`
}

export const howEstimated = (checkin: CheckinFields, unit: WeightUnit, locale: string): string => {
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

type Shown = { checkin: CheckinFields; unit: WeightUnit; locale: string }

// The kcal and protein targets, two columns while both fit and one under the other at large
// text, with any safety limit applied.
export const TargetNumbers = ({ checkin, unit, locale }: Shown) => {
  const text = strings.checkin
  return (
    <>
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
    </>
  )
}

// The targets by day (decision 0033), or null when every day gets the same and none were set.
export const weekByDay = (checkin: CheckinFields, calorieDays: CalorieDays | undefined) => {
  if (!calorieDays) return null
  const week = weekTargets(checkin.kcalTarget, checkin.calorieFloorKcal, calorieDays)
  return week.extraKcal > 0 || week.trimmed ? week : null
}

export const WeekByDay = ({
  week,
  locale,
}: {
  week: NonNullable<ReturnType<typeof weekByDay>>
  locale: string
}) => {
  const text = strings.checkin
  if (week.extraKcal === 0) return <p>{text.weekNone}</p>
  return (
    <>
      <p className="text-caption text-muted">{text.weekHint}</p>
      <WeekTargets kcal={week.kcal} locale={locale} />
      {week.trimmed && <p>{text.weekTrimmed(formatKcal(week.extraKcal, locale))}</p>}
    </>
  )
}

// The goal as a line and what it means this week (decision 0055); null when there's none.
export const GoalProgress = ({
  checkin,
  unit,
  locale,
  goalStart,
}: Shown & { goalStart: GoalStart | null }) => {
  const lines = goalLines(checkin, goalStart, unit, locale)
  if (lines.length === 0 || checkin.goalMode === null || checkin.targetWeightKg === null) {
    return null
  }
  return (
    <>
      <GoalLine
        mode={checkin.goalMode}
        startKg={goalStart?.trendWeightKg ?? null}
        targetKg={checkin.targetWeightKg}
        trendKg={checkin.trendWeightKg}
        unit={unit}
        locale={locale}
      />
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </>
  )
}

// Whether a check-in has a goal to show, so a card or step isn't left empty.
export const hasGoal = (checkin: CheckinFields, unit: WeightUnit, locale: string): boolean =>
  goalLines(checkin, null, unit, locale).length > 0
