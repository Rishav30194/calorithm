import { useEffect, useRef } from 'react'

import { opensSetup, type SetupStatus } from '@/domain/setup'

import { parseRoute, routeHref } from '../routes'

// Opens the setup once per start of the app, as soon as it's known to be needed (decision
// 0090): on a new device, after the first pull, about a second after sign-in. Only from today's
// log, the screen the app starts on, never from a link opened to another screen. Once decided,
// a later change, such as a check-in saved, doesn't open it again.
export const useOpenSetup = (status: SetupStatus | undefined) => {
  const decided = useRef(false)
  useEffect(() => {
    if (decided.current || status === undefined || status.kind === 'waiting') return
    decided.current = true
    const route = parseRoute(window.location.hash)
    if (opensSetup(status) && route.screen === 'log' && route.date === null) {
      window.location.hash = routeHref({ tab: 'settings', screen: 'setup' })
    }
  }, [status])
}
