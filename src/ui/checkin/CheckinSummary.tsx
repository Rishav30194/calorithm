import type { CalorieDays } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal } from '@/domain/format'
import type { GoalStart } from '@/domain/goal'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { Card, CardHeader } from '../kit/Card'
import { Disclosure } from '../kit/Disclosure'
import { Stat } from '../kit/Stat'
import {
  ChangeLabel,
  count,
  GoalProgress,
  hasGoal,
  howEstimated,
  TargetNumbers,
  WeekByDay,
  weekByDay,
} from './parts'

type Props = {
  checkin: CheckinFields
  unit: WeightUnit
  locale: string
  // The profile's higher-calorie days (decision 0033); none when left out.
  calorieDays?: CalorieDays
  // Where this check-in's goal weight began (decision 0055); none without a goal weight.
  goalStart?: GoalStart | null
}

// A check-in as cards: its targets, then its estimate and how it changed, the goal, and the
// targets by day; for a skipped week, why the targets stayed the same first (decision 0055).
// Each card's title is a level-2 heading under the header's Plan (phase 35).
export const CheckinSummary = ({ checkin, unit, locale, calorieDays, goalStart = null }: Props) => {
  const text = strings.checkin
  const week = weekByDay(checkin, calorieDays)
  return (
    <div className="flex flex-col gap-4">
      {checkin.status === 'skipped' && (
        <Card as="p">{text.skipped(count(checkin.completeDaysInWeek, locale))}</Card>
      )}
      <Card as="section" label={text.targets} className="flex flex-col gap-2">
        <CardHeader title={text.targets} level={2} />
        <TargetNumbers checkin={checkin} unit={unit} locale={locale} />
      </Card>
      {checkin.status !== 'skipped' && (
        <Card as="section" label={text.estimate} className="flex flex-col gap-1">
          <CardHeader title={text.estimate} level={2} />
          <Stat value={text.perDay(formatKcal(checkin.maintenanceKcal, locale))} />
          <ChangeLabel checkin={checkin} locale={locale} />
          <Disclosure summary={text.howWorkedOut}>
            <p className="text-caption">{howEstimated(checkin, unit, locale)}</p>
          </Disclosure>
        </Card>
      )}
      {hasGoal(checkin, unit, locale) && (
        <Card as="section" label={text.goal} className="flex flex-col gap-2">
          <CardHeader title={text.goal} level={2} />
          <GoalProgress checkin={checkin} unit={unit} locale={locale} goalStart={goalStart} />
        </Card>
      )}
      {week && (
        <Card as="section" label={text.week} className="flex flex-col gap-2">
          <CardHeader title={text.week} level={2} />
          <WeekByDay week={week} locale={locale} />
        </Card>
      )}
    </div>
  )
}
