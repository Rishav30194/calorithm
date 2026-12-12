import { lazy, Suspense, useEffect, useState } from 'react'

import { useCheckinDue } from '@/data/checkinHooks'
import {
  useDiscard,
  useOutbox,
  useSetUnits,
  useSignOut,
  useSyncStatus,
  useUnits,
} from '@/data/DataProvider'
import { useBackupDue } from '@/data/exportReminderHooks'
import { useLocalProfile } from '@/data/profileHooks'
import { useSetupStatus } from '@/data/setupHooks'

import { strings } from '@/strings'

import { Skeleton, type SkeletonLayout } from './kit/Skeleton'
import type { FoodRoute } from './routes'
import { ScreenErrorBoundary } from './ScreenErrorBoundary'
import { Shell } from './Shell'
import { SyncBadge } from './SyncBadge'
import { SyncPanel } from './SyncPanel'
import { SyncRow } from './SyncRow'
import type { DataSection } from './settings/SettingsList'
import { useOpenSetup } from './setup/useOpenSetup'
import { UnitsSetting } from './UnitsSetting'
import { UpdateRequired } from './UpdateRequired'
import { useToday } from './useToday'

// Food and recipe screens load on first visit, keeping them out of the first-load bundle.
// React caches a failed import, so a retry needs a new lazy component.
const loadFoodScreens = () =>
  lazy(() => import('./food/screens').then((module) => ({ default: module.FoodScreens })))
const loadLogScreen = () =>
  lazy(() => import('./log/screens').then((module) => ({ default: module.LogScreen })))
const loadWeightScreen = () =>
  lazy(() => import('./weight/screens').then((module) => ({ default: module.WeightScreen })))
const loadCheckinScreen = () =>
  lazy(() => import('./checkin/screens').then((module) => ({ default: module.CheckinScreen })))
const loadProgressScreen = () =>
  lazy(() => import('./progress/screens').then((module) => ({ default: module.ProgressScreen })))
const loadBackupScreen = () =>
  lazy(() => import('./backup/screens').then((module) => ({ default: module.BackupScreen })))
const loadProfileScreen = () =>
  lazy(() =>
    import('./profile/screens').then((module) => ({ default: module.ProfileSettingsScreen })),
  )
const loadSetupScreen = () =>
  lazy(() => import('./setup/SetupScreen').then((module) => ({ default: module.SetupScreen })))

// Re-renders every 30 seconds so "Last synced 5 minutes ago" stays current.
const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

const Badge = () => {
  const status = useSyncStatus()
  const outbox = useOutbox()
  return <SyncBadge status={status} outbox={outbox} locale={navigator.language} />
}

// Its own component, so the 30-second clock re-renders only this row.
const SettingsSyncRow = () => {
  const status = useSyncStatus()
  const outbox = useOutbox()
  const now = useNow()
  return <SyncRow status={status} outbox={outbox} now={now} locale={navigator.language} />
}

// The lists load as rows, the editors as fields.
const foodScreenLayout = (screen: FoodRoute['screen']): SkeletonLayout => {
  switch (screen) {
    case 'foods':
    case 'recipes':
      return 'list'
    case 'food':
    case 'recipe':
      return 'form'
  }
}

const FoodScreensLoading = ({ route }: { route: FoodRoute }) => (
  <Skeleton layout={foodScreenLayout(route.screen)} label={strings.loading} />
)

