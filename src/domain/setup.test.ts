import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { opensSetup, setupStatus } from './setup'

describe('setupStatus', () => {
  it('is done once a check-in exists, pulled or not', () => {
    expect(setupStatus({ pulled: true, hasCheckin: true, skipped: false })).toEqual({
      kind: 'done',
    })
    // A check-in saved here before the first pull still counts.
    expect(setupStatus({ pulled: false, hasCheckin: true, skipped: true })).toEqual({
      kind: 'done',
    })
  })

  it('waits for the first pull before saying the setup is needed', () => {
    expect(setupStatus({ pulled: false, hasCheckin: false, skipped: false })).toEqual({
      kind: 'waiting',
    })
  })

  it('is needed after the first pull finds no check-in, skipped or not', () => {
    expect(setupStatus({ pulled: true, hasCheckin: false, skipped: false })).toEqual({
      kind: 'needed',
      skipped: false,
    })
    expect(setupStatus({ pulled: true, hasCheckin: false, skipped: true })).toEqual({
      kind: 'needed',
      skipped: true,
    })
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
