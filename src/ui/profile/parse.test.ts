import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import type { ProfileSettings } from '@/domain/profile'

import {
  missingBody,
  type ProfileFormValues,
  type ProfileSection,
  parseProfileForm,
  profileFormValues,
  profileSections,
  sectionValues,
  typedGoal,
} from './parse'

const today = '2026-11-21'

const metric: ProfileFormValues = {
  heightCm: '180',
  heightFeet: '',
  heightInches: '',
  birthDate: '1996-06-01',
  sex: 'male',
  activityLevel: 'moderate',
  goalDirection: 'lose',
  goalAmount: '0.5',
  targetWeight: '75',
  proteinGPerKg: '1.8',
  calorieFloorKcal: '1200',
  higherDays: 0,
  higherExtra: '',
}

const imperial: ProfileFormValues = {
  ...metric,
  heightCm: '',
  heightFeet: '5',
  heightInches: '10',
  goalAmount: '1',
  targetWeight: '165',
}

// Nothing shown, so every filled field counts as a change.
const blank: ProfileFormValues = {
  heightCm: '',
  heightFeet: '',
  heightInches: '',
  birthDate: '',
  sex: '',
  activityLevel: '',
  goalDirection: 'maintain',
  goalAmount: '',
  targetWeight: '',
  proteinGPerKg: '',
  calorieFloorKcal: '',
  higherDays: 0,
  higherExtra: '',
}

