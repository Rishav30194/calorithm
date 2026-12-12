import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import type { SetupStatus } from '@/domain/setup'

import { useOpenSetup } from './useOpenSetup'

const needed: SetupStatus = { kind: 'needed', skipped: false }

const run = (initial: SetupStatus | undefined) =>
  renderHook(({ status }) => useOpenSetup(status), { initialProps: { status: initial } })

beforeEach(() => {
  window.location.hash = '#/log'
})

describe('useOpenSetup', () => {
  it('opens the setup from today’s log once it’s needed', () => {
    run(needed)
    expect(window.location.hash).toBe('#/setup')
  })

  it('opens from the app’s start with no address', () => {
    window.location.hash = ''
    run(needed)
    expect(window.location.hash).toBe('#/setup')
  })

  it('waits while loading and until the first pull, then decides', () => {
    const { rerender } = run(undefined)
    rerender({ status: { kind: 'waiting' } })
    expect(window.location.hash).toBe('#/log')
    rerender({ status: needed })
    expect(window.location.hash).toBe('#/setup')
  })

  it('stays when skipped or done', () => {
    run({ kind: 'needed', skipped: true })
    expect(window.location.hash).toBe('#/log')
    run({ kind: 'done' })
    expect(window.location.hash).toBe('#/log')
  })

  it.each(['#/weight', '#/settings/profile', '#/log/day/2026-12-01'])(
    'never leaves a screen opened by its address, %s',
    (hash) => {
      window.location.hash = hash
      run(needed)
      expect(window.location.hash).toBe(hash)
    },
  )

  // A sheet on the log, such as quick add, may hold typed values the setup would drop.
  it('leaves the log alone while a dialog is open on it', () => {
    const dialog = document.createElement('dialog')
    dialog.setAttribute('open', '')
    document.body.append(dialog)
    try {
      run(needed)
      expect(window.location.hash).toBe('#/log')
    } finally {
      dialog.remove()
    }
  })

  // Browser back from the setup then leaves the app's history as before it opened.
  it('replaces the log’s history entry rather than adding one', () => {
    const before = window.history.length
    run(needed)
    expect(window.location.hash).toBe('#/setup')
    expect(window.history.length).toBe(before)
  })

  it('decides once per start', () => {
    const { rerender } = run({ kind: 'done' })
    rerender({ status: needed })
    expect(window.location.hash).toBe('#/log')

    window.location.hash = '#/log'
    const second = run(needed)
    expect(window.location.hash).toBe('#/setup')
    window.location.hash = '#/log'
    second.rerender({ status: { kind: 'needed', skipped: false } })
    expect(window.location.hash).toBe('#/log')
  })
})
