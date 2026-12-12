import { describe, expect, it } from 'vitest'

import {
  hrefFor,
  movedHash,
  parseRoute,
  parseTab,
  type Route,
  routeHref,
  settingsSections,
  tabs,
} from './routes'

describe('parseTab', () => {
  it('reads each tab from its hash', () => {
    for (const tab of tabs) {
      expect(parseTab(hrefFor(tab))).toBe(tab)
    }
  })

  it('falls back to the log for an empty or unknown hash', () => {
    expect(parseTab('')).toBe('log')
    expect(parseTab('#/')).toBe('log')
    expect(parseTab('#/nowhere')).toBe('log')
  })

  // Phase 35 (decision 0083): Check-in became Plan, and saved links to it still open.
  it('opens Plan from the check-in’s old address', () => {
    expect(parseTab('#/plan')).toBe('plan')
    expect(parseRoute('#/checkin')).toEqual({ tab: 'plan', screen: 'plan' })
    expect(parseRoute('#/checkin/')).toEqual({ tab: 'plan', screen: 'plan' })
  })

  it('ignores a trailing slash and a query', () => {
    expect(parseTab('#/weight/')).toBe('weight')
    expect(parseTab('#/settings?x=1')).toBe('settings')
  })
})

describe('parseRoute', () => {
  const id = 'f0000000-0000-4000-8000-000000000001'

  // Phase 32 (decision 0078): the addresses stay under log/, and the screens belong to Settings.
  it('reads the food and recipe screens under the settings tab', () => {
    expect(parseRoute('#/log')).toEqual({ tab: 'log', screen: 'log', date: null })
    expect(parseRoute('#/log/foods')).toEqual({ tab: 'settings', screen: 'foods' })
    expect(parseRoute('#/log/foods/new')).toEqual({ tab: 'settings', screen: 'food', id: null })
    expect(parseRoute(`#/log/foods/${id}`)).toEqual({ tab: 'settings', screen: 'food', id })
    expect(parseRoute('#/log/recipes')).toEqual({ tab: 'settings', screen: 'recipes' })
    expect(parseRoute('#/log/recipes/new')).toEqual({ tab: 'settings', screen: 'recipe', id: null })
    expect(parseRoute(`#/log/recipes/${id}`)).toEqual({ tab: 'settings', screen: 'recipe', id })
  })

  it('round-trips every route through its href', () => {
    const routes: Route[] = [
      { tab: 'log', screen: 'log', date: null },
      { tab: 'settings', screen: 'foods' },
      { tab: 'settings', screen: 'food', id: null },
      { tab: 'settings', screen: 'food', id },
      { tab: 'settings', screen: 'recipes' },
      { tab: 'settings', screen: 'recipe', id: null },
      { tab: 'settings', screen: 'recipe', id },
      { tab: 'weight', screen: 'weight' },
      { tab: 'plan', screen: 'plan' },
      { tab: 'progress', screen: 'progress' },
      { tab: 'settings', screen: 'settings' },
      { tab: 'settings', screen: 'setup' },
      ...settingsSections.map(
        (section): Route => ({ tab: 'settings', screen: 'setting', section }),
      ),
    ]
    for (const route of routes) expect(parseRoute(routeHref(route))).toEqual(route)
  })

  it('reads a day of the log, and falls back to today for a date that isn’t real', () => {
    expect(parseRoute('#/log/day/2026-11-20')).toEqual({
      tab: 'log',
      screen: 'log',
      date: '2026-11-20',
    })
    expect(routeHref({ tab: 'log', screen: 'log', date: '2026-11-20' })).toBe(
      '#/log/day/2026-11-20',
    )
    expect(parseRoute('#/log/day/2027-02-29')).toEqual({ tab: 'log', screen: 'log', date: null })
    // The database keeps no day before 2000, so the log never opens one.
    expect(parseRoute('#/log/day/1999-12-31')).toEqual({ tab: 'log', screen: 'log', date: null })
    expect(parseRoute('#/log/day/2000-01-01')).toEqual({
      tab: 'log',
      screen: 'log',
      date: '2000-01-01',
    })
    expect(parseRoute('#/log/day')).toEqual({ tab: 'log', screen: 'log', date: null })
  })

  it('reads each settings section, and falls back to the list for an unknown one', () => {
    expect(parseRoute('#/settings/higher-days')).toEqual({
      tab: 'settings',
      screen: 'setting',
      section: 'higherDays',
    })
    expect(routeHref({ tab: 'settings', screen: 'setting', section: 'data' })).toBe(
      '#/settings/data',
    )
    // Phase 36 (decision 0089): the About screen.
    expect(parseRoute('#/settings/about')).toEqual({
      tab: 'settings',
      screen: 'setting',
      section: 'about',
    })
    expect(parseRoute('#/settings/higherDays')).toEqual({ tab: 'settings', screen: 'settings' })
    expect(parseRoute('#/settings/elsewhere')).toEqual({ tab: 'settings', screen: 'settings' })
  })

  it('reads the first-run setup outside the tabs, at its own address', () => {
    expect(parseRoute('#/setup')).toEqual({ tab: 'settings', screen: 'setup' })
    expect(parseRoute('#/setup/')).toEqual({ tab: 'settings', screen: 'setup' })
    expect(routeHref({ tab: 'settings', screen: 'setup' })).toBe('#/setup')
    // No step in the address: the setup always starts at its first step.
    expect(parseRoute('#/setup/2')).toEqual({ tab: 'log', screen: 'log', date: null })
  })

  it('treats an id that isn’t a UUID as an unknown screen', () => {
    expect(parseRoute('#/log/foods/<script>')).toEqual({ tab: 'log', screen: 'log', date: null })
    expect(parseRoute('#/log/elsewhere')).toEqual({ tab: 'log', screen: 'log', date: null })
  })
})

describe('movedHash', () => {
  it('gives the new address for the check-in’s old one', () => {
    expect(movedHash('#/checkin')).toBe('#/plan')
    expect(movedHash('#/checkin/')).toBe('#/plan')
    expect(movedHash('#checkin')).toBe('#/plan')
  })

  it('leaves every other address alone', () => {
    for (const hash of [
      '',
      '#/',
      '#/plan',
      '#/log',
      '#/log/checkin',
      '#/checkin/x',
      '#/constructor',
    ]) {
      expect(movedHash(hash)).toBeNull()
    }
  })
})
