import { useEffect, useLayoutEffect, useRef } from 'react'

import { type Route, routeHref } from './routes'

// How long a restore keeps trying while the screen's content loads.
export const RESTORE_MS = 1000
const RETRY_MS = 50

// The five tabs' own screens, today's log among them. Everything else, such as Foods, an
// editor, a settings section, or the log on another day, is an inner screen and opens at the top.
export const isTopScreen = (route: Route): boolean => {
  switch (route.screen) {
    case 'log':
      return route.date === null
    case 'weight':
    case 'plan':
    case 'progress':
    case 'settings':
      return true
    case 'foods':
    case 'recipes':
    case 'food':
    case 'recipe':
    case 'setting':
    case 'setup':
      return false
  }
}

// Each top screen gets back the scroll position it was left at, for this session; inner
// screens open at the top. Positions are saved as the reader scrolls, because by the time a
// new screen renders the browser may already have clamped the old position to its height.
export const useScrollMemory = (route: Route) => {
  const key = routeHref(route)
  const top = isTopScreen(route)
  const positions = useRef(new Map<string, number>())
  const current = useRef(key)
  const first = useRef(true)
  // While a restore is still trying, the browser clamps each try to the page's height so far;
  // those positions aren't the reader's, so they aren't saved.
  const restoring = useRef(false)

  useEffect(() => {
    // This hook places every screen itself. The browser's own restore on back and forward
    // would also move a form that stays shown while it asks before leaving (decision 0051).
    window.history.scrollRestoration = 'manual'
    const save = () => {
      if (!restoring.current) positions.current.set(current.current, window.scrollY)
    }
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
    const target = top ? (positions.current.get(key) ?? 0) : 0
    restoring.current = true
    window.scrollTo(0, target)
    if (window.scrollY === target) {
      restoring.current = false
      return
    }

    // The content is still loading: keep trying until it's tall enough, the reader scrolls,
    // or time runs out.
    let elapsed = 0
    const stop = () => {
      restoring.current = false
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
  }, [key, top])
}
