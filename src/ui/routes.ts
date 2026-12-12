import { useEffect, useRef, useState } from 'react'
import { z } from 'zod/mini'

import { EARLIEST_DAY, isDay } from '@/domain/dates'

// Hash routes (#/weight): GitHub Pages serves one file, so a refresh on any screen still works.
export const tabs = ['log', 'weight', 'plan', 'progress', 'settings'] as const

export type Tab = (typeof tabs)[number]

// Settings is a list of sections, each its own screen (phase 27).
export const settingsSections = [
  'profile',
  'goal',
  'higherDays',
  'units',
  'sync',
  'data',
  'about',
  'account',
] as const

export type SettingsSection = (typeof settingsSections)[number]

const sectionSlugs: Record<SettingsSection, string> = {
  profile: 'profile',
  goal: 'goal',
  higherDays: 'higher-days',
  units: 'units',
  sync: 'sync',
  data: 'data',
  about: 'about',
  account: 'account',
}

// Food and recipe screens belong to the settings tab (decision 0078), at their addresses from
// when they sat under the log, so saved links still open. An id of null is a new row.
export type FoodRoute =
  | { tab: 'settings'; screen: 'foods' | 'recipes' }
  | { tab: 'settings'; screen: 'food' | 'recipe'; id: string | null }

export type Route =
  // A date of null is today, read from the device when shown.
  | { tab: 'log'; screen: 'log'; date: string | null }
  | FoodRoute
  | { tab: 'weight'; screen: 'weight' }
  | { tab: 'plan'; screen: 'plan' }
  | { tab: 'progress'; screen: 'progress' }
  | { tab: 'settings'; screen: 'settings' }
  | { tab: 'settings'; screen: 'setting'; section: SettingsSection }
  // The first-run setup (phase 37): a full screen without the tab bar, reopened from Settings.
  | { tab: 'settings'; screen: 'setup' }

const tabSchema = z.enum(tabs)
const idSchema = z.uuid()

const segmentsOf = (hash: string): string[] =>
  (hash.replace(/^#\/?/, '').split('?')[0] ?? '').split('/').filter((part) => part !== '')

const parseEditor = (screen: 'food' | 'recipe', id: string | undefined): Route | null => {
  if (id === undefined) return null
  if (id === 'new') return { tab: 'settings', screen, id: null }
  return idSchema.safeParse(id).success ? { tab: 'settings', screen, id } : null
}

const parseLog = ([list, id]: string[]): Route => {
  const fallback: Route = { tab: 'log', screen: 'log', date: null }
  switch (list) {
    case 'day':
      // The database keeps no day before EARLIEST_DAY, so the log never opens one.
      return id !== undefined && isDay(id) && id >= EARLIEST_DAY
        ? { tab: 'log', screen: 'log', date: id }
        : fallback
    case 'foods':
      return id === undefined
        ? { tab: 'settings', screen: 'foods' }
        : (parseEditor('food', id) ?? fallback)
    case 'recipes':
      return id === undefined
        ? { tab: 'settings', screen: 'recipes' }
        : (parseEditor('recipe', id) ?? fallback)
    default:
      return fallback
  }
}

const parseSettings = ([slug]: string[]): Route => {
  const section = settingsSections.find((name) => sectionSlugs[name] === slug)
  return section === undefined
    ? { tab: 'settings', screen: 'settings' }
    : { tab: 'settings', screen: 'setting', section }
}

// Tabs whose address moved; each old address opens the new one (decision 0083).
const movedTabs = new Map<string, Tab>([['checkin', 'plan']])

const movedTab = ([only, ...rest]: string[]): Tab | undefined =>
  only !== undefined && rest.length === 0 ? movedTabs.get(only) : undefined

// The new address for an old one, to replace it in the address bar; null for any other.
export const movedHash = (hash: string): string | null => {
  const moved = movedTab(segmentsOf(hash))
  return moved === undefined ? null : hrefFor(moved)
}

export const parseRoute = (hash: string): Route => {
  const segments = segmentsOf(hash)
  const [first, ...rest] = segments
  if (first === 'setup') {
    return rest.length === 0
      ? { tab: 'settings', screen: 'setup' }
      : { tab: 'log', screen: 'log', date: null }
  }
  const parsed = tabSchema.safeParse(movedTab(segments) ?? first)
  const tab = parsed.success ? parsed.data : 'log'
  switch (tab) {
    case 'log':
      return parseLog(rest)
    case 'weight':
      return { tab, screen: 'weight' }
    case 'plan':
      return { tab, screen: 'plan' }
    case 'progress':
      return { tab, screen: 'progress' }
    case 'settings':
      return parseSettings(rest)
  }
}

export const routeHref = (route: Route): string => {
  switch (route.screen) {
    case 'foods':
      return '#/log/foods'
    case 'recipes':
      return '#/log/recipes'
    case 'food':
      return `#/log/foods/${route.id ?? 'new'}`
    case 'recipe':
      return `#/log/recipes/${route.id ?? 'new'}`
    case 'log':
      return route.date ? `#/log/day/${route.date}` : '#/log'
    case 'setting':
      return `#/settings/${sectionSlugs[route.section]}`
    case 'setup':
      return '#/setup'
    default:
      return `#/${route.tab}`
  }
}

export const hrefFor = (tab: Tab): string => `#/${tab}`

export const parseTab = (hash: string): Tab => parseRoute(hash).tab

// An old address is replaced, not added, so back doesn't return to it.
const replaceMoved = () => {
  const moved = movedHash(window.location.hash)
  if (moved === null) return
  const { pathname, search } = window.location
  window.history.replaceState(window.history.state, '', `${pathname}${search}${moved}`)
}

// `shouldStay` is asked on each change of address; true keeps the screen shown, as when a form
// with unsaved changes asks first (decision 0051).
export const useRoute = (shouldStay?: (hash: string) => boolean): Route => {
  const [route, setRoute] = useState<Route>(() => {
    replaceMoved()
    return parseRoute(window.location.hash)
  })
  const stay = useRef(shouldStay)
  const shown = useRef(window.location.hash)

  useEffect(() => {
    stay.current = shouldStay
  }, [shouldStay])

  useEffect(() => {
    const onChange = () => {
      const hash = window.location.hash
      if (stay.current?.(hash)) {
        // Browser back or forward has already changed the address; the screen's own goes back
        // as a new entry, which adds no hashchange.
        const { pathname, search } = window.location
        window.history.pushState(null, '', `${pathname}${search}${shown.current}`)
        return
      }
      replaceMoved()
      shown.current = window.location.hash
      setRoute(parseRoute(window.location.hash))
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return route
}

export const useTab = (): Tab => useRoute().tab
