import { type FormEvent, useEffect, useId, useRef, useState } from 'react'

import type { SetWeighInResult } from '@/data/weights'
import { EARLIEST_DAY } from '@/domain/dates'
import { formatWeight } from '@/domain/format'
import type { WeighIn } from '@/domain/trend'
import { WEIGHT_KG_MAX, WEIGHT_KG_MIN, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { ChevronRightIcon } from '../kit/icons'
import { Sheet } from '../kit/Sheet'
import { TextField } from '../kit/TextField'
import { useToast } from '../kit/Toast'
import { formatDay } from './days'
import { parseWeighInForm, type WeighInErrors } from './parse'

type Props = {
  today: string
  unit: WeightUnit
  locale: string
  // Days that already have a weigh-in, so the form can say a save replaces it.
  savedDays: ReadonlySet<string>
  onSave: (weighIn: WeighIn) => Promise<SetWeighInResult>
  // After a save, and from Close or Escape.
  onClose: () => void
  // The button that opened the sheet, which gets focus back.
  opener: HTMLElement | null
}

export const weightRangeError = (unit: WeightUnit, locale: string): string =>
  strings.weight.errors.weight(
    formatWeight(WEIGHT_KG_MIN, unit, locale),
    formatWeight(WEIGHT_KG_MAX, unit, locale),
  )

const DAY = /^\d{4}-\d{2}-\d{2}$/

// The weigh-in as a sheet (phase 34, decision 0081): the weight, the day (today unless
// changed, its field one tap away), and Save, which closes it. Save sits right under the
// fields, not in the sheet's footer, since the iPhone's decimal keypad has no return key and
// covers the bottom of the screen.
export const WeighInForm = ({ today, unit, locale, savedDays, onSave, onClose, opener }: Props) => {
  const text = strings.weight
  const id = useId()
  const dayPanelId = `${id}-day`
  const replacesId = `${id}-replaces`
  // Null until a day is picked, so the field follows today across midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? today
  const [dayOpen, setDayOpen] = useState(false)
  const dayPanel = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const [weight, setWeight] = useState('')
  const [errors, setErrors] = useState<WeighInErrors>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const toast = useToast()
  const replaces = savedDays.has(day)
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

  // The weight field takes focus as the sheet opens. The sheet opens its dialog in its own
  // effect, which runs before this one; React's autoFocus runs earlier still, while the dialog
  // is shut, and a shut dialog's fields can't take focus.
  useEffect(() => {
    form.current?.querySelector('input')?.focus()
  }, [])

  // The keypad can cover the field as it opens; jsdom has no scrollIntoView.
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
      return
    }
    setErrors({})
    setBusy(true)
    setFailed(false)
    const ok = await onSave(parsed.weighIn)
      .then((result) => result.ok)
      .catch(() => false)
    setBusy(false)
    if (!ok) {
      setFailed(true)
      return
    }
    toast.show(text.saved)
    onClose()
  }

  return (
    <Sheet title={text.add} closeLabel={text.close} onClose={onClose} opener={opener}>
      <form
        ref={form}
        onSubmit={(event) => void submit(event)}
        noValidate
        className="flex flex-col gap-3"
      >
        <TextField
          label={text.weight(unit)}
          value={weight}
          onChange={(value) => {
            setWeight(value)
            setFailed(false)
          }}
          inputMode="decimal"
          error={errors.weight ? weightRangeError(unit, locale) : undefined}
          describedBy={replaces ? replacesId : undefined}
        />
        {/* The day as a row with its value and a chevron that turns down while its field is
            open, as the kit's disclosures do (decision 0072). Its name is its text, such as
            "Day Today"; the space keeps the two apart in it. */}
        <button
          type="button"
          aria-expanded={dayOpen}
          aria-controls={dayOpen ? dayPanelId : undefined}
          onClick={() => {
            // A closed field hides its error, which would otherwise come back on reopening.
            if (dayOpen) clearDayError()
            setDayOpen(!dayOpen)
          }}
          className="flex min-h-11 items-center gap-2 border-y border-divider py-2 text-left"
        >
          <span className="flex-1 font-medium">{text.day}</span>{' '}
          <span className="text-muted">{dayLabel}</span>
          <span className={dayOpen ? 'rotate-90 text-muted' : 'text-muted'}>
            <ChevronRightIcon />
          </span>
        </button>
        {dayOpen && (
          <div id={dayPanelId} ref={dayPanel}>
            <TextField
              label={text.day}
              type="date"
              min={EARLIEST_DAY}
              max={today}
              value={day}
              onChange={(value) => {
                setPicked(value)
                clearDayError()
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
        {failed && (
          <p role="alert" className="text-danger">
            {text.failed}
          </p>
        )}
        <Button type="submit" disabled={busy} variant="primary">
          {text.save}
        </Button>
      </form>
    </Sheet>
  )
}
