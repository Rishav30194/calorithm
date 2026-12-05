import { type FormEvent, useState } from 'react'
import type { LoggedEntry } from '@/data/log'
import type { Units } from '@/data/profile'
import { entryFits, servingFits } from '@/domain/limits'
import { isMeasuredByWeight } from '@/domain/portion'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { Modal } from '../Modal'
import { AmountFields, type Budget } from './AmountFields'

type Props = {
  entry: LoggedEntry
  locale: string
  units: Units
  // Today's targets and what's eaten, this entry included; null on other days.
  budget?: Budget | null | undefined
  // False when the entry is no longer stored, for example removed on another device.
  onSave: (servings: number) => Promise<boolean>
  onRemove: () => Promise<void>
  onClose: () => void
}

export const EntryDialog = ({ entry, locale, units, budget, onSave, onRemove, onClose }: Props) => {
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
          // As the entry's row shows it (phase 25): by weight or volume, else by count.
          measured={entry.serving !== null && isMeasuredByWeight(entry.serving.unit)}
          // What's left after the amount typed, so the entry's own amount comes off first.
          budget={
            budget && {
              targets: budget.targets,
              eaten: {
                kcal: budget.eaten.kcal - entry.kcal,
                proteinG: budget.eaten.proteinG - entry.proteinG,
              },
            }
          }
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
        <Button type="submit" disabled={busy} variant="primary">
          {text.save}
        </Button>
        <div className="flex gap-2">
          <Button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await onRemove()
                return true
              })
            }
            tone="danger"
            className="flex-1"
          >
            {text.remove}
          </Button>
          <Button onClick={onClose} className="flex-1">
            {text.cancel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
