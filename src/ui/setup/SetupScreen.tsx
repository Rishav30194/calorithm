import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'

import {
  useCalorieDays,
  useCheckinState,
  useGoalBasis,
  useSaveCheckin,
  useWeekPlan,
} from '@/data/checkinHooks'
import { useSetUnits, useUnits } from '@/data/DataProvider'
import { useProfileView, useSaveProfile } from '@/data/profileHooks'
import { useSkipSetup } from '@/data/setupHooks'
import { useWeighIns, useWeightActions, useWeightUnit } from '@/data/weightHooks'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal } from '@/domain/format'
import { strings } from '@/strings'

import {
  ChangeLabel,
  GoalProgress,
  hasGoal,
  howEstimated,
  TargetNumbers,
  WeekByDay,
  weekByDay,
} from '../checkin/parts'
import { Button } from '../kit/Button'
import { FormActions } from '../kit/FormActions'
import { headerBar, ScreenHeader } from '../kit/ScreenHeader'
import { Skeleton } from '../kit/Skeleton'
import { Stat } from '../kit/Stat'
import { StepDots } from '../kit/StepDots'
import { GoalForm } from '../profile/GoalForm'
import { ProfileForm } from '../profile/ProfileForm'
import { ProfileUnavailable } from '../profile/screens'
import { routeHref } from '../routes'
import { UnitsSetting } from '../UnitsSetting'
import { useToday } from '../useToday'
import { WeighInForm } from '../weight/WeighInForm'
import { replaceHash } from './useOpenSetup'

export type SetupStep = 'units' | 'profile' | 'weighIn' | 'goal' | 'targets'

// The weigh-in comes before the goal, whose weight is checked against today's trend and whose
// Keep starts at it (decision 0092). The first targets end it.
export const setupSteps: readonly SetupStep[] = ['units', 'profile', 'weighIn', 'goal', 'targets']

const count = (value: number, locale: string) => new Intl.NumberFormat(locale).format(value)

// Units save as they're chosen, so Next only moves on.
const UnitsStep = ({ onNext }: { onNext: () => void }) => {
  const units = useUnits()
  const setUnits = useSetUnits()
  return (
    <>
      <p className="text-muted">{strings.setup.unitsIntro}</p>
      <UnitsSetting units={units} onChange={setUnits} />
      <FormActions>
        <Button variant="primary" onClick={onNext}>
          {strings.setup.next}
        </Button>
      </FormActions>
    </>
  )
}

// The profile form as in Settings, saving with the step's button; it can't move on offline,
// since the profile saves to the server, but Skip stays.
const ProfileStep = ({
  label,
  onNext,
  locale,
}: {
  label: string
  onNext: () => void
  locale: string
}) => {
  const today = useToday()
  const state = useProfileView()
  const save = useSaveProfile()
  switch (state.kind) {
    case 'loading':
      return <Skeleton layout="form" label={strings.loading} />
    case 'unavailable':
      return <ProfileUnavailable reason={state.reason} retry={state.retry} />
    case 'ready':
      return (
        // A unit change remounts the form, so text typed in the old unit is dropped.
        <ProfileForm
          key={state.view.unit}
          settings={state.view.settings}
          unit={state.view.unit}
          today={today}
          locale={locale}
          onSave={save}
          next={{ label, onDone: onNext }}
        />
      )
  }
}

type StepProps = { label: string; onNext: () => void; locale: string }

// The weigh-in sheet's form on the page; it saves on this device, so it moves on offline too.
const WeighInStep = ({ label, onNext, locale }: StepProps) => {
  const today = useToday()
  const unit = useWeightUnit()
  const weighIns = useWeighIns()
  const { set } = useWeightActions()
  const savedDays = useMemo(() => new Set(weighIns?.map((weighIn) => weighIn.date)), [weighIns])
  if (unit === undefined || weighIns === undefined) {
    return <Skeleton layout="form" label={strings.loading} />
  }
  return (
    <>
      <p className="text-muted">{strings.setup.weighInIntro}</p>
      <WeighInForm
        today={today}
        unit={unit}
        locale={locale}
        savedDays={savedDays}
        onSave={set}
        onClose={onNext}
        opener={null}
        next={{ label, latest: weighIns.at(-1) ?? null }}
      />
    </>
  )
}

