import { useLayoutEffect, useRef, useState } from 'react'

import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { aboveTabBar, actionBar } from '../kit/FormActions'

type Props = {
  count: number
  locale: string
  onCopy: () => void
  onMove: () => void
  // False when any of the entries is gone, such as removed on another device.
  onRemove: () => Promise<boolean>
  // Whether every selected entry is a food, which a recipe needs; when not, Make a recipe says
  // so on a tap, rather than in a note that would grow the bar over a row as it's ticked.
  allFoods: boolean
  onMakeRecipe: () => void
}

// What the selected entries can do, in a bar above the tab bar, so it stays in reach while
// rows anywhere on the page are ticked; Done is in the header (decision 0077). It comes last
// on the page, so at the end it sits under the last card rather than over it. Removing asks
// once more, since nothing undoes it.
export const SelectionBar = ({
  count,
  locale,
  onCopy,
  onMove,
  onRemove,
  allFoods,
  onMakeRecipe,
}: Props) => {
  const text = strings.log
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // Make a recipe was tapped with a quick add or a recipe ticked. Once only foods are ticked
  // the note goes, and it doesn't come back on a later tick, which would grow the bar.
  const [askedRecipe, setAskedRecipe] = useState(false)
  const [wasAllFoods, setWasAllFoods] = useState(allFoods)
  if (allFoods !== wasAllFoods) {
    setWasAllFoods(allFoods)
    setAskedRecipe(false)
  }
  const shown = new Intl.NumberFormat(locale).format(count)
  const none = count === 0
  // It sticks only while it takes at most a third of the window: at large text, or a phone
  // turned sideways, it would leave little room to tick rows, so it waits at the page's end.
  const bar = useRef<HTMLElement>(null)
  const [sticks, setSticks] = useState(true)
  useLayoutEffect(() => {
    const element = bar.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const measure = () => setSticks(element.offsetHeight <= window.innerHeight / 3)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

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
    // Above the page's other layers, such as the date field over the day's title.
    <section
      ref={bar}
      aria-label={text.selection}
      className={`${sticks ? aboveTabBar : actionBar} z-10 flex flex-col gap-2`}
    >
      <p aria-live="polite" className="font-medium">
        {none ? text.selectHint : text.selected(shown, count === 1)}
      </p>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{text.removeConfirm(shown, count === 1)}</p>
          <Button disabled={busy || none} onClick={() => void remove()} variant="danger" compact>
            {text.remove}
          </Button>
          <Button onClick={() => setConfirming(false)} compact>
            {text.keep}
          </Button>
        </div>
      ) : (
        // Two by two: the four in one row don't fit at 360 pixels.
        <div className="grid grid-cols-2 gap-2">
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
            disabled={none}
            onClick={() => (allFoods ? onMakeRecipe() : setAskedRecipe(true))}
            compact
          >
            {text.makeRecipe}
          </Button>
        </div>
      )}
      {askedRecipe && !allFoods && (
        <p role="alert" className="text-danger">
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
