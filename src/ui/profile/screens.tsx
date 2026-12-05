import { useGoalBasis, useWeekPlan } from '@/data/checkinHooks'
import { useProfileView, useSaveProfile } from '@/data/profileHooks'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { useToday } from '../useToday'
import { GoalForm } from './GoalForm'
import { HigherDaysForm } from './HigherDaysForm'
import { ProfileForm } from './ProfileForm'
import type { ProfileSection } from './parse'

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
  // The week plan sets the extra's and the floor's limits and the basis the goal preview, so
  // the forms wait for both as for the profile.
  if (plan === undefined || basis === undefined)
    return <p className="text-muted">{strings.loading}</p>
  switch (state.kind) {
    case 'loading':
      return <p className="text-muted">{strings.loading}</p>
    case 'unavailable':
      return (
        <div className="flex flex-col gap-2">
          <p role="alert">
            {state.reason === 'offline' ? strings.profile.unavailable : strings.sync.signedOut}
          </p>
          <Button onClick={state.retry} className="self-start">
            {strings.profile.retry}
          </Button>
        </div>
      )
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
      switch (section) {
        case 'profile':
          return <ProfileForm key={key} {...props} />
        case 'goal':
          return <GoalForm key={key} {...props} plan={plan} basis={basis} />
        case 'higherDays':
          return <HigherDaysForm key={key} {...props} plan={plan} />
      }
    }
  }
}
