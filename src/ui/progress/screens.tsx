import { useProgressDays } from '@/data/checkinHooks'
import { weekDays } from '@/domain/week'
import { strings } from '@/strings'

import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { WeekProgress } from './WeekProgress'

const Progress = ({ locale }: { locale: string }) => {
  const today = useToday()
  const week = weekDays(today)
  const days = useProgressDays(week[0] ?? today, week[6] ?? today)
  // At midnight into Monday the live query still holds last week until it reruns.
  if (!days || days[0]?.date !== week[0]) return <p className="text-muted">{strings.loading}</p>
  return (
    <div className="flex flex-col gap-8">
      <WeekProgress days={days} today={today} locale={locale} />
    </div>
  )
}

// Loaded on demand from the shell, like the other tabs.
export const ProgressScreen = ({ locale }: { locale: string }) => (
  <ScreenErrorBoundary>
    <Progress locale={locale} />
  </ScreenErrorBoundary>
)
