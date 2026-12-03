import { useEffect, useLayoutEffect, useRef } from 'react'

import { type Route, routeHref } from './routes'

// How long a restore keeps trying while the screen's content loads.
export const RESTORE_MS = 1000
const RETRY_MS = 50

// The five tabs' own screens, today's log among them. Everything else, such as Foods, an
// editor, or the log on another day, is an inner screen and opens at the top.
export const isTopScreen = (route: Route): boolean => {
  switch (route.screen) {
    case 'log':
      return route.date === null
    case 'weight':
    case 'checkin':
    case 'progress':
    case 'settings':
      return true
    case 'foods':
    case 'recipes':
    case 'food':
    case 'recipe':
      return false
  }
}

// Each top screen gets back the scroll position it was left at, for this session; inner
// screens open at the top. Positions are saved as the reader scrolls, because by the time a
// new screen renders the browser may already have clamped the old position to its height.
export const useScrollMemory = (route: Route) => {
  const key = routeHref(route)
  const positions = useRef(new Map<string, number>())
  const current = useRef(key)
  const first = useRef(true)

  useEffect(() => {
    const save = () => positions.current.set(current.current, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [])

  // Before paint, so the new screen never shows at the old screen's position.
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    current.current = key
    const target = isTopScreen(route) ? (positions.current.get(key) ?? 0) : 0
    window.scrollTo(0, target)
    if (window.scrollY === target) return

    // The content is still loading: keep trying until it's tall enough, the reader scrolls,
    // or time runs out.
    let elapsed = 0
    const stop = () => {
      clearInterval(timer)
      for (const event of ['touchstart', 'wheel', 'keydown'] as const) {
        window.removeEventListener(event, stop)
      }
    }
    const timer = setInterval(() => {
      elapsed += RETRY_MS
      window.scrollTo(0, target)
      if (window.scrollY === target || elapsed >= RESTORE_MS) stop()
    }, RETRY_MS)
    for (const event of ['touchstart', 'wheel', 'keydown'] as const) {
      window.addEventListener(event, stop, { passive: true })
    }
    return stop
  }, [key, route])
}