// The goal form with only the goal's fields (decision 0092); it saves to the server, so it
// can't move on offline, but Skip stays.
const GoalStep = ({ label, onNext, locale }: StepProps) => {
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
    case 'ready':
      return plan === undefined || basis === undefined ? (
        loading
      ) : (
        <>
          <p className="text-muted">{strings.setup.goalIntro}</p>
          {/* A unit change remounts the form, so text typed in the old unit is dropped; so does
              a new trend, from going back to change the weigh-in, so Keep starts at it. */}
          <GoalForm
            key={`${state.view.unit} ${basis.trendWeightKg}`}
            settings={state.view.settings}
            unit={state.view.unit}
            today={today}
            locale={locale}
            onSave={save}
            plan={plan}
            basis={basis}
            next={{ label, onDone: onNext }}
          />
        </>
      )
  }
}

// The first check-in's targets, estimate, and goal, as the guided check-in shows them, and Save
// targets, which saves it on this device (so offline too) and ends the setup: a check-in marks
// it done (decision 0091).
const TargetsStep = ({ locale, onDone }: { locale: string; onDone: () => void }) => {
  const text = strings.setup
  const checkinText = strings.checkin
  const today = useToday()
  const state = useCheckinState(today)
  const calorieDays = useCalorieDays()
  const save = useSaveCheckin()
  // The check-in being saved, or saved: shown until Log opens, since the saved row ends the
  // due state a moment before the address changes.
  const [saving, setSaving] = useState<CheckinFields | null>(null)
  // The check-in whose save failed. The alert belongs to that one, so targets worked out
  // again, after going back to change the goal, show without it.
  const [failed, setFailed] = useState<CheckinFields | null>(null)
  if (state === undefined || calorieDays === undefined) {
    return <Skeleton layout="form" label={strings.loading} />
  }
  const { latest, outcome, unit } = state

  // Saved meanwhile, as on another device: the setup is already done.
  if (saving === null && latest !== null) {
    return (
      <>
        <p>{text.targetsSet}</p>
        <FormActions>
          <Button variant="primary" onClick={onDone}>
            {text.done}
          </Button>
        </FormActions>
      </>
    )
  }
  const checkin = saving ?? (outcome?.kind === 'ready' ? outcome.checkin : null)
  // The steps before leave neither reason, but another device's change can; Back and Skip stay.
  if (checkin === null) {
    return (
      <p role="alert">
        {outcome?.kind === 'blocked' && outcome.reason === 'no_weigh_ins'
          ? checkinText.noWeighIns
          : checkinText.profileIncomplete}
      </p>
    )
  }

  const saveTargets = async () => {
    setSaving(checkin)
    setFailed(null)
    try {
      await save(checkin)
      onDone()
    } catch {
      setSaving(null)
      setFailed(checkin)
    }
  }

  // Higher-calorie days set before the setup, as from Settings after a skip, split the week.
  const week = weekByDay(checkin, calorieDays)
  return (
    <>
      <p className="text-muted">{text.targetsIntro}</p>
      <TargetNumbers checkin={checkin} unit={unit} locale={locale} />
      {week && <WeekByDay week={week} locale={locale} />}
      <section aria-label={checkinText.estimate} className="flex flex-col gap-1">
        <h3 className="font-medium">{checkinText.estimate}</h3>
        <Stat value={checkinText.perDay(formatKcal(checkin.maintenanceKcal, locale))} />
        <ChangeLabel checkin={checkin} locale={locale} />
        <p className="text-caption">{howEstimated(checkin, unit, locale)}</p>
      </section>
      {hasGoal(checkin, unit, locale) && (
        <section aria-label={checkinText.goal} className="flex flex-col gap-1">
          <h3 className="font-medium">{checkinText.goal}</h3>
          {/* The goal starts at this check-in, which isn't saved yet, so no "started from". */}
          <GoalProgress checkin={checkin} unit={unit} locale={locale} goalStart={null} />
        </section>
      )}
      <FormActions>
        <Button variant="primary" onClick={() => void saveTargets()} disabled={saving !== null}>
          {saving === null ? text.saveTargets : checkinText.saving}
        </Button>
        {failed === checkin && (
          <p role="alert" className="text-danger">
            {checkinText.failed}
          </p>
        )}
      </FormActions>
    </>
  )
}

