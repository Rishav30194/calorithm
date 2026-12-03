import { useId, useState } from 'react'

import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { Card } from '../kit/Card'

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
    <Card as="section" label={text.selection} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p aria-live="polite" className="font-medium">
          {none ? text.selectHint : text.selected(shown, count === 1)}
        </p>
        <Button onClick={onDone} compact>
          {text.selectDone}
        </Button>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{text.removeConfirm(shown, count === 1)}</p>
          <Button
            disabled={busy || none}
            onClick={() => void remove()}
            variant="quiet"
            className="bg-danger"
          >
            {text.remove}
          </Button>
          <Button onClick={() => setConfirming(false)} compact>
            {text.keep}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={none} onClick={onCopy} compact>
            {text.copyTo}
          </Button>
          <Button disabled={none} onClick={onMove} compact>
            {text.moveTo}
          </Button>
          <Button disabled={none} onClick={() => setConfirming(true)} compact>
            {text.remove}
          </Button>
          <Button
            disabled={none || !allFoods}
            aria-describedby={!none && !allFoods ? foodsOnlyId : undefined}
            onClick={onMakeRecipe}
            compact
          >
            {text.makeRecipe}
          </Button>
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
    </Card>
  )
}
