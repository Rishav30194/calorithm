import { type FormEvent, useState } from 'react'
import type { LoggedEntry } from '@/data/log'
import type { Units } from '@/data/profile'
import { entryFits, servingFits } from '@/domain/limits'
import { strings } from '@/strings'
import { Modal } from '../Modal'
import { AmountFields } from './AmountFields'

type Props = {
  entry: LoggedEntry
  locale: string
  units: Units
  // False when the entry is no longer stored, for example removed on another device.
  onSave: (servings: number) => Promise<boolean>
  onRemove: () => Promise<void>
  onClose: () => void
}

export const EntryDialog = ({ entry, locale, units, onSave, onRemove, onClose }: Props) => {
  const text = strings.log.entry
  const [servings, setServings] = useState<number | null>(entry.servings)
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const run = async (write: () => Promise<boolean>) => {
    setBusy(true)
    setFailed(false)
    try {
      if (await write()) onClose()
      else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (servings === null) {
      // Without a weight there's no amount field to mention.
      setError(entry.portion ? strings.log.amount.error : strings.recipes.errors.itemServings)
      return
    }
    if (!entryFits(entry.perServing, servings)) {
      setError(
        servingFits(entry.perServing) ? strings.log.amount.tooLarge : strings.log.amount.cannotKeep,
      )
      return
    }
    setError(undefined)
    void run(() => onSave(servings))
  }

  return (
    <Modal title={entry.name} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <AmountFields
          portion={entry.portion}
          perServing={entry.perServing}
          initialServings={entry.servings}
          locale={locale}
          units={units}
          error={error}
          onChange={(value) => {
            setServings(value)
            if (value !== null) setError(undefined)
          }}
        />
        {failed && (
          <p role="alert" className="text-danger">
            {text.failed}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-control bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
        >
          {text.save}
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await onRemove()
                return true
              })
            }
            className="min-h-11 flex-1 rounded-control border border-control px-4 font-medium text-danger disabled:opacity-60"
          >
            {text.remove}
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
