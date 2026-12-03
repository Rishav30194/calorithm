import { type FormEvent, useId, useState } from 'react'

import { EARLIEST_DAY } from '@/domain/dates'
import { strings } from '@/strings'

import { Modal } from '../Modal'

type Props = {
  from: string
  // The day shown, the latest that can be copied from.
  into: string
  onFromChange: (date: string) => void
  // How many entries the chosen day holds; undefined while it loads.
  count: number | undefined
  // Why the chosen day can't be copied from, or null when it can.
  problem: string | null
  locale: string
  // Resolves with how many entries were copied.
  onCopy: () => Promise<number>
  onClose: () => void
}

// Copies every meal of a chosen day into the same meals of the day shown (phase 17).
export const CopyDayDialog = ({
  from,
  into,
  onFromChange,
  count,
  problem,
  locale,
  onCopy,
  onClose,
}: Props) => {
  const text = strings.log
  const dateId = useId()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [emptied, setEmptied] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!count || problem) return
    setBusy(true)
    setFailed(false)
    setEmptied(false)
    try {
      // The day can empty between the preview and the copy, as a sync removes its entries.
      if ((await onCopy()) === 0) setEmptied(true)
      else onClose()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={text.copyDayTitle} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <p className="text-muted">{text.copyDayHint}</p>
        <div className="flex flex-col gap-1">
          <label htmlFor={dateId} className="font-medium">
            {text.copyDayFrom}
          </label>
          <input
            id={dateId}
            type="date"
            min={EARLIEST_DAY}
            max={into}
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            className="min-h-11 rounded-control border border-control bg-bg px-3 text-body"
          />
        </div>
        <p aria-live="polite" className="text-muted">
          {problem ??
            (count === undefined
              ? strings.loading
              : count === 0
                ? text.copyDayNone
                : text.copyDayCount(new Intl.NumberFormat(locale).format(count), count === 1))}
        </p>
        {(failed || emptied) && (
          <p role="alert" className="text-danger">
            {emptied ? text.copyDayNone : text.copy.failed}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !count || problem !== null}
            className="min-h-11 flex-1 rounded-control bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
          >
            {text.copy.copy}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-control border border-control px-4 font-medium"
          >
            {text.copy.cancel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
