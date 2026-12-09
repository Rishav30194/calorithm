import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { type StepUnit, stepDown, stepFor, stepUp } from './step'

const units: StepUnit[] = ['servings', 'g', 'ml', 'oz', 'fl oz']

describe('stepFor', () => {
  it('steps by half a serving, 10 g or ml, or half an oz or fl oz (decision 0080)', () => {
    expect(stepFor('servings')).toBe(0.5)
    expect(stepFor('g')).toBe(10)
    expect(stepFor('ml')).toBe(10)
    expect(stepFor('oz')).toBe(0.5)
    expect(stepFor('fl oz')).toBe(0.5)
  })
})

describe('stepUp', () => {
  it('goes to the next mark on the step’s grid', () => {
    expect(stepUp(37, 10)).toBe(40)
    expect(stepUp(40, 10)).toBe(50)
    expect(stepUp(1, 0.5)).toBe(1.5)
    expect(stepUp(1.2, 0.5)).toBe(1.5)
    expect(stepUp(0.01, 0.5)).toBe(0.5)
  })

  it('starts at one step from nothing', () => {
    expect(stepUp(0, 10)).toBe(10)
    expect(stepUp(0, 0.5)).toBe(0.5)
  })

  // An amount typed from a conversion, such as 1.5 servings of 40 g shown as 60, can carry a
  // float's error; a hair under a mark still counts as on it.
  it('treats an amount a float’s error from a mark as on it', () => {
    expect(stepUp(0.1 + 0.2 + 0.2, 0.5)).toBe(1)
    expect(stepUp(39.999999999, 10)).toBe(50)
  })
})

describe('stepDown', () => {
  it('goes to the mark below on the step’s grid', () => {
    expect(stepDown(37, 10)).toBe(30)
    expect(stepDown(40, 10)).toBe(30)
    expect(stepDown(1.2, 0.5)).toBe(1)
    expect(stepDown(1.5, 0.5)).toBe(1)
  })

  it('stops at one step: nothing at or below it', () => {
    expect(stepDown(10, 10)).toBeNull()
    expect(stepDown(7, 10)).toBeNull()
    expect(stepDown(0.5, 0.5)).toBeNull()
    expect(stepDown(0.3, 0.5)).toBeNull()
    expect(stepDown(14, 10)).toBe(10)
  })

  it('treats an amount a float’s error from a mark as on it', () => {
    expect(stepDown(40.000000001, 10)).toBe(30)
  })
})

describe('steps, as properties', () => {
  const amount = fc.double({ min: 0, max: 10_000, noNaN: true })
  const unit = fc.constantFrom(...units)

  it('lands on the grid, above the amount, within one step', () => {
    fc.assert(
      fc.property(amount, unit, (value, which) => {
        const step = stepFor(which)
        const up = stepUp(value, step)
        expect(Number.isInteger(up / step)).toBe(true)
        expect(up).toBeGreaterThan(value - 1e-6)
        expect(up - value).toBeLessThanOrEqual(step + 1e-6)
      }),
    )
  })

  it('lands on the grid, below the amount, within one step, never under one step', () => {
    fc.assert(
      fc.property(amount, unit, (value, which) => {
        const step = stepFor(which)
        const down = stepDown(value, step)
        if (down === null) {
          expect(value).toBeLessThanOrEqual(step + 1e-6)
          return
        }
        expect(Number.isInteger(down / step)).toBe(true)
        expect(down).toBeGreaterThanOrEqual(step)
        expect(down).toBeLessThan(value + 1e-6)
        expect(value - down).toBeLessThanOrEqual(step + 1e-6)
      }),
    )
  })

  it('comes back down to where it went up from, from a mark', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000 }), unit, (marks, which) => {
        const step = stepFor(which)
        const start = marks * step
        expect(stepDown(stepUp(start, step), step)).toBe(start)
      }),
    )
  })
})
