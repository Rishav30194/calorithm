import { type CalorieDays, weekTargets } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal, formatProtein, formatWeight } from '@/domain/format'
import { effectiveRate, maintenanceBand, projectedGoalDate } from '@/domain/goal'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { WeekTargets } from '../WeekTargets'

type Props = {
  checkin: CheckinFields
  unit: WeightUnit
  locale: string
  // The profile's higher-calorie days (decision 0033); none when left out.
  calorieDays?: CalorieDays
}

const estimateChange = (checkin: CheckinFields, locale: string): string => {
  const text = strings.checkin
  const previous = checkin.previousMaintenanceKcal
  if (previous === null) return text.first
  const from = formatKcal(previous, locale)
  const change = checkin.maintenanceKcal - previous
  if (change === 0) return text.unchanged(from)
  const amount = formatKcal(Math.abs(change), locale)
  return change > 0 ? text.up(amount, from) : text.down(amount, from)
}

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
const goalLines = (checkin: CheckinFields, unit: WeightUnit, locale: string): string[] => {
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
      return date === null ? lines : [...lines, text.projected(longDate(date, locale))]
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

// A check-in's estimate, how it changed and was made, its targets, and any limit applied; or,
// for a skipped week, why the targets stayed the same.
export const CheckinSummary = ({ checkin, unit, locale, calorieDays }: Props) => {
  const text = strings.checkin
  const week = calorieDays
    ? weekTargets(checkin.kcalTarget, checkin.calorieFloorKcal, calorieDays)
    : null
  const varies = week !== null && (week.extraKcal > 0 || week.trimmed)
  const goal = goalLines(checkin, unit, locale)
  return (
    <div className="flex flex-col gap-4">
      {checkin.status === 'skipped' ? (
        <p className="rounded-card bg-surface p-3">
          {text.skipped(count(checkin.completeDaysInWeek, locale))}
        </p>
      ) : (
        <section aria-label={text.estimate} className="flex flex-col gap-1">
          <h3 className="font-semibold">{text.estimate}</h3>
          <p className="text-display font-semibold">
            {text.perDay(formatKcal(checkin.maintenanceKcal, locale))}
          </p>
          <p>{estimateChange(checkin, locale)}</p>
          <p className="text-caption text-muted">{howEstimated(checkin, unit, locale)}</p>
        </section>
      )}
      {goal.length > 0 && (
        <section aria-label={text.goal} className="flex flex-col gap-1">
          <h3 className="font-semibold">{text.goal}</h3>
          {goal.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}
      <section aria-label={text.targets} className="flex flex-col gap-2">
        <h3 className="font-semibold">{text.targets}</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted">{text.kcalTarget}</dt>
          <dd className="font-semibold">{formatKcal(checkin.kcalTarget, locale)}</dd>
          <dt className="text-muted">{text.proteinTarget}</dt>
          <dd className="font-semibold">{formatProtein(checkin.proteinTargetG, locale)}</dd>
        </dl>
        {checkin.floorApplied && (
          <p>{text.floorApplied(formatKcal(checkin.calorieFloorKcal, locale))}</p>
        )}
        {checkin.rateCapped && (
          <p>{text.rateCapped(cappedRate(checkin.goalRateAppliedKgPerWeek, unit, locale))}</p>
        )}
      </section>
      {varies && (
        <section aria-label={text.week} className="flex flex-col gap-2">
          <h3 className="font-semibold">{text.week}</h3>
          {week.extraKcal === 0 ? (
            <p>{text.weekNone}</p>
          ) : (
            <>
              <p className="text-caption text-muted">{text.weekHint}</p>
              <WeekTargets kcal={week.kcal} locale={locale} />
              {week.trimmed && <p>{text.weekTrimmed(formatKcal(week.extraKcal, locale))}</p>}
            </>
          )}
        </section>
      )}
    </div>
  )
}
