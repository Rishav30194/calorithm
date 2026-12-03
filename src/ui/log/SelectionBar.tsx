import { useId, useState } from 'react'

import { strings } from '@/strings'

type Props = {
  count: number
  locale: string
  onCopy: () => void
  onMove: () => void
  // False when any of the entries is gone, such as removed on another device.
  onRemove: () => Promise<boolean>
  onDone: () => void
  // Whether every selected entry is a food, which a recipe needs.
  allFoods: boolean
  onMakeRecipe: () => void
}

const buttonClass =
  'min-h-11 rounded-control border border-control px-3 font-medium disabled:opacity-60'

// What the selected entries can do. Removing asks once more, since nothing undoes it.
export const SelectionBar = ({
  count,
  locale,
  onCopy,
  onMove,
  onRemove,
  onDone,
  allFoods,
  onMakeRecipe,
}: Props) => {
  const text = strings.log
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const shown = new Intl.NumberFormat(locale).format(count)
  const none = count === 0
  const foodsOnlyId = useId()

  const remove = async () => {
    setBusy(true)
    setProblem(null)
    try {
      if (!(await onRemove())) setProblem(text.selectionChanged)
    } catch {
      setProblem(text.selectionFailed)
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <section
      aria-label={text.selection}
      className="flex flex-col gap-2 rounded-card bg-surface p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p aria-live="polite" className="font-medium">
          {none ? text.selectHint : text.selected(shown, count === 1)}
        </p>
        <button type="button" onClick={onDone} className={buttonClass}>
          {text.selectDone}
        </button>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{text.removeConfirm(shown, count === 1)}</p>
          <button
            type="button"
            disabled={busy || none}
            onClick={() => void remove()}
            className="min-h-11 rounded-control bg-danger px-3 font-semibold text-accent-text disabled:opacity-60"
          >
            {text.remove}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={buttonClass}>
            {text.keep}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={none} onClick={onCopy} className={buttonClass}>
            {text.copyTo}
          </button>
          <button type="button" disabled={none} onClick={onMove} className={buttonClass}>
            {text.moveTo}
          </button>
          <button
            type="button"
            disabled={none}
            onClick={() => setConfirming(true)}
            className={buttonClass}
          >
            {text.remove}
          </button>
          <button
            type="button"
            disabled={none || !allFoods}
            aria-describedby={!none && !allFoods ? foodsOnlyId : undefined}
            onClick={onMakeRecipe}
            className={buttonClass}
          >
            {text.makeRecipe}
          </button>
        </div>
      )}
      {!none && !allFoods && !confirming && (
        <p id={foodsOnlyId} className="text-caption text-muted">
          {text.makeRecipeFoodsOnly}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      )}
    </section>
  )
}