// One settings section; the account's is the shell's own.
const SectionScreen = ({ section }: { section: DataSection }) => {
  const status = useSyncStatus()
  const outbox = useOutbox()
  const units = useUnits()
  const setUnits = useSetUnits()
  const discard = useDiscard()
  const now = useNow()
  const [ProfileScreen, setProfileScreen] = useState(loadProfileScreen)
  const [BackupScreen, setBackupScreen] = useState(loadBackupScreen)
  switch (section) {
    case 'profile':
    case 'goal':
    case 'higherDays':
      return (
        <ScreenErrorBoundary onRetry={() => setProfileScreen(() => loadProfileScreen())}>
          <Suspense fallback={<Skeleton layout="form" label={strings.loading} />}>
            <ProfileScreen section={section} locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      )
    case 'units':
      return <UnitsSetting units={units} onChange={setUnits} />
    case 'sync':
      return (
        <SyncPanel
          status={status}
          outbox={outbox}
          now={now}
          locale={navigator.language}
          onDiscard={discard}
        />
      )
    case 'data':
      return (
        <ScreenErrorBoundary onRetry={() => setBackupScreen(() => loadBackupScreen())}>
          <Suspense fallback={<Skeleton layout="form" label={strings.loading} />}>
            <BackupScreen locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      )
  }
}

type Props = {
  email: string
  onUpdate: () => Promise<void>
}

// The app for a signed-in user, inside <DataProvider>.
export const SignedIn = ({ email, onUpdate }: Props) => {
  const status = useSyncStatus()
  const signOut = useSignOut()
  const today = useToday()
  const checkinDue = useCheckinDue(today)
  const backupDue = useBackupDue(today)
  const profile = useLocalProfile()
  const setup = useSetupStatus()
  // Opening counts only a pull from this start on (decision 0090).
  const [startedAt] = useState(() => Date.now())
  useOpenSetup(useSetupStatus(startedAt))
  const [SetupScreen, setSetupScreen] = useState(loadSetupScreen)
  const [FoodScreens, setFoodScreens] = useState(loadFoodScreens)
  const [LogScreen, setLogScreen] = useState(loadLogScreen)
  const [WeightScreen, setWeightScreen] = useState(loadWeightScreen)
  const [CheckinScreen, setCheckinScreen] = useState(loadCheckinScreen)
  const [ProgressScreen, setProgressScreen] = useState(loadProgressScreen)
  if (status.state === 'update_required') return <UpdateRequired onUpdate={onUpdate} />
  return (
    <Shell
      email={email}
      signOut={signOut}
      badge={<Badge />}
      syncRow={<SettingsSyncRow />}
      settings={(section) => <SectionScreen key={section} section={section} />}
      logScreen={(date) => (
        <ScreenErrorBoundary onRetry={() => setLogScreen(() => loadLogScreen())}>
          <Suspense fallback={<Skeleton layout="screen" label={strings.loading} />}>
            <LogScreen date={date} locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      )}
      weightScreen={
        <ScreenErrorBoundary onRetry={() => setWeightScreen(() => loadWeightScreen())}>
          <Suspense fallback={<Skeleton layout="screen" label={strings.loading} />}>
            <WeightScreen locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      }
      checkinDue={checkinDue === true}
      backupDue={backupDue}
      profile={profile}
      planScreen={
        <ScreenErrorBoundary onRetry={() => setCheckinScreen(() => loadCheckinScreen())}>
          <Suspense fallback={<Skeleton layout="screen" label={strings.loading} />}>
            <CheckinScreen locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      }
      setupNeeded={setup?.kind === 'needed'}
      setupScreen={
        <ScreenErrorBoundary onRetry={() => setSetupScreen(() => loadSetupScreen())}>
          <Suspense fallback={<Skeleton layout="form" label={strings.loading} />}>
            <SetupScreen locale={navigator.language} badge={<Badge />} />
          </Suspense>
        </ScreenErrorBoundary>
      }
      progressScreen={
        <ScreenErrorBoundary onRetry={() => setProgressScreen(() => loadProgressScreen())}>
          <Suspense fallback={<Skeleton layout="screen" label={strings.loading} />}>
            <ProgressScreen locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      }
      foodScreens={(route) => (
        // Catches a chunk that fails to load, such as offline before it was cached.
        <ScreenErrorBoundary onRetry={() => setFoodScreens(() => loadFoodScreens())}>
          <Suspense fallback={<FoodScreensLoading route={route} />}>
            <FoodScreens route={route} locale={navigator.language} />
          </Suspense>
        </ScreenErrorBoundary>
      )}
    />
  )
}
