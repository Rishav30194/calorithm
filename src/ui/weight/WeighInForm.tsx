import { type FormEvent, useEffect, useId, useRef, useState } from 'react'

import type { SetWeighInResult } from '@/data/weights'
import { EARLIEST_DAY } from '@/domain/dates'
import { formatWeight } from '@/domain/format'
import type { WeighIn } from '@/domain/trend'
import { WEIGHT_KG_MAX, WEIGHT_KG_MIN, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { TextField } from '../kit/TextField'
import { useToast } from '../kit/Toast'
import { useLeaveGuard } from '../leaveGuard'
import { formatDay } from './days'
import { parseWeighInForm, type WeighInErrors } from './parse'

type Props = {
  today: string
  unit: WeightUnit
  locale: string
  // Days that already have a weigh-in, so the form can say a save replaces it.
  savedDays: ReadonlySet<string>
  onSave: (weighIn: WeighIn) => Promise<SetWeighInResult>
}

export const weightRangeError = (unit: WeightUnit, locale: string): string =>
  strings.weight.errors.weight(
    formatWeight(WEIGHT_KG_MIN, unit, locale),
    formatWeight(WEIGHT_KG_MAX, unit, locale),
  )

const DAY = /^\d{4}-\d{2}-\d{2}$/

// One row: the weight, the day (today unless changed, its field one tap away), and Save
// (phase 27, decision 0054).
export const WeighInForm = ({ today, unit, locale, savedDays, onSave }: Props) => {
  const text = strings.weight
  const id = useId()
  const dayPanelId = `${id}-day`
  const replacesId = `${id}-replaces`
  const weightErrorId = `${id}-weight-error`
  // Null until a day is picked, so the field follows today across midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? today
  const [dayOpen, setDayOpen] = useState(false)
  const dayPanel = useRef<HTMLDivElement>(null)
  const [weight, setWeight] = useState('')
  const [errors, setErrors] = useState<WeighInErrors>({})
  const [status, setStatus] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle')
  const toast = useToast()
  const { guardSave } = useLeaveGuard(weight.trim() !== '')
  // Right after a save the day is in savedDays, but the hint is about the next save.
  const replaces = savedDays.has(day) && status !== 'saved'
  let dayLabel: string = text.day
  if (day === today) dayLabel = text.today
  else if (DAY.test(day)) dayLabel = formatDay(day, locale)

  const clearDayError = () => setErrors(({ day: _, ...rest }) => rest)

  // Text typed in one unit means something else in another, so a unit change clears it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the unit changes
  useEffect(() => {
    setWeight('')
    setErrors({})
  }, [unit])

  // The field opens below the row, where the tab bar can cover it, so it scrolls into view
  // above the bar (its scroll margin). jsdom has no scrollIntoView.
  useEffect(() => {
    if (dayOpen) dayPanel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [dayOpen])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseWeighInForm({ day, weight }, unit, today)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      // A day error shows in the day field, so it opens.
      if (parsed.errors.day) setDayOpen(true)
      setStatus('idle')
      return
    }
    setErrors({})
    setStatus('busy')
    try {
      const ok = await guardSave(async () => (await onSave(parsed.weighIn)).ok, {
        staysShown: true,
      })
      setStatus(ok ? 'saved' : 'failed')
      if (ok) {
        toast.show(text.saved)
        setWeight('')
      }
    } catch {
      setStatus('failed')
    }
  }

  const weightDescribedBy = [replaces ? replacesId : null, errors.weight ? weightErrorId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-2">
      <h2 id={`${id}-title`} className="text-heading font-semibold">
        {text.add}
      </h2>
      <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-2">
        {/* The weight field's label, hint, input, and error rows, with the buttons beside its
            input. Its error shows under the whole row instead, where it has room. Below 16rem,
            at large text, the input takes the whole width and the buttons share the next row
            (decision 0062). */}
        <div className="@container">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1 @max-[16rem]:grid-cols-2 @max-[16rem]:[&>:first-child]:col-span-2">
            <TextField
              inRow
              label={text.weight(unit)}
              value={weight}
              onChange={(value) => {
                setWeight(value)
                setStatus('idle')
              }}
              inputMode="decimal"
              invalid={errors.weight === true}
              describedBy={weightDescribedBy || undefined}
            />
            <Button
              compact
              aria-label={text.dayButton(dayLabel)}
              aria-expanded={dayOpen}
              aria-controls={dayOpen ? dayPanelId : undefined}
              onClick={() => {
                // A closed field hides its error, which would otherwise come back on reopening.
                if (dayOpen) clearDayError()
                setDayOpen(!dayOpen)
              }}
              className="col-start-2 row-start-3 @max-[16rem]:col-start-1 @max-[16rem]:row-start-5"
            >
              {dayLabel}
            </Button>
            <Button
              type="submit"
              compact
              disabled={status === 'busy'}
              variant="primary"
              className="col-start-3 row-start-3 @max-[16rem]:col-start-2 @max-[16rem]:row-start-5"
            >
              {text.save}
            </Button>
          </div>
        </div>
        {dayOpen && (
          <div id={dayPanelId} ref={dayPanel} className="scroll-mb-24">
            <TextField
              label={text.day}
              type="date"
              min={EARLIEST_DAY}
              max={today}
              value={day}
              onChange={(value) => {
                setPicked(value)
                clearDayError()
                setStatus('idle')
              }}
              error={errors.day ? text.errors.day : undefined}
              describedBy={replaces ? replacesId : undefined}
            />
          </div>
        )}
        {replaces && (
          <p id={replacesId} className="text-caption text-muted">
            {text.replaces}
          </p>
        )}
        {errors.weight && (
          <p id={weightErrorId} className="text-caption text-danger">
            {weightRangeError(unit, locale)}
          </p>
        )}
        {status === 'failed' && (
          <p role="alert" className="text-danger">
            {text.failed}
          </p>
        )}
      </form>
    </section>
  )
}