describe('parseProfileForm', () => {
  it('reads metric values into stored units', () => {
    expect(parseProfileForm(metric, blank, 'kg', today)).toEqual({
      ok: true,
      changes: {
        heightCm: 180,
        birthDate: '1996-06-01',
        sex: 'male',
        activityLevel: 'moderate',
        goalRateKgPerWeek: -0.5,
        targetWeightKg: 75,
        proteinGPerKg: 1.8,
        calorieFloorKcal: 1200,
      },
    })
  })

  it('reads feet, inches, and pounds a week into centimeters and kilograms', () => {
    expect(parseProfileForm(imperial, blank, 'lb', today)).toMatchObject({
      ok: true,
      // Hand-computed: 165 lb is 74.8427 kg.
      changes: { heightCm: 177.8, goalRateKgPerWeek: -0.45, targetWeightKg: 74.84 },
    })
    expect(parseProfileForm({ ...imperial, heightInches: '' }, blank, 'lb', today)).toMatchObject({
      changes: { heightCm: 152.4 },
    })
  })

  it('returns only the fields that differ from what was shown', () => {
    expect(parseProfileForm(metric, metric, 'kg', today)).toEqual({ ok: true, changes: {} })
    expect(parseProfileForm({ ...metric, calorieFloorKcal: '1500' }, metric, 'kg', today)).toEqual({
      ok: true,
      changes: { calorieFloorKcal: 1500 },
    })
    // Height is one change whichever of its fields moved.
    expect(parseProfileForm({ ...imperial, heightInches: '11' }, imperial, 'lb', today)).toEqual({
      ok: true,
      changes: { heightCm: 180.3 },
    })
  })

  it('leaves an untouched field alone, even one that wouldn’t parse as shown', () => {
    // A stored −0.02 kg a week shows as Lose with an amount of 0 lb.
    const shown = { ...imperial, goalAmount: '0' }
    expect(parseProfileForm({ ...shown, calorieFloorKcal: '1400' }, shown, 'lb', today)).toEqual({
      ok: true,
      changes: { calorieFloorKcal: 1400 },
    })
  })

  it('leaves empty body fields unset', () => {
    const empty = { ...metric, heightCm: '', birthDate: '', sex: '', activityLevel: '' } as const
    expect(parseProfileForm(empty, metric, 'kg', today)).toEqual({
      ok: true,
      changes: { heightCm: null, birthDate: null, sex: null, activityLevel: null },
    })
  })

  it('ignores the amount when maintaining', () => {
    expect(
      parseProfileForm(
        { ...metric, goalDirection: 'maintain', goalAmount: '' },
        metric,
        'kg',
        today,
      ),
    ).toEqual({ ok: true, changes: { goalRateKgPerWeek: 0, targetWeightKg: 75 } })
  })

  // Phase 18 (decision 0035).
  it('needs a weight with any changed goal, and saves both together', () => {
    expect(parseProfileForm({ ...metric, targetWeight: '' }, blank, 'kg', today)).toEqual({
      ok: false,
      errors: { targetWeight: true },
    })
    expect(parseProfileForm({ ...metric, targetWeight: '19' }, blank, 'kg', today)).toEqual({
      ok: false,
      errors: { targetWeight: true },
    })
    expect(parseProfileForm({ ...metric, targetWeight: '72' }, metric, 'kg', today)).toEqual({
      ok: true,
      changes: { goalRateKgPerWeek: -0.5, targetWeightKg: 72 },
    })
  })

  it('leaves a goal without a weight alone while it isn’t changed', () => {
    const older = { ...metric, targetWeight: '' }
    expect(parseProfileForm({ ...older, calorieFloorKcal: '1300' }, older, 'kg', today)).toEqual({
      ok: true,
      changes: { calorieFloorKcal: 1300 },
    })
  })

  it('refuses a goal weight behind the trend, and accepts any weight to keep', () => {
    expect(parseProfileForm(metric, blank, 'kg', today, 74)).toMatchObject({
      ok: false,
      errors: { targetWeightBehind: true },
    })
    expect(parseProfileForm(metric, blank, 'kg', today, 75)).toMatchObject({ ok: false })
    expect(parseProfileForm(metric, blank, 'kg', today, 80)).toMatchObject({ ok: true })
    const gain = { ...metric, goalDirection: 'gain' as const, targetWeight: '70' }
    expect(parseProfileForm(gain, blank, 'kg', today, 80)).toMatchObject({ ok: false })
    const keep = { ...metric, goalDirection: 'maintain' as const, targetWeight: '90' }
    expect(parseProfileForm(keep, blank, 'kg', today, 80)).toMatchObject({ ok: true })
  })

  it('rounds a height in centimeters to one decimal, as stored', () => {
    expect(parseProfileForm({ ...metric, heightCm: '180,25' }, metric, 'kg', today)).toEqual({
      ok: true,
      changes: { heightCm: 180.3 },
    })
  })

  it.each([
    ['height', { heightCm: '99' }, 'kg'],
    ['height', { heightCm: 'tall' }, 'kg'],
    ['height', { heightCm: '', heightFeet: '', heightInches: '10' }, 'lb'],
    ['height', { heightCm: '', heightFeet: '5', heightInches: '12' }, 'lb'],
    ['height', { heightCm: '', heightFeet: '5.5', heightInches: '' }, 'lb'],
    ['height', { heightCm: '', heightFeet: '9', heightInches: '' }, 'lb'],
    ['birthDate', { birthDate: '2026-11-22' }, 'kg'],
    ['birthDate', { birthDate: today }, 'kg'],
    ['birthDate', { birthDate: '1899-12-31' }, 'kg'],
    ['goalRate', { goalAmount: '' }, 'kg'],
    ['goalRate', { goalAmount: '0' }, 'kg'],
    ['goalRate', { goalAmount: '2.5' }, 'kg'],
    ['goalRate', { goalAmount: '4.5' }, 'lb'],
    // Rounds to 0 kg, which would save as keeping the weight.
    ['goalRate', { goalAmount: '0.01' }, 'lb'],
    ['calorieFloor', { calorieFloorKcal: '999' }, 'kg'],
    ['calorieFloor', { calorieFloorKcal: '1200.5' }, 'kg'],
    ['calorieFloor', { calorieFloorKcal: '' }, 'kg'],
    ['protein', { proteinGPerKg: '2.5' }, 'kg'],
  ] as const)('flags %s for %o in %s', (field, change, unit) => {
    const base = unit === 'kg' ? metric : imperial
    expect(parseProfileForm({ ...base, ...change }, base, unit, today)).toEqual({
      ok: false,
      errors: { [field]: true },
    })
  })
})

