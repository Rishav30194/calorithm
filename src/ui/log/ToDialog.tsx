import { type FormEvent, useId, useState } from 'react'

import { EARLIEST_DAY, isDay } from '@/domain/dates'
import { isMeal, type Meal, meals } from '@/domain/nutrition'
import { strings } from '@/strings'

import { Modal } from '../Modal'

type Props = {
  action: 'copy' | 'move'
  count: number
  // Where the day and meal start: the day shown and the first selected entry's meal.
  date: string
  meal: Meal
  // Where each entry is now; a move into the meal they're all in already is refused.
  from: readonly { date: string; meal: Meal }[]
  locale: string
  // False when any of the entries is gone, such as removed on another device.
  onSubmit: (to: { date: string; meal: Meal }) => Promise<boolean>
  onClose: () => void
}

// Picks the day and meal that selected entries are copied or moved to.
export const ToDialog = ({ action, count, date, meal, from, locale, onSubmit, onClose }: Props) => {
  const text = strings.log.to
  const [toDate, setToDate] = useState(date)
  const [toMeal, setToMeal] = useState<Meal>(meal)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const dateId = useId()
  const mealId = useId()
  const dateValid = isDay(toDate) && toDate >= EARLIEST_DAY
  const alreadyThere =
    action === 'move' && from.every((slot) => slot.date === toDate && slot.meal === toMeal)
  const valid = dateValid && !alreadyThere
  const shown = new Intl.NumberFormat(locale).format(count)
  const title =
    action === 'copy' ? text.copyTitle(shown, count === 1) : text.moveTitle(shown, count === 1)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    setProblem(null)
    try {
      if (await onSubmit({ date: toDate, meal: toMeal })) onClose()
      else setProblem(strings.log.selectionChanged)
    } catch {
      setProblem(strings.log.selectionFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={dateId} className="font-medium">
            {text.date}
          </label>
          <input
            id={dateId}
            type="date"
            min={EARLIEST_DAY}
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
            aria-invalid={dateValid ? undefined : true}
            className="min-h-11 rounded-control border border-control bg-bg px-3 text-body"
          />
          {!dateValid && <p className="text-caption text-danger">{text.invalidDate}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={mealId} className="font-medium">
            {text.meal}
          </label>
          <select
            id={mealId}
            value={toMeal}
            onChange={(event) => {
              if (isMeal(event.target.value)) setToMeal(event.target.value)
            }}
            className="min-h-11 rounded-control border border-control bg-bg px-3 text-body"
          >
            {meals.map((option) => (
              <option key={option} value={option}>
                {strings.log.meals[option]}
              </option>
            ))}
          </select>
        </div>
        {alreadyThere && <p className="text-muted">{text.alreadyThere}</p>}
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !valid}
            className="min-h-11 flex-1 rounded-control bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
          >
            {action === 'copy' ? text.copy : text.move}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-control border border-control px-4 font-medium"
          >
            {text.cancel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
