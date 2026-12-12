import { useGoalBasis, useWeekPlan } from '@/data/checkinHooks'
import { useProfileView, useSaveProfile } from '@/data/profileHooks'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { Skeleton } from '../kit/Skeleton'
import { useToday } from '../useToday'
import { GoalForm } from './GoalForm'
import { HigherDaysForm } from './HigherDaysForm'
import { ProfileForm } from './ProfileForm'
import type { ProfileSection } from './parse'

// Why the profile can't be shown, with a retry; the setup's profile step shows it too.
export const ProfileUnavailable = ({
  reason,
  retry,
}: {
  reason: 'offline' | 'signed_out'
  retry: () => void
}) => (
  <div className="flex flex-col gap-2">
    <p role="alert">
      {reason === 'offline' ? strings.profile.unavailable : strings.sync.signedOut}
    </p>
    <Button onClick={retry} className="self-start">
      {strings.profile.retry}
    </Button>
  </div>
)

// Loaded on demand from a settings section, keeping the forms out of the first-load bundle.
export const ProfileSettingsScreen = ({
  section,
  locale,
}: {
  section: ProfileSection
  locale: string
}) => {
  const today = useToday()
  const state = useProfileView()
  const save = useSaveProfile()
  const plan = useWeekPlan()
  const basis = useGoalBasis(today)
  const loading = <Skeleton layout="form" label={strings.loading} />
  switch (state.kind) {
    case 'loading':
      return loading
    case 'unavailable':
      return <ProfileUnavailable reason={state.reason} retry={state.retry} />
    case 'ready': {
      // A unit change remounts the form, so text typed in the old unit is dropped.
      const key = state.view.unit
      const props = {
        settings: state.view.settings,
        unit: state.view.unit,
        today,
        locale,
        onSave: save,
      }
      // The week plan sets the extra's and the floor's limits and the basis the goal preview,
      // so those two forms wait for both as for the profile.
      switch (section) {
        case 'profile':
          return <ProfileForm key={key} {...props} />
        case 'goal':
          return plan === undefined || basis === undefined ? (
            loading
          ) : (
            <GoalForm key={key} {...props} plan={plan} basis={basis} />
          )
        case 'higherDays':
          return plan === undefined ? loading : <HigherDaysForm key={key} {...props} plan={plan} />
      }
    }
  }
}