// Phase 27: each settings section saves only its own fields.
describe('sectionValues', () => {
  const settingsOf: Record<ProfileSection, readonly string[]> = {
    profile: ['heightCm', 'birthDate', 'sex', 'activityLevel'],
    goal: ['goalRateKgPerWeek', 'targetWeightKg', 'proteinGPerKg', 'calorieFloorKcal'],
    higherDays: ['calorieDays'],
  }
  const text = fc.oneof(fc.constant(''), fc.string({ maxLength: 6 }), fc.float().map(String))
  const values: fc.Arbitrary<ProfileFormValues> = fc.record({
    heightCm: text,
    heightFeet: text,
    heightInches: text,
    birthDate: fc.oneof(fc.constant(''), fc.constant('1990-04-12'), text),
    sex: fc.constantFrom('', 'female', 'male'),
    activityLevel: fc.constantFrom('', 'sedentary', 'light', 'moderate', 'active', 'very_active'),
    goalDirection: fc.constantFrom('lose', 'maintain', 'gain'),
    goalAmount: text,
    targetWeight: text,
    proteinGPerKg: fc.constantFrom('', '1.6', '1.8', '2'),
    calorieFloorKcal: text,
    higherDays: fc.integer({ min: 0, max: 127 }),
    higherExtra: text,
  })

  it('keeps another section’s fields as shown', () => {
    const typed = { ...metric, higherDays: 96, higherExtra: '300' }
    expect(sectionValues(typed, blank, 'higherDays')).toEqual({
      ...blank,
      higherDays: 96,
      higherExtra: '300',
    })
    expect(sectionValues({ ...blank, sex: 'female', higherDays: 3 }, blank, 'profile')).toEqual({
      ...blank,
      sex: 'female',
    })
  })

  it('never changes another section’s settings, whatever the form holds', () => {
    fc.assert(
      fc.property(
        values,
        values,
        fc.constantFrom<ProfileSection>(...profileSections),
        fc.constantFrom('kg' as const, 'lb' as const),
        (typed, shown, section, unit) => {
          const result = parseProfileForm(sectionValues(typed, shown, section), shown, unit, today)
          const changed = result.ok ? Object.keys(result.changes) : []
          for (const key of changed) expect(settingsOf[section]).toContain(key)
        },
      ),
    )
  })

  it('saves one section’s change alone', () => {
    const shown = { ...metric, higherDays: 96, higherExtra: '300' }
    const typed = { ...shown, heightCm: '181', calorieFloorKcal: '1500', higherExtra: '400' }
    expect(parseProfileForm(sectionValues(typed, shown, 'profile'), shown, 'kg', today)).toEqual({
      ok: true,
      changes: { heightCm: 181 },
    })
    expect(parseProfileForm(sectionValues(typed, shown, 'goal'), shown, 'kg', today)).toEqual({
      ok: true,
      changes: { calorieFloorKcal: 1500 },
    })
    expect(parseProfileForm(sectionValues(typed, shown, 'higherDays'), shown, 'kg', today)).toEqual(
      { ok: true, changes: { calorieDays: { days: 96, extraKcal: 400 } } },
    )
  })
})

describe('profileFormValues', () => {
  it('shows stored settings in the form, in the profile’s units', () => {
    const settings = {
      heightCm: 177.8,
      birthDate: '1996-06-01',
      sex: 'male',
      activityLevel: 'moderate',
      goalRateKgPerWeek: -0.45,
      proteinGPerKg: 1.8,
      calorieFloorKcal: 1200,
      calorieDays: null,
      targetWeightKg: 74.84,
    } as const
    expect(profileFormValues(settings, 'lb', 'en-US')).toEqual({
      ...imperial,
      heightCm: '177.8',
      heightFeet: '5',
      heightInches: '10',
    })
    expect(profileFormValues(settings, 'kg', 'de-DE')).toMatchObject({
      heightCm: '177,8',
      goalDirection: 'lose',
      goalAmount: '0,45',
      targetWeight: '74,84',
    })
  })

  it('round-trips through the parser', () => {
    const settings = {
      heightCm: 165.5,
      birthDate: null,
      sex: null,
      activityLevel: 'light',
      goalRateKgPerWeek: 0,
      proteinGPerKg: 2.1,
      calorieFloorKcal: 1500,
      calorieDays: null,
      targetWeightKg: null,
    } as const
    expect(
      parseProfileForm(profileFormValues(settings, 'kg', 'en-US'), blank, 'kg', today),
    ).toEqual({
      ok: true,
      changes: {
        heightCm: 165.5,
        activityLevel: 'light',
        proteinGPerKg: 2.1,
        calorieFloorKcal: 1500,
      },
    })
  })
})

