import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { compareVersions, isBelowMinimum } from './version'

const version = fc
  .tuple(fc.nat(50), fc.nat(50), fc.nat(50))
  .map(([major, minor, patch]) => `${major}.${minor}.${patch}`)

describe('compareVersions', () => {
  // Numerically, not as text; null for anything that isn't MAJOR.MINOR.PATCH.
  it.each([
    ['0.10.0', '0.9.0', 1],
    ['1.0.0', '1.0.0', 0],
    ['1.2.3', '1.3.0', -1],
    ['1.0', '1.0.0', null],
    ['1.0.0', 'v1.0.0', null],
    ['1.0.0-beta', '1.0.0', null],
  ])('compares %s with %s as %s', (a, b, order) => {
    expect(compareVersions(a, b)).toBe(order)
  })

  it('is reflexive and antisymmetric', () => {
    fc.assert(
      fc.property(version, version, (a, b) => {
        expect(compareVersions(a, a)).toBe(0)
        expect(compareVersions(a, b)).toBe(-(compareVersions(b, a) ?? 0) || 0)
      }),
    )
  })
})

describe('isBelowMinimum', () => {
  // Only when the app is older than the minimum; never over a malformed minimum.
  it.each([
    ['0.1.0', '0.2.0', true],
    ['0.2.0', '0.2.0', false],
    ['0.3.0', '0.2.0', false],
    ['0.1.0', 'garbage', false],
  ])('finds %s below a minimum of %s: %s', (app, minimum, below) => {
    expect(isBelowMinimum(app, minimum)).toBe(below)
  })
})
