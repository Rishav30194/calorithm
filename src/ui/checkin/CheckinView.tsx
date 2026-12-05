import { useEffect, useState } from 'react'

import type { CheckinState } from '@/data/checkins'
import type { CalorieDays } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { addDays } from '@/domain/dates'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { Button, ButtonLink } from '../kit/Button'
import { useToast } from '../kit/Toast'
import { routeHref } from '../routes'
import { CheckinSummary } from './CheckinSummary'

type Props = {
  state: CheckinState
  locale: string
  onSave: (checkin: CheckinFields) => Promise<void>
  calorieDays?: CalorieDays
}

export const CheckinView = ({ state, locale, onSave, calorieDays }: Props) => {
  const text = strings.checkin
  const [status, setStatus] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle')
  const toast = useToast()
  const { latest, outcome, unit, goalStart } = state
  // A new check-in becoming due, such as on the next day, clears the last save's message.
  const dueDate = outcome?.kind === 'ready' ? outcome.checkin.date : null
  useEffect(() => {
    if (dueDate !== null) setStatus('idle')
  }, [dueDate])

  const save = async (checkin: CheckinFields) => {
    setStatus('busy')
    try {
      await onSave(checkin)
      setStatus('saved')
      toast.show(text.saved)
    } catch {
      setStatus('failed')
    }
  }

  const body = () => {
    if (outcome?.kind === 'blocked') {
      const noWeighIns = outcome.reason === 'no_weigh_ins'
      return (
        <>
          <p>{noWeighIns ? text.noWeighIns : text.profileIncomplete}</p>
          <ButtonLink
            href={routeHref(
              noWeighIns
                ? { tab: 'weight', screen: 'weight' }
                : { tab: 'settings', screen: 'setting', section: 'profile' },
            )}
            className="self-start"
          >
            {noWeighIns ? text.goToWeight : text.goToProfile}
          </ButtonLink>
        </>
      )
    }
    if (outcome?.kind === 'ready') {
      return (
        <>
          <p>{text.due}</p>
          <CheckinSummary
            checkin={outcome.checkin}
            unit={unit}
            locale={locale}
            goalStart={goalStart}
            {...(calorieDays && { calorieDays })}
          />
          <Button
            onClick={() => void save(outcome.checkin)}
            disabled={status === 'busy'}
            variant="primary"
          >
            {status === 'busy' ? text.saving : text.save}
          </Button>
        </>
      )
    }
    // Not due, so there's a check-in in the last 7 days.
    if (latest === null) return null
    return (
      <>
        <div className="text-muted">
          <p>{text.last(longDate(latest.date, locale))}</p>
          <p>{text.next(longDate(addDays(latest.date, 7), locale))}</p>
        </div>
        <CheckinSummary
          checkin={latest}
          unit={unit}
          locale={locale}
          goalStart={goalStart}
          {...(calorieDays && { calorieDays })}
        />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-heading font-semibold">{text.title}</h2>
      {body()}
      {status === 'failed' && (
        <p role="alert" className="text-danger">
          {text.failed}
        </p>
      )}
    </div>
  )
}
