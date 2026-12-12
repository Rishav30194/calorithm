import { useEffect, useRef } from 'react'

import { opensSetup, type SetupStatus } from '@/domain/setup'

import { parseRoute, routeHref } from '../routes'

// Goes to the address in place of the current history entry, so browser back from there skips
// the screen left, as the setup must be after it opens, is skipped, or is done.
export const replaceHash = (hash: string) => {
  window.location.replace(hash)
}

// Opens the setup once per start of the app, as soon as it's known to be needed (decision
// 0090): `status` must count only this start's pull, which comes about a second after it. Only
// from today's log, the screen the app starts on, never from a link opened to another screen,
// and never over an open sheet or dialog, whose typed values it would drop. Once decided, a
// later change, such as a check-in saved, doesn't open it again.
export const useOpenSetup = (status: SetupStatus | undefined) => {
  const decided = useRef(false)
  useEffect(() => {
    if (decided.current || status === undefined || status.kind === 'waiting') return
    decided.current = true
    const route = parseRoute(window.location.hash)
    const onLog = route.screen === 'log' && route.date === null
    const busy = document.querySelector('dialog[open]') !== null
    if (opensSetup(status) && onLog && !busy) {
      replaceHash(routeHref({ tab: 'settings', screen: 'setup' }))
    }
  }, [status])
}
