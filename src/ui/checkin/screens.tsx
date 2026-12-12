import { useCalorieDays, useCheckinState, useSaveCheckin } from '@/data/checkinHooks'
import { useSetupStatus } from '@/data/setupHooks'
import { strings } from '@/strings'

import { Skeleton } from '../kit/Skeleton'
import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { CheckinView } from './CheckinView'

const Checkin = ({ locale }: { locale: string }) => {
  const today = useToday()
  const state = useCheckinState(today)
  const save = useSaveCheckin()
  const calorieDays = useCalorieDays()
  const setup = useSetupStatus()
  // The week list needs the setting, so the summary waits for it rather than shift later.
  if (!state || calorieDays === undefined)
    return <Skeleton layout="screen" label={strings.loading} />
  return (
    <CheckinView
      state={state}
      locale={locale}
      onSave={save}
      setupNeeded={setup?.kind === 'needed'}
      {...(calorieDays && { calorieDays })}
    />
  )
}

// Loaded on demand from the shell, like the weight screen.
export const CheckinScreen = ({ locale }: { locale: string }) => (
  <ScreenErrorBoundary>
    <Checkin locale={locale} />
  </ScreenErrorBoundary>
)
