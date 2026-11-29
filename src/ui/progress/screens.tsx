import { useProgressDays, useWeekPlan } from '@/data/checkinHooks'
import { addDays } from '@/domain/dates'
import { weekDays } from '@/domain/week'
import { strings } from '@/strings'

import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { IntakeView } from './IntakeView'
import { WeekProgress } from './WeekProgress'

// The intake view covers the 30 days before today (decision 0037).
const INTAKE_DAYS = 30

const Progress = ({ locale }: { locale: string }) => {
  const today = useToday()
  const week = weekDays(today)
  const first = addDays(today, -INTAKE_DAYS)
  const days = useProgressDays(week[0] ?? today, week[6] ?? today)
  const intake = useProgressDays(first, addDays(today, -1))
  // Null before the first check-in.
  const plan = useWeekPlan()
  // At midnight the live queries still hold the previous day's ranges until they rerun.
  if (
    !days ||
    !intake ||
    plan === undefined ||
    days[0]?.date !== week[0] ||
    intake[0]?.date !== first
  ) {
    return <p className="text-muted">{strings.loading}</p>
  }
  return (
    <div className="flex flex-col gap-8">
      <WeekProgress days={days} today={today} locale={locale} />
      <IntakeView days={intake} today={today} locale={locale} checkedIn={plan !== null} />
    </div>
  )
}

// Loaded on demand from the shell, like the other tabs.
export const ProgressScreen = ({ locale }: { locale: string }) => (
  <ScreenErrorBoundary>
    <Progress locale={locale} />
  </ScreenErrorBoundary>
)
