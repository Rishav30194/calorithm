import { useEffect, useRef, useState } from 'react'

import type { CheckinState } from '@/data/checkins'
import type { CalorieDays } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { addDays } from '@/domain/dates'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { Button, ButtonLink } from '../kit/Button'
import { Card, CardHeader } from '../kit/Card'
import { useToast } from '../kit/Toast'
import { routeHref } from '../routes'
import { CheckinSummary } from './CheckinSummary'
import { GuidedCheckin } from './GuidedCheckin'

type Props = {
  state: CheckinState
  locale: string
  onSave: (checkin: CheckinFields) => Promise<void>
  calorieDays?: CalorieDays
  // Before the first check-in, while the first-run setup is needed: the blocked card points to
  // it rather than to Weight or Profile (phase 37).
  setupNeeded?: boolean
}

// The check-in the sheet shows, kept as it was when it opened, and the button that opened it.
type Guided = { checkin: CheckinFields; goalStart: CheckinState['goalStart']; opener: HTMLElement }

export const CheckinView = ({ state, locale, onSave, calorieDays, setupNeeded = false }: Props) => {
  const text = strings.checkin
  const toast = useToast()
  const { latest, outcome, unit, latestGoalStart } = state
  const [guided, setGuided] = useState<Guided | null>(null)
  // The sheet keeps the check-in it opened with, but closes once that check-in isn't the one
  // due, as when another device saved it, so a save never writes over a newer one.
  const dueDate = outcome?.kind === 'ready' ? outcome.checkin.date : null
  if (guided !== null && guided.checkin.date !== dueDate) setGuided(null)
  // After a save the Start button goes, so focus moves to the new last check-in's date once the
  // sheet is shut and the screen shows it.
  const dates = useRef<HTMLDivElement>(null)
  // State, not a ref: the saved row can end the due state before the save resolves, and the
  // flag's own render then still runs the effect.
  const [focusDates, setFocusDates] = useState(false)
  useEffect(() => {
    if (!focusDates || guided !== null || state.due) return
    setFocusDates(false)
    dates.current?.focus()
  })

  const ready = () => {
    if (outcome?.kind === 'blocked') {
      const noWeighIns = outcome.reason === 'no_weigh_ins'
      return (
        <Card as="section" label={text.blockedTitle} className="flex flex-col gap-3">
          <CardHeader title={text.blockedTitle} level={2} />
          <p>{noWeighIns ? text.noWeighIns : text.profileIncomplete}</p>
          <ButtonLink
            href={routeHref(
              setupNeeded
                ? { tab: 'settings', screen: 'setup' }
                : noWeighIns
                  ? { tab: 'weight', screen: 'weight' }
                  : { tab: 'settings', screen: 'setting', section: 'profile' },
            )}
            className="self-start"
          >
            {setupNeeded ? strings.setup.continue : noWeighIns ? text.goToWeight : text.goToProfile}
          </ButtonLink>
        </Card>
      )
    }
    if (outcome?.kind === 'ready') {
      const { checkin } = outcome
      return (
        <Card as="section" label={text.readyTitle} className="flex flex-col gap-3">
          <CardHeader title={text.readyTitle} level={2} />
          <p>{text.readyBody}</p>
          <Button
            variant="primary"
            className="self-start"
            onClick={(event) =>
              setGuided({ checkin, goalStart: state.goalStart, opener: event.currentTarget })
            }
          >
            {text.guided.start}
          </Button>
        </Card>
      )
    }
    return null
  }

  // The header's Plan is the screen's one title (phase 35); a due check-in's card comes first,
  // then the latest check-in's dates and cards, which hold until the new one is saved.
  return (
    <div className="flex flex-col gap-4">
      {ready()}
      {latest !== null && (
        <>
          <div ref={dates} tabIndex={-1} className="text-muted">
            <p>{text.last(longDate(latest.date, locale))}</p>
            {!state.due && <p>{text.next(longDate(addDays(latest.date, 7), locale))}</p>}
          </div>
          <CheckinSummary
            checkin={latest}
            unit={unit}
            locale={locale}
            goalStart={latestGoalStart}
            {...(calorieDays && { calorieDays })}
          />
        </>
      )}
      {guided && (
        <GuidedCheckin
          checkin={guided.checkin}
          unit={unit}
          locale={locale}
          goalStart={guided.goalStart}
          calorieDays={calorieDays}
          opener={guided.opener}
          onSave={onSave}
          onClose={() => setGuided(null)}
          onSaved={() => {
            setFocusDates(true)
            setGuided(null)
            toast.show(text.saved)
          }}
        />
      )}
    </div>
  )
}
