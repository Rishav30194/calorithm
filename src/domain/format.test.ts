import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import {
  formatAgo,
  formatAmount,
  formatCount,
  formatKcal,
  formatPercent,
  formatProtein,
  formatWeight,
} from './format'

describe('formatKcal', () => {
  it.each([
    {
      rule: 'rounds to a whole number with grouping',
      kcal: 2150.4,
      locale: 'en-GB',
      text: '2,150 kcal',
    },
    { rule: 'follows the locale grouping', kcal: 2150, locale: 'de-DE', text: '2.150 kcal' },
  ])('$rule', ({ kcal, locale, text }) => {
    expect(formatKcal(kcal, locale)).toBe(text)
  })
})

// Phase 30: the split bar's legend (decision 0068).
describe('formatPercent', () => {
  it('shows a whole percentage in the locale’s style', () => {
    expect(formatPercent(24, 'en-GB')).toBe('24%')
    expect(formatPercent(0, 'en-GB')).toBe('0%')
    expect(formatPercent(100, 'de-DE')).toBe('100\u00a0%')
  })
})

describe('formatProtein', () => {
  it('shows one decimal only when needed', () => {
    expect(formatProtein(142, 'en-GB')).toBe('142 g')
    expect(formatProtein(142.25, 'en-GB')).toBe('142.3 g')
  })
})

describe('formatWeight', () => {
  it.each([
    { rule: 'shows kilograms with one decimal', kg: 82.46, unit: 'kg', text: '82.5 kg' },
    { rule: 'converts to pounds for display only', kg: 82.5, unit: 'lb', text: '181.9 lb' },
    // Losses and gains of the same size round to the same number.
    { rule: 'rounds a gain half away from zero', kg: 0.25, unit: 'kg', text: '0.3 kg' },
    { rule: 'rounds a loss half away from zero', kg: -0.25, unit: 'kg', text: '-0.3 kg' },
    { rule: 'never shows a negative zero', kg: -0.01, unit: 'kg', text: '0 kg' },
  ] as const)('$rule', ({ kg, unit, text }) => {
    expect(formatWeight(kg, unit, 'en-GB')).toBe(text)
  })

  it('always ends in its unit', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 20, max: 400, noNaN: true }),
        fc.constantFrom('kg', 'lb'),
        (kg, unit) => {
          expect(formatWeight(kg, unit, 'en-GB').endsWith(` ${unit}`)).toBe(true)
        },
      ),
    )
  })
})

describe('formatAgo', () => {
  const minute = 60_000

  // Now for under a minute or a time in the future, then the largest whole unit.
  it.each([
    [0, 'now'],
    [59_000, 'now'],
    [-5 * minute, 'now'],
    [5 * minute, '5 minutes ago'],
    [2 * 60 * minute, '2 hours ago'],
    [26 * 60 * minute, 'yesterday'],
    [3 * 24 * 60 * minute, '3 days ago'],
  ])('shows %i ms ago as %s', (elapsed, text) => {
    expect(formatAgo(elapsed, 'en-GB')).toBe(text)
  })

  it('always formats, and never shows a larger number for a shorter time in the same unit', () => {
    fc.assert(
      fc.property(fc.integer({ min: -minute, max: 400 * 24 * 60 * minute }), (elapsed) => {
        const text = formatAgo(elapsed, 'en-GB')
        expect(text.length).toBeGreaterThan(0)
        const [count] = text.split(' ')
        const shorter = formatAgo(Math.max(0, elapsed - minute), 'en-GB').split(' ')
        if (text.endsWith(' ago') && shorter.at(-2) === text.split(' ').at(-2)) {
          expect(Number(shorter[0])).toBeLessThanOrEqual(Number(count))
        }
      }),
    )
  })
})

describe('formatAmount', () => {
  it('shows up to two decimals, grouped for the locale', () => {
    expect(formatAmount(40, 'en-US')).toBe('40')
    expect(formatAmount(1.5, 'en-US')).toBe('1.5')
    expect(formatAmount(0.333, 'en-US')).toBe('0.33')
    expect(formatAmount(1.5, 'de-DE')).toBe('1,5')
    expect(formatAmount(10_000, 'en-US')).toBe('10,000')
  })
})

describe('formatCount', () => {
  it('groups a whole count in the locale’s digits and separators', () => {
    expect(formatCount(1234, 'en-US')).toBe('1,234')
    expect(formatCount(1234, 'de-DE')).toBe('1.234')
    expect(formatCount(3, 'hi-IN-u-nu-deva')).toBe('३')
  })

  it('formats every count as its locale’s rendering of that whole number', () => {
    fc.assert(
      fc.property(fc.nat(), (value) => {
        expect(formatCount(value, 'en-US')).toBe(new Intl.NumberFormat('en-US').format(value))
      }),
    )
  })
})
