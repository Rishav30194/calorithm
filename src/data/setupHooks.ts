import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'

import type { SetupStatus } from '@/domain/setup'

import { useData } from './DataProvider'
import { setupStatusOf, skipSetup } from './setup'

// Whether the first-run setup is needed (phase 37), counting only pulls from `since` on (see
// setupStatusOf); undefined while loading. The shell reads it above every screen's error
// boundary, so a failed read counts as still waiting: the setup doesn't open and Settings
// doesn't offer it.
export const useSetupStatus = (since = 0): SetupStatus | undefined => {
  const { ctx } = useData()
  return useLiveQuery(
    () => setupStatusOf(ctx.db, since).catch((): SetupStatus => ({ kind: 'waiting' })),
    [ctx.db, since],
  )
}

export const useSkipSetup = (): ((today: string) => Promise<void>) => {
  const { ctx } = useData()
  return useCallback((today) => skipSetup(ctx.db, today), [ctx])
}