// The first-run setup (phase 37, decision 0090): one step at a time on a full screen, Back in
// the header to the step before, Skip to leave it for the app. Each step's heading takes focus
// so a screen reader reads where it is. Steps already seen stay mounted, hidden, so going back
// keeps what was typed.
export const SetupScreen = ({
  locale,
  badge,
}: {
  locale: string
  // The sync badge, as the shell's header shows it, so a sync problem shows here too.
  badge?: ReactNode
}) => {
  const text = strings.setup
  const today = useToday()
  const skip = useSkipSetup()
  const [index, setIndex] = useState(0)
  const [reached, setReached] = useState(0)
  const headings = useRef<(HTMLHeadingElement | null)[]>([])
  const headingId = useId()

  const focused = useRef<number | null>(null)
  useEffect(() => {
    if (focused.current === index) return
    focused.current = index
    headings.current[index]?.focus()
  })

  const goTo = (next: number) => {
    setIndex(next)
    setReached((current) => Math.max(current, next))
  }

  // Where Skip or Done is going. The skip is remembered only once the setup is left for it:
  // with typed changes, the leave guard asks first, and Keep editing stays here, still wanted.
  const leavingFor = useRef<string | null>(null)
  const remember = useRef(() => skip(today))
  remember.current = () => skip(today)
  useEffect(
    () => () => {
      if (leavingFor.current === null || window.location.hash !== leavingFor.current) return
      // A failed write only means the setup opens again at the next start.
      remember.current().catch(() => {})
    },
    [],
  )

  // In place of the setup's history entry, so browser back doesn't bring it back.
  const leave = (href: string) => {
    leavingFor.current = href
    replaceHash(href)
  }

  const logHref = routeHref({ tab: 'log', screen: 'log', date: null })
  // With the first check-in saved the setup is done, so no skip is remembered.
  const finish = () => {
    // A Skip the leave guard kept here set this; finishing isn't skipping.
    leavingFor.current = null
    replaceHash(logHref)
  }
  const onSkip = () => leave(logHref)

  // Every step but the last moves on with Next; the first targets end the setup.
  const body = (step: SetupStep, at: number): ReactNode => {
    const onNext = () => goTo(at + 1)
    switch (step) {
      case 'units':
        return <UnitsStep onNext={onNext} />
      case 'profile':
        return <ProfileStep label={text.next} onNext={onNext} locale={locale} />
      case 'weighIn':
        return <WeighInStep label={text.next} onNext={onNext} locale={locale} />
      case 'goal':
        return <GoalStep label={text.next} onNext={onNext} locale={locale} />
      case 'targets':
        return <TargetsStep locale={locale} onDone={finish} />
    }
  }

  return (
    <>
      <header className={headerBar}>
        <div className="self-stretch">
          <ScreenHeader
            title={text.title}
            {...(index > 0 && { back: { onBack: () => goTo(index - 1), label: text.back } })}
            action={
              <Button variant="quiet" tone="accent" onClick={onSkip}>
                {text.skip}
              </Button>
            }
          />
        </div>
        {badge}
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <StepDots
          count={setupSteps.length}
          current={index}
          label={text.step(count(index + 1, locale), count(setupSteps.length, locale))}
        />
        {setupSteps.map(
          (step, at) =>
            at <= reached && (
              <section
                key={step}
                hidden={at !== index}
                aria-labelledby={`${headingId}-${step}`}
                className="flex flex-col gap-4"
              >
                <h2
                  ref={(element) => {
                    headings.current[at] = element
                  }}
                  id={`${headingId}-${step}`}
                  tabIndex={-1}
                  className="text-heading font-semibold"
                >
                  {text.steps[step]}
                </h2>
                {body(step, at)}
              </section>
            ),
        )}
      </main>
    </>
  )
}
