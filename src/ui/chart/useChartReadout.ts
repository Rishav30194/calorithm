import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'

import { indexForKey } from './readout'

type Options = {
  // Each day's date, in the chart's order. The picked day is kept by date, so it stays on
  // the same day when the range moves on, as at midnight.
  dates: readonly string[]
  // The day shown before any is picked, or once the picked one leaves the range.
  initial: number
  // The day under a point at a fraction of the chart's width.
  indexAt: (fraction: number) => number
}

// How far a finger moves before a touch counts as a drag along the chart.
const DRAG_PX = 8

// The day a chart's readout shows, picked by tap, sideways drag, click, or keys. The handlers
// go on the chart's slider element (decision 0057).
export const useChartReadout = ({ dates, initial, indexAt }: Options) => {
  const [picked, setPicked] = useState<string | null>(null)
  // Where a touch began, until it becomes a drag, a tap, or the page's scroll.
  const touch = useRef<{ id: number; x: number; y: number } | null>(null)
  const count = dates.length
  const found = picked === null ? -1 : dates.indexOf(picked)
  const index = Math.min(count - 1, Math.max(0, found >= 0 ? found : initial))

  const choose = (next: number) => {
    const date = dates[next]
    if (date !== undefined) setPicked(date)
  }
  const pick = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width > 0) choose(indexAt((event.clientX - box.left) / box.width))
  }
  // Capturing the pointer keeps a drag reading days after it leaves the chart. jsdom has no
  // pointer capture, hence the optional calls.
  const capture = (event: PointerEvent<HTMLElement>) =>
    event.currentTarget.setPointerCapture?.(event.pointerId)

  return {
    index,
    handlers: {
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        const next = indexForKey(event.key, index, count)
        if (next === null) return
        event.preventDefault()
        choose(next)
      },
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary || event.button !== 0) return
        // A mouse picks at once. A touch waits: it may be the start of the page's scroll,
        // which the browser takes over with pointercancel (touch-action: pan-y).
        if (event.pointerType === 'mouse') {
          capture(event)
          pick(event)
        } else {
          touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        }
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          pick(event)
          return
        }
        const start = touch.current
        if (start?.id !== event.pointerId) return
        const dx = Math.abs(event.clientX - start.x)
        if (dx > DRAG_PX && dx > Math.abs(event.clientY - start.y)) {
          touch.current = null
          capture(event)
          pick(event)
        }
      },
      // A touch that ends where it began is a tap.
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (touch.current?.id === event.pointerId) pick(event)
        touch.current = null
      },
      onPointerCancel: () => {
        touch.current = null
      },
    },
  }
}
