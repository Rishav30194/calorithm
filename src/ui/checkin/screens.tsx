import { useCalorieDays, useCheckinState, useSaveCheckin } from '@/data/checkinHooks'
import { useExportReminder } from '@/data/exportReminderHooks'
import { strings } from '@/strings'

import { Skeleton } from '../kit/Skeleton'
import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { CheckinView } from './CheckinView'
import { ExportReminder } from './ExportReminder'

const Checkin = ({ locale }: { locale: string }) => {
  const today = useToday()
  const state = useCheckinState(today)
  const save = useSaveCheckin()
  const reminder = useExportReminder(today)
  const calorieDays = useCalorieDays()
  // The week list needs the setting, so the summary waits for it rather than shift later.
  if (!state || calorieDays === undefined)
    return <Skeleton layout="screen" label={strings.loading} />
  return (
    <div className="flex flex-col gap-6">
      <CheckinView
        state={state}
        locale={locale}
        onSave={save}
        {...(calorieDays && { calorieDays })}
      />
      {reminder && <ExportReminder reminder={reminder} locale={locale} />}
    </div>
  )
}

// Loaded on demand from the shell, like the weight screen.
export const CheckinScreen = ({ locale }: { locale: string }) => (
  <ScreenErrorBoundary>
    <Checkin locale={locale} />
  </ScreenErrorBoundary>
)
