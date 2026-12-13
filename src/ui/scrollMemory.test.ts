import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Route } from './routes'
import { isTopScreen, RESTORE_MS, useScrollMemory } from './scrollMemory'

const log: Route = { tab: 'log', screen: 'log', date: null }
const weight: Route = { tab: 'weight', screen: 'weight' }
const foods: Route = { tab: 'settings', screen: 'foods' }
const pastDay: Route = { tab: 'log', screen: 'log', date: '2026-12-01' }

// jsdom has no layout: the page is as tall as `height`, and scrolling clamps to it the way a
// browser does, then fires a scroll event.
let height = 5000
const setScrollY = (y: number) => {
  Object.defineProperty(window, 'scrollY', {
    value: Math.max(0, Math.min(y, height - 800)),
    configurable: true,
  })
  window.dispatchEvent(new Event('scroll'))
}
// The reader scrolling, not the app.
const scrolledTo = (y: number) => setScrollY(y)
// Made fresh for each test, since the test setup restores mocks after each one.
let scrollTo = vi.spyOn(window, 'scrollTo')

beforeEach(() => {
  vi.useFakeTimers()
  height = 5000
  scrollTo = vi
    .spyOn(window, 'scrollTo')
    .mockImplementation((x?: ScrollToOptions | number, y?: number) => {
      setScrollY(typeof x === 'number' ? (y ?? 0) : (x?.top ?? 0))
    })
  setScrollY(0)
  scrollTo.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

const at = (route: Route): { route: Route } => ({ route })
const mount = (route: Route) =>
  renderHook(({ route }: { route: Route }) => useScrollMemory(route), { initialProps: at(route) })

// Leaves the log at 2000 for Weight, then comes back before its entries load, while the page
// is 1000 tall: the browser clamps each try to 200.
const backToShortLog = () => {
  const hook = mount(log)
  scrolledTo(2000)
  hook.rerender(at(weight))
  height = 1000
  hook.rerender(at(log))
  return hook
}

const lastScroll = () => scrollTo.mock.calls.at(-1)?.[1]

describe('isTopScreen', () => {
  it.each([
    [log, true],
    [weight, true],
    [foods, false],
    [pastDay, false],
    [{ tab: 'settings', screen: 'food', id: null } satisfies Route, false],
    [{ tab: 'settings', screen: 'settings' } satisfies Route, true],
    [{ tab: 'settings', screen: 'setting', section: 'goal' } satisfies Route, false],
  ])('%o is a top screen: %s', (route, top) => {
    expect(isTopScreen(route)).toBe(top)
  })
})

describe('useScrollMemory', () => {
  it('leaves the first screen where the browser put it', () => {
    mount(log)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('opens a tab never visited at the top, and gives back each tab where it was left', () => {
    const { rerender } = mount(log)
    scrolledTo(1200)
    rerender(at(weight))
    expect(lastScroll()).toBe(0)

    scrolledTo(300)
    rerender(at(log))
    expect(lastScroll()).toBe(1200)

    rerender(at(weight))
    expect(lastScroll()).toBe(300)
  })

  it('opens inner screens at the top every time', () => {
    const { rerender } = mount(foods)
    scrolledTo(900)
    rerender(at(log))
    rerender(at(foods))
    expect(lastScroll()).toBe(0)
    rerender(at(pastDay))
    expect(lastScroll()).toBe(0)
  })

  it('keeps trying while the page is still too short, then lands on the spot', () => {
    backToShortLog()
    expect(window.scrollY).toBe(200)

    height = 5000
    vi.advanceTimersByTime(100)
    expect(window.scrollY).toBe(2000)
  })

  it('gives up after a second if the page never grows', () => {
    backToShortLog()
    vi.advanceTimersByTime(RESTORE_MS + 100)
    const calls = scrollTo.mock.calls.length
    height = 5000
    vi.advanceTimersByTime(500)
    expect(scrollTo.mock.calls.length).toBe(calls)
  })

  it('keeps the remembered spot when the reader leaves before a restore lands', () => {
    const { rerender } = backToShortLog()
    vi.advanceTimersByTime(100)
    rerender(at(weight))
    height = 5000
    rerender(at(log))
    expect(window.scrollY).toBe(2000)
  })

  it('leaves the page alone when the shell renders again on the same screen', () => {
    const { rerender } = mount(log)
    rerender(at(foods))
    scrolledTo(700)
    scrollTo.mockClear()
    rerender(at({ tab: 'settings', screen: 'foods' }))
    expect(scrollTo).not.toHaveBeenCalled()
    expect(window.scrollY).toBe(700)
  })

  it('stops restoring once the reader scrolls', () => {
    backToShortLog()
    window.dispatchEvent(new Event('touchstart'))
    height = 5000
    vi.advanceTimersByTime(500)
    expect(window.scrollY).toBe(200)
  })
})
