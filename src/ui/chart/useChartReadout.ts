import { type KeyboardEvent, type PointerEvent, useState } from 'react'

import { indexForKey } from './readout'

type Options = {
  count: number
  // The day shown before any is picked, such as the latest logged one.
  initial: number
  // The day under a point at a fraction of the chart's width.
  indexAt: (fraction: number) => number
}

// The day a chart's readout shows, picked by tap, drag, click, or keys. The handlers go on the
// chart's slider element (decision 0057).
export const useChartReadout = ({ count, initial, indexAt }: Options) => {
  const [picked, setPicked] = useState<number | null>(null)
  const index = Math.min(count - 1, Math.max(0, picked ?? initial))

  const pick = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width > 0) setPicked(indexAt((event.clientX - box.left) / box.width))
  }

  return {
    index,
    handlers: {
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        const next = indexForKey(event.key, index, count)
        if (next === null) return
        event.preventDefault()
        setPicked(next)
      },
      // Capturing the pointer keeps a drag reading days after it leaves the chart. jsdom has
      // no pointer capture, hence the optional calls.
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        event.currentTarget.setPointerCapture?.(event.pointerId)
        pick(event)
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) pick(event)
      },
    },
  }
}
