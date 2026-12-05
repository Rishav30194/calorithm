import { useProgressDays, useWeekPlan } from '@/data/checkinHooks'
import { addDays } from '@/domain/dates'
import { weekDays } from '@/domain/week'
import { strings } from '@/strings'

import { Skeleton } from '../kit/Skeleton'
import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { HabitsView } from './HabitsView'
import { IntakeView } from './IntakeView'
import { WeekProgress } from './WeekProgress'

// The intake view covers the 30 days before today (decision 0037).
const INTAKE_DAYS = 30
// The habits grids cover the 30 days up to and including today.
const HABIT_DAYS = 30

const Progress = ({ locale }: { locale: string }) => {
  const today = useToday()
  const week = weekDays(today)
  const first = addDays(today, -INTAKE_DAYS)
  const days = useProgressDays(week[0] ?? today, week[6] ?? today)
  const intake = useProgressDays(first, addDays(today, -1))
  const habitsFirst = addDays(today, -(HABIT_DAYS - 1))
  const habits = useProgressDays(habitsFirst, today)
  // Null before the first check-in.
  const plan = useWeekPlan()
  // At midnight the live queries still hold the previous day's ranges until they rerun.
  if (
    !days ||
    !intake ||
    !habits ||
    plan === undefined ||
    days[0]?.date !== week[0] ||
    intake[0]?.date !== first ||
    habits[0]?.date !== habitsFirst
  ) {
    return <Skeleton layout="screen" label={strings.loading} />
  }
  return (
    <div className="flex flex-col gap-8">
      <WeekProgress days={days} today={today} locale={locale} />
      <IntakeView days={intake} today={today} locale={locale} checkedIn={plan !== null} />
      <HabitsView days={habits} today={today} locale={locale} />
    </div>
  )
}

// Loaded on demand from the shell, like the other tabs.
export const ProgressScreen = ({ locale }: { locale: string }) => (
  <ScreenErrorBoundary>
    <Progress locale={locale} />
  </ScreenErrorBoundary>
)
