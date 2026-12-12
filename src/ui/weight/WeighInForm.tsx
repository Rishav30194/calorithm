import { type FormEvent, useEffect, useId, useRef, useState } from 'react'

import type { SetWeighInResult } from '@/data/weights'
import { EARLIEST_DAY } from '@/domain/dates'
import { formatWeight } from '@/domain/format'
import type { WeighIn } from '@/domain/trend'
import { fromKg, WEIGHT_KG_MAX, WEIGHT_KG_MIN, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'
import { editableNumber } from '../food/forms'
import { Button } from '../kit/Button'
import { DisclosureRow } from '../kit/Disclosure'
import { Sheet } from '../kit/Sheet'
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
  // After a save, and in the sheet from Close or Escape.
  onClose: () => void
  // The button that opened the sheet, which gets focus back.
  opener: HTMLElement | null
  // In the first-run setup: the form without its sheet, whose button saves without the toast
  // and moves on. With a weigh-in saved, an empty field keeps it and moves on too.
  next?: { label: string; latest: WeighIn | null } | undefined
  // A saved weigh-in to change: its weight filled in, its day fixed, and Remove, which calls
  // onRemove and then onClose. Without it, the sheet adds a weigh-in.
  editing?: { weighIn: WeighIn; onRemove: () => Promise<void> } | undefined
}

export const weightRangeError = (unit: WeightUnit, locale: string): string =>
  strings.weight.errors.weight(
    formatWeight(WEIGHT_KG_MIN, unit, locale),
    formatWeight(WEIGHT_KG_MAX, unit, locale),
  )

const DAY = /^\d{4}-\d{2}-\d{2}$/

// Pounds are shown with one decimal, as everywhere else. That doesn't always convert back to
// the stored kilograms, so an edit saves only when the text changed.
const shown = (kg: number, unit: WeightUnit, locale: string): string =>
  editableNumber(unit === 'kg' ? kg : Math.round(fromKg(kg, unit) * 10) / 10, locale)

// The weigh-in as a sheet (phase 34, decision 0081): the weight, the day (today unless
// changed, its field one tap away), and Save, which closes it. Save sits right under the
// fields, not in the sheet's footer, since the iPhone's decimal keypad has no return key and
// covers the bottom of the screen. A listed weigh-in opens the same sheet to change or remove
// it (decision 0082).
export const WeighInForm = ({
  today,
  unit,
  locale,
  savedDays,
  onSave,
  onClose,
  opener,
  editing,
  next,
}: Props) => {
  const text = strings.weight
  const id = useId()
  const dayPanelId = `${id}-day`
  const replacesId = `${id}-replaces`
  const latestId = `${id}-latest`
  // Null until a day is picked, so the field follows today across midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const day = editing?.weighIn.date ?? picked ?? today
  const [dayOpen, setDayOpen] = useState(false)
  const dayPanel = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  // What the field starts with: the saved weight when editing, otherwise empty.
  const initial = editing ? shown(editing.weighIn.kg, unit, locale) : ''
  const [weight, setWeight] = useState(initial)
  const [errors, setErrors] = useState<WeighInErrors>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const toast = useToast()
  // The sheet covers the tab bar, but browser back can still leave the screen.
  const { guardSave } = useLeaveGuard(weight.trim() !== initial)
  // In the setup, an empty field keeps the saved weigh-in, so nothing is replaced yet.
  const replaces = !editing && savedDays.has(day) && (!next || weight.trim() !== '')
  let dayLabel: string = text.day
  if (day === today) dayLabel = text.today
  else if (DAY.test(day)) dayLabel = formatDay(day, locale)

  const clearDayError = () => setErrors(({ day: _, ...rest }) => rest)

  // Text typed in one unit means something else in another, so a unit change clears it, or
  // shows the edited weigh-in in the new unit. So does a change to that weigh-in from another
  // device.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the unit or the start changes
  useEffect(() => {
    setWeight(initial)
    setErrors({})
  }, [unit, initial])

  // The weight field takes focus as the sheet opens. The sheet opens its dialog in its own
  // effect, which runs before this one; React's autoFocus runs earlier still, while the dialog
  // is shut, and a shut dialog's fields can't take focus. In the setup, the step's heading
  // takes focus instead.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only as the sheet opens
  useEffect(() => {
    if (!next) form.current?.querySelector('input')?.focus()
  }, [])

  // The keypad can cover the field as it opens; jsdom has no scrollIntoView.
  useEffect(() => {
    if (dayOpen) dayPanel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [dayOpen])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (editing && weight.trim() === initial) {
      onClose()
      return
    }
    // A picked day with no weight is a weigh-in left unfinished, so it gets the weight's error.
    if (next?.latest && weight.trim() === '' && picked === null) {
      setErrors({})
      onClose()
      return
    }
    // An edit's day is already saved and can't be changed here, so it passes even if the
    // device's day has since moved back before it, as after a time zone change.
    const latest = editing && editing.weighIn.date > today ? editing.weighIn.date : today
    const parsed = parseWeighInForm({ day, weight }, unit, latest)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      // A day error shows in the day field, so it opens.
      if (parsed.errors.day) setDayOpen(true)
      return
    }
    setErrors({})
    setBusy(true)
    setFailed(false)
    // The setup's step stays mounted after a save, so leaving asks again about a later change.
    const ok = await guardSave(async () => (await onSave(parsed.weighIn)).ok, {
      staysShown: next !== undefined,
    }).catch(() => false)
    setBusy(false)
    if (!ok) {
      setFailed(true)
      return
    }
    if (next) {
      // Cleared, so going back shows the latest line and moving on again saves nothing.
      setWeight('')
      setPicked(null)
      setDayOpen(false)
    } else {
      toast.show(text.saved)
    }
    onClose()
  }

  const remove = async () => {
    if (!editing) return
    setBusy(true)
    setFailed(false)
    const ok = await editing
      .onRemove()
      .then(() => true)
      .catch(() => false)
    setBusy(false)
    if (ok) onClose()
    else setFailed(true)
  }

  const described =
    [next?.latest ? latestId : null, replaces ? replacesId : null].filter(Boolean).join(' ') ||
    undefined

  const body = (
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
        describedBy={described}
      />
      {next?.latest && (
        <p id={latestId} className="text-caption text-muted">
          {text.latest(
            formatWeight(next.latest.kg, unit, locale),
            next.latest.date === today ? null : formatDay(next.latest.date, locale),
          )}
        </p>
      )}
      {/* An edit's day is in the title and doesn't change. */}
      {!editing && (
        <DisclosureRow
          label={text.day}
          value={dayLabel}
          open={dayOpen}
          controls={dayPanelId}
          onToggle={() => {
            // A closed field hides its error, which would otherwise come back on reopening.
            if (dayOpen) clearDayError()
            setDayOpen(!dayOpen)
          }}
        />
      )}
      {!editing && dayOpen && (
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
        {next?.label ?? text.save}
      </Button>
      {editing && (
        <Button disabled={busy} tone="danger" onClick={() => void remove()}>
          {text.remove}
        </Button>
      )}
    </form>
  )

  if (next) return body

  return (
    // Close and Escape wait for a save to finish, so its result reaches this sheet: a late save
    // would otherwise close a sheet opened again, or fail without a word.
    <Sheet
      title={editing ? text.editTitle(formatDay(editing.weighIn.date, locale)) : text.add}
      closeLabel={text.close}
      onClose={() => {
        if (!busy) onClose()
      }}
      opener={opener}
    >
      {body}
    </Sheet>
  )
}
