import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { WeekStrip } from './WeekStrip'

// Synthetic: a Monday-to-Sunday week with a 2,000 kcal target, and one day under, on, or over.
const week = (kcal: number) =>
  [
    '2030-03-04',
    '2030-03-05',
    '2030-03-06',
    '2030-03-07',
    '2030-03-08',
    '2030-03-09',
    '2030-03-10',
  ].map((date, i) => ({ date, kcal: i === 0 ? kcal : 0, targetKcal: 2000 }))

const renderMonday = (kcal: number) => {
  const { container } = render(
    <WeekStrip
      days={week(kcal)}
      date="2030-03-04"
      today="2030-03-06"
      locale="en-GB"
      hrefFor={(date) => `#${date}`}
    />,
  )
  const ring = container.querySelector('li svg')
  if (!(ring instanceof SVGElement)) throw new Error('no ring')
  return ring
}

const arcs = (ring: SVGElement, name: string) => ring.querySelectorAll(`[data-arc="${name}"]`)

// Phase 30: the ring is never red; past the target it runs to the amount eaten, with a gap at
// the target and the arc past it in the text color (decision 0066).
describe('WeekStrip ring', () => {
  it('fills the share eaten under the target', () => {
    const ring = renderMonday(1000)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'eaten')[0]).toHaveClass('stroke-kcal')
    expect(arcs(ring, 'past')).toHaveLength(0)
  })

  // Round caps add half the stroke at each end, so a ring just under its target would close
  // and look the same as one on target; it keeps a gap at the top instead.
  it('keeps a gap at the top just under the target', () => {
    const ring = renderMonday(1990)
    const arc = arcs(ring, 'eaten')[0]
    const [length = 0] = (arc?.getAttribute('stroke-dasharray') ?? '').split(' ').map(Number)
    // Circumference 2π × 15 ≈ 94.25; the caps add 4 and the gap is 2.
    expect(length).toBeLessThanOrEqual(2 * Math.PI * 15 - 6)
  })

  it('is full and unmarked up to 5% past the target', () => {
    const ring = renderMonday(2100)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'past')).toHaveLength(0)
  })

  it('marks the target with a gap, and draws the arc past it in the text color', () => {
    const ring = renderMonday(2500)
    expect(arcs(ring, 'eaten')).toHaveLength(1)
    expect(arcs(ring, 'eaten')[0]).toHaveClass('stroke-kcal')
    expect(arcs(ring, 'past')).toHaveLength(1)
    expect(arcs(ring, 'past')[0]).toHaveClass('stroke-text')
  })

  it.each([1000, 2100, 2500, 6000])('is never red at %i kcal', (kcal) => {
    const ring = renderMonday(kcal)
    expect(ring.querySelector('.stroke-danger')).toBeNull()
  })
})
