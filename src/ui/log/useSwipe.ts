import { type PointerEvent, useRef } from 'react'

// A swipe moves at least this far sideways, and at least twice as far as it moves up or down,
// so scrolling the page never counts as one.
const MIN_DISTANCE = 60
// A swipe from this close to a screen edge is the browser's own back or forward gesture.
const EDGE = 24
// Dragging on a form field changes or scrolls it instead; a field marked data-swipe-through,
// such as the log's title, opens only on a tap, so a swipe may start on it.
const FIELD = 'input:not([data-swipe-through]), select, textarea'

type Start = { x: number; y: number; id: number }

export type SwipeHandlers = {
  onPointerDown: (event: PointerEvent) => void
  onPointerUp: (event: PointerEvent) => void
  onPointerCancel: () => void
}

// Touch swipes only: a mouse drag selects text instead. Nothing fires while `enabled` is
// false, such as while a dialog is open, nor for a swipe from a form field, a screen edge, or
// a portal outside the element.
export const useSwipe = (
  enabled: boolean,
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
): SwipeHandlers => {
  const start = useRef<Start | null>(null)
  return {
    onPointerDown: (event) => {
      // React passes a portal's events up its own tree, so the day menu in the header would
      // reach here; only a swipe that starts on the page itself counts.
      const inside = event.target instanceof Node && event.currentTarget.contains(event.target)
      const onField = event.target instanceof Element && event.target.closest(FIELD) !== null
      const nearEdge = event.clientX < EDGE || event.clientX > window.innerWidth - EDGE
      start.current =
        enabled && inside && event.pointerType === 'touch' && !onField && !nearEdge
          ? { x: event.clientX, y: event.clientY, id: event.pointerId }
          : null
    },
    onPointerUp: (event) => {
      const from = start.current
      start.current = null
      if (!enabled || from === null || from.id !== event.pointerId) return
      const dx = event.clientX - from.x
      const dy = event.clientY - from.y
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return
      if (dx < 0) onSwipeLeft()
      else onSwipeRight()
    },
    onPointerCancel: () => {
      start.current = null
    },
  }
}
