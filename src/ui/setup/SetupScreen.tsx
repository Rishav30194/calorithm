import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { useSetUnits, useUnits } from '@/data/DataProvider'
import { useProfileView, useSaveProfile } from '@/data/profileHooks'
import { useSkipSetup } from '@/data/setupHooks'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { FormActions } from '../kit/FormActions'
import { headerBar, ScreenHeader } from '../kit/ScreenHeader'
import { Skeleton } from '../kit/Skeleton'
import { StepDots } from '../kit/StepDots'
import { ProfileForm } from '../profile/ProfileForm'
import { ProfileUnavailable } from '../profile/screens'
import { routeHref } from '../routes'
import { UnitsSetting } from '../UnitsSetting'
import { useToday } from '../useToday'
import { replaceHash } from './useOpenSetup'

export type SetupStep = 'units' | 'profile'

export const setupSteps: readonly SetupStep[] = ['units', 'profile']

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

  // Until the setup ends in the first targets (phase 37, PR 3), its last step leads to Plan,
  // and stops the setup opening by itself, as Skip does.
  const finish = () => leave(routeHref({ tab: 'plan', screen: 'plan' }))
  const onSkip = () => leave(routeHref({ tab: 'log', screen: 'log', date: null }))

  const body = (step: SetupStep, at: number): ReactNode => {
    const last = at === setupSteps.length - 1
    const onNext = last ? finish : () => goTo(at + 1)
    switch (step) {
      case 'units':
        return <UnitsStep onNext={onNext} />
      case 'profile':
        return <ProfileStep label={last ? text.done : text.next} onNext={onNext} locale={locale} />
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
