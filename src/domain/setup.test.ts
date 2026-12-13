import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { opensSetup, setupStatus } from './setup'

describe('setupStatus', () => {
  it.each([
    {
      rule: 'is done once a check-in exists, pulled',
      state: { pulled: true, hasCheckin: true, skipped: false },
      status: { kind: 'done' },
    },
    {
      // A check-in saved here before the first pull still counts.
      rule: 'is done once a check-in exists, not pulled',
      state: { pulled: false, hasCheckin: true, skipped: true },
      status: { kind: 'done' },
    },
    {
      rule: 'waits for the first pull before saying the setup is needed',
      state: { pulled: false, hasCheckin: false, skipped: false },
      status: { kind: 'waiting' },
    },
    {
      rule: 'is needed after the first pull finds no check-in',
      state: { pulled: true, hasCheckin: false, skipped: false },
      status: { kind: 'needed', skipped: false },
    },
    {
      rule: 'is needed after the first pull finds no check-in, skipped',
      state: { pulled: true, hasCheckin: false, skipped: true },
      status: { kind: 'needed', skipped: true },
    },
  ])('$rule', ({ state, status }) => {
    expect(setupStatus(state)).toEqual(status)
  })

  it('is needed exactly when pulled with no check-in', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (pulled, hasCheckin, skipped) => {
        const status = setupStatus({ pulled, hasCheckin, skipped })
        expect(status.kind === 'needed').toBe(pulled && !hasCheckin)
      }),
    )
  })
})

describe('opensSetup', () => {
  it('opens only while needed and not skipped', () => {
    expect(opensSetup({ kind: 'needed', skipped: false })).toBe(true)
    expect(opensSetup({ kind: 'needed', skipped: true })).toBe(false)
    expect(opensSetup({ kind: 'waiting' })).toBe(false)
    expect(opensSetup({ kind: 'done' })).toBe(false)
  })

  it('never opens once skipped or done', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (pulled, hasCheckin, skipped) => {
        const opens = opensSetup(setupStatus({ pulled, hasCheckin, skipped }))
        expect(opens).toBe(pulled && !hasCheckin && !skipped)
      }),
    )
  })
})