// Phase 19 (decision 0033): weekdays as a mask, Monday as bit 0, and a whole-kcal extra.
describe('higher-calorie days', () => {
  it('reads the chosen days and the extra', () => {
    expect(
      parseProfileForm({ ...metric, higherDays: 96, higherExtra: '400' }, metric, 'kg', today),
    ).toEqual({ ok: true, changes: { calorieDays: { days: 96, extraKcal: 400 } } })
  })

  it('saves no days with no extra, whatever the extra field holds', () => {
    const shown = { ...metric, higherDays: 96, higherExtra: '400' }
    expect(parseProfileForm({ ...shown, higherDays: 0 }, shown, 'kg', today)).toEqual({
      ok: true,
      changes: { calorieDays: { days: 0, extraKcal: 0 } },
    })
  })

  it.each(['', '0', '400.5', '5001', 'lots'])(
    'refuses an extra of %j with days chosen',
    (higherExtra) => {
      expect(
        parseProfileForm({ ...metric, higherDays: 96, higherExtra }, metric, 'kg', today),
      ).toEqual({ ok: false, errors: { calorieDays: true } })
    },
  )

  it('shows the stored setting, and none when not set', () => {
    const settings = {
      heightCm: null,
      birthDate: null,
      sex: null,
      activityLevel: null,
      goalRateKgPerWeek: 0,
      proteinGPerKg: 1.8,
      calorieFloorKcal: 1200,
      targetWeightKg: null,
    }
    expect(
      profileFormValues({ ...settings, calorieDays: { days: 96, extraKcal: 400 } }, 'kg', 'en-GB'),
    ).toMatchObject({ higherDays: 96, higherExtra: '400' })
    expect(profileFormValues({ ...settings, calorieDays: null }, 'kg', 'en-GB')).toMatchObject({
      higherDays: 0,
      higherExtra: '',
    })
  })
})

describe('typedGoal', () => {
  it('reads a complete goal in stored units', () => {
    expect(typedGoal(metric, 'kg')).toEqual({ goalRateKgPerWeek: -0.5, targetWeightKg: 75 })
    expect(typedGoal({ ...metric, goalDirection: 'maintain' }, 'kg')).toEqual({
      goalRateKgPerWeek: 0,
      targetWeightKg: 75,
    })
  })

  it('is null while the amount or the weight is missing or out of range', () => {
    expect(typedGoal({ ...metric, targetWeight: '' }, 'kg')).toBeNull()
    expect(typedGoal({ ...metric, goalAmount: '' }, 'kg')).toBeNull()
    expect(typedGoal({ ...metric, goalAmount: '3' }, 'kg')).toBeNull()
    expect(typedGoal({ ...metric, targetWeight: '500' }, 'kg')).toBeNull()
  })
})

describe('missingBody', () => {
  const complete: ProfileSettings = {
    heightCm: 180,
    birthDate: '1996-06-01',
    sex: 'male',
    activityLevel: 'moderate',
    goalRateKgPerWeek: -0.5,
    proteinGPerKg: 1.8,
    calorieFloorKcal: 1200,
    calorieDays: null,
    targetWeightKg: null,
  }

  it('finds nothing missing in a complete profile', () => {
    expect(missingBody(complete)).toBeNull()
  })

  it('marks each field the first estimate needs and lacks', () => {
    expect(
      missingBody({ ...complete, heightCm: null, birthDate: null, sex: null, activityLevel: null }),
    ).toEqual({ height: true, birthDate: true, sex: true, activity: true })
    expect(missingBody({ ...complete, sex: null })).toEqual({ sex: true })
  })

  it('is null exactly when every body field is set', () => {
    fc.assert(
      fc.property(
        fc.option(fc.constant(170), { nil: null }),
        fc.option(fc.constant('1990-01-01'), { nil: null }),
        fc.option(fc.constant<'female'>('female'), { nil: null }),
        fc.option(fc.constant<'light'>('light'), { nil: null }),
        (heightCm, birthDate, sex, activityLevel) => {
          const settings = { ...complete, heightCm, birthDate, sex, activityLevel }
          const all =
            heightCm !== null && birthDate !== null && sex !== null && activityLevel !== null
          expect(missingBody(settings) === null).toBe(all)
        },
      ),
    )
  })
})
