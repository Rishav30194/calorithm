import { describe, expect, it } from 'vitest'

import type { ProfileSettings } from '@/domain/profile'
import { strings } from '@/strings'

import { settingsValues } from './summary'

const values = strings.settings.values

const empty: ProfileSettings = {
  heightCm: null,
  birthDate: null,
  sex: null,
  activityLevel: null,
  goalRateKgPerWeek: 0,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
  calorieDays: null,
  targetWeightKg: null,
}

const complete: ProfileSettings = {
  ...empty,
  heightCm: 180.3,
  birthDate: '1990-04-12',
  sex: 'male',
  activityLevel: 'moderate',
}

// Phase 36 (decision 0087): each Your plan and Units row's value on the Settings list.
describe('settingsValues', () => {
  it('gives the height and activity of a complete profile', () => {
    expect(settingsValues({ settings: complete, unit: 'kg' }, 'en-US').profile).toBe(
      '180 cm, Moderate',
    )
  })

  // 180.3 cm is 71 inches: 5 ft 11 in.
  it('gives the height in feet and inches with pounds', () => {
    expect(settingsValues({ settings: complete, unit: 'lb' }, 'en-US').profile).toBe(
      '5 ft 11 in, Moderate',
    )
  })

  it.each(['heightCm', 'birthDate', 'sex', 'activityLevel'] as const)(
    'says the profile is incomplete without %s',
    (field) => {
      const settings = { ...complete, [field]: null }
      expect(settingsValues({ settings, unit: 'kg' }, 'en-US').profile).toBe(values.incomplete)
    },
  )

  it.each([
    [-0.5, 'kg', 'Lose 0.5 kg a week'],
    [-0.25, 'kg', 'Lose 0.25 kg a week'],
    [0.25, 'kg', 'Gain 0.25 kg a week'],
    // 0.45 kg is 0.99 lb, shown with one decimal as entered.
    [-0.45, 'lb', 'Lose 1 lb a week'],
    // 0.02 kg is 0.04 lb, which one decimal would show as 0.
    [-0.02, 'lb', 'Lose 0.04 lb a week'],
  ] as const)('gives a goal rate of %d kg a week in %s', (rate, unit, shown) => {
    const settings = { ...complete, goalRateKgPerWeek: rate, targetWeightKg: 70 }
    expect(settingsValues({ settings, unit }, 'en-US').goal).toBe(shown)
  })

  it('gives the weight to keep, or only the goal before one is set', () => {
    const keeping = { ...complete, targetWeightKg: 80 }
    expect(settingsValues({ settings: keeping, unit: 'kg' }, 'en-US').goal).toBe('Keep 80 kg')
    expect(settingsValues({ settings: keeping, unit: 'lb' }, 'en-US').goal).toBe('Keep 176.4 lb')
    expect(settingsValues({ settings: complete, unit: 'kg' }, 'en-US').goal).toBe('Keep')
  })

  // Bit 0 is Monday, so 96 is Saturday and Sunday.
  it.each([
    [null, values.off],
    [{ days: 0, extraKcal: 0 }, values.off],
    [{ days: 32, extraKcal: 300 }, 'Sat'],
    [{ days: 96, extraKcal: 300 }, 'Sat and Sun'],
    [{ days: 112, extraKcal: 300 }, 'Fri, Sat, and Sun'],
    [{ days: 15, extraKcal: 200 }, '4 days'],
  ])('gives the higher-calorie days %o as %s', (calorieDays, shown) => {
    const settings = { ...complete, calorieDays }
    expect(settingsValues({ settings, unit: 'kg' }, 'en-US').higherDays).toBe(shown)
  })

  it('gives the unit', () => {
    expect(settingsValues({ settings: complete, unit: 'kg' }, 'en-US').units).toBe('kg')
    expect(settingsValues({ settings: complete, unit: 'lb' }, 'en-US').units).toBe('lb')
  })
})
