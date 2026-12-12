import { type FormEvent, useEffect, useState } from 'react'

import type { SaveProfileResult } from '@/data/profile'
import type { ProfileSettings } from '@/domain/profile'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { FormActions } from '../kit/FormActions'
import { useToast } from '../kit/Toast'
import { useLeaveGuard } from '../leaveGuard'
import {
  type ProfileFormErrors,
  type ProfileFormValues,
  type ProfileSection,
  parseProfileForm,
  profileFormValues,
  sectionChanged,
  sectionValues,
} from './parse'

// What each profile section's form is given.
export type SectionProps = {
  settings: ProfileSettings
  unit: WeightUnit
  today: string
  locale: string
  onSave: (changes: Partial<ProfileSettings>, today: string) => Promise<SaveProfileResult>
}

type Status = 'idle' | 'busy' | 'saved' | 'failed' | 'offline' | 'signed_out'

type Options = SectionProps & {
  section: ProfileSection
  // Today's trend weight, which a goal weight must lie ahead of (decision 0035).
  trendWeightKg?: number | null
  // The values the form opens with, when they differ from the saved ones.
  opening?: (shown: ProfileFormValues) => ProfileFormValues
  // In the first-run setup: called once saved, in place of the toast. With nothing changed
  // there's nothing to send, so it's called without a save.
  next?: (() => void) | undefined
}

type Submit = {
  // A check that needs another section's saved value; returns the errors that stop the save.
  check?: (changes: Partial<ProfileSettings>) => ProfileFormErrors | null
  prepare?: (changes: Partial<ProfileSettings>) => Partial<ProfileSettings>
}

// One profile section's form state. Only the section's own fields are parsed, so its save
// leaves every other section's values as stored.
export const useSectionForm = ({
  section,
  settings,
  unit,
  today,
  locale,
  onSave,
  trendWeightKg = null,
  opening,
  next,
}: Options) => {
  // What the form showed when opened or last saved; only fields that differ from it are saved.
  const [shown, setShown] = useState<ProfileFormValues>(() =>
    profileFormValues(settings, unit, locale),
  )
  // What leaving compares with: a value the form filled in by itself isn't the user's change.
  const [start, setStart] = useState<ProfileFormValues>(() => opening?.(shown) ?? shown)
  const [values, setValues] = useState<ProfileFormValues>(start)
  const [errors, setErrors] = useState<ProfileFormErrors>({})
  const [status, setStatus] = useState<Status>('idle')
  const toast = useToast()
  const { guardSave } = useLeaveGuard(sectionChanged(values, start, section))
  // Set by a save in the setup: moving on waits for the save's values to be applied, so the
  // leave guard no longer counts them as changes.
  const [advancing, setAdvancing] = useState(false)
  useEffect(() => {
    if (!advancing) return
    setAdvancing(false)
    next?.()
  }, [advancing, next])

  // An edit clears the last save's outcome, but Save stays off while a save runs: the fields
  // stay open, since the section stays shown.
  const edited = () => setStatus((current) => (current === 'busy' ? current : 'idle'))

  const set = <K extends keyof ProfileFormValues>(field: K, value: ProfileFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    edited()
  }

  const submit = async (event: FormEvent, { check, prepare }: Submit = {}) => {
    event.preventDefault()
    if (status === 'busy') return
    const parsed = parseProfileForm(
      sectionValues(values, shown, section),
      shown,
      unit,
      today,
      trendWeightKg,
    )
    const refused = parsed.ok ? (check?.(parsed.changes) ?? null) : parsed.errors
    if (!parsed.ok || refused !== null) {
      setErrors(refused ?? {})
      setStatus('idle')
      return
    }
    setErrors({})
    const changes = prepare?.(parsed.changes) ?? parsed.changes
    if (next && Object.keys(changes).length === 0) {
      setStatus('idle')
      next()
      return
    }
    setStatus('busy')
    const saved = values
    try {
      const done = await guardSave(
        async () => {
          const result = await onSave(changes, today)
          if (!result.ok)
            setStatus(
              result.reason === 'offline' || result.reason === 'signed_out'
                ? result.reason
                : 'failed',
            )
          return result.ok
        },
        // Anything typed while the save ran differs from what it saved, so leaving asks.
        { staysShown: true },
      )
      if (!done) return
      setShown(saved)
      setStart(saved)
      setStatus('saved')
      if (next) setAdvancing(true)
      else toast.show(strings.profile.saved)
    } catch {
      setStatus('failed')
    }
  }

  return { values, setValues, set, edited, shown, errors, status, submit }
}

// The save button, kept in view above the tab bar, and why a save didn't happen. In the setup,
// which has no tab bar, it's the step's Next (or Done) at the form's end.
export const SectionActions = ({
  status,
  nextLabel,
}: {
  status: Status
  nextLabel?: string | undefined
}) => {
  const text = strings.profile
  return (
    <FormActions sticky={nextLabel === undefined}>
      <Button type="submit" disabled={status === 'busy'} variant="primary">
        {nextLabel ?? text.save}
      </Button>
      {(status === 'failed' || status === 'offline' || status === 'signed_out') && (
        <p role="alert" className="text-danger">
          {status === 'offline'
            ? text.offline
            : status === 'signed_out'
              ? strings.sync.signedOut
              : text.failed}
        </p>
      )}
    </FormActions>
  )
}
