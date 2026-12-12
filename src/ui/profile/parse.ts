import { z } from 'zod/mini'

import { profileSettings } from '@/data/profile'
import type { CalorieDays } from '@/domain/calorieDays'
import { goalAhead } from '@/domain/goal'
import type { ActivityLevel, Sex } from '@/domain/maintenance'
import { roundTo } from '@/domain/nutrition'
import {
  cmFromFeetAndInches,
  feetAndInchesFromCm,
  type GoalDirection,
  goalRateFromKg,
  goalRateToKg,
  type ProfileField,
  type ProfileSettings,
  profileErrors,
} from '@/domain/profile'
import { fromKg, toKg, type WeightUnit } from '@/domain/weight'

import { editableNumber, toNumber } from '../food/forms'

// The form's fields as typed. Metric shows height in centimeters; imperial in feet and inches.
export type ProfileFormValues = {
  heightCm: string
  heightFeet: string
  heightInches: string
  birthDate: string
  sex: Sex | ''
  activityLevel: ActivityLevel | ''
  goalDirection: GoalDirection
  goalAmount: string
  // The goal weight for losing or gaining, or the weight to keep (decision 0035).
  targetWeight: string
  proteinGPerKg: string
  calorieFloorKcal: string
  // Higher-calorie days (decision 0033): the chosen weekdays as a mask, Monday as bit 0.
  higherDays: number
  higherExtra: string
}

// Settings shows the profile as three sections, each saving only its own fields (phase 27).
export const profileSections = ['profile', 'goal', 'higherDays'] as const

export type ProfileSection = (typeof profileSections)[number]

const sectionFields: Record<ProfileSection, readonly (keyof ProfileFormValues)[]> = {
  profile: ['heightCm', 'heightFeet', 'heightInches', 'birthDate', 'sex', 'activityLevel'],
  goal: ['goalDirection', 'goalAmount', 'targetWeight', 'proteinGPerKg', 'calorieFloorKcal'],
  higherDays: ['higherDays', 'higherExtra'],
}

// The section's fields as typed, and every other field as shown, so parsing the result can
// change nothing outside the section.
export const sectionValues = (
  values: ProfileFormValues,
  shown: ProfileFormValues,
  section: ProfileSection,
): ProfileFormValues => {
  const scoped = { ...shown }
  for (const field of sectionFields[section]) Object.assign(scoped, { [field]: values[field] })
  return scoped
}

// Whether the section's fields differ from `from`, such as what the form showed when opened.
export const sectionChanged = (
  values: ProfileFormValues,
  from: ProfileFormValues,
  section: ProfileSection,
): boolean => sectionFields[section].some((field) => values[field] !== from[field])

export type ProfileFormErrors = Partial<
  Record<
    | 'height'
    | 'birthDate'
    | 'goalRate'
    | 'targetWeight'
    | 'targetWeightBehind'
    | 'protein'
    | 'calorieFloor'
    // A new floor that leaves the saved higher-calorie days' extra too large.
    | 'calorieFloorDays'
    | 'calorieDays'
    // Not chosen where the setup asks for every body field.
    | 'sex'
    | 'activity',
    true
  >
>

// The body fields the first estimate needs and the profile lacks; null when none is missing.
// The setup asks for all of them, since the first check-in can't be worked out without them.
export const missingBody = (settings: ProfileSettings): ProfileFormErrors | null => {
  const errors: ProfileFormErrors = {}
  if (settings.heightCm === null) errors.height = true
  if (settings.birthDate === null) errors.birthDate = true
  if (settings.sex === null) errors.sex = true
  if (settings.activityLevel === null) errors.activity = true
  return Object.keys(errors).length > 0 ? errors : null
}

export type ProfileFormResult =
  | { ok: true; changes: Partial<ProfileSettings> }
  | { ok: false; errors: ProfileFormErrors }

const wholeNumber = z.int()
const inchesInFoot = z.int().check(z.gte(0), z.lte(11))
const centimeters = z.number()
const amount = z.number().check(z.positive())
const protein = z.number()

// The parsed number, or NaN, which every range check refuses.
const parsed = (schema: z.ZodMiniType<number>, value: number): number => {
  const result = schema.safeParse(value)
  return result.success ? result.data : Number.NaN
}

// Null for an empty height.
const parseHeight = (values: ProfileFormValues, unit: WeightUnit): number | null => {
  if (unit === 'kg') {
    if (values.heightCm.trim() === '') return null
    const cm = parsed(centimeters, toNumber(values.heightCm))
    return Number.isNaN(cm) ? cm : roundTo(cm, 1)
  }
  const feetText = values.heightFeet.trim()
  const inchesText = values.heightInches.trim()
  if (feetText === '' && inchesText === '') return null
  const feet = parsed(wholeNumber, toNumber(feetText))
  const inches = inchesText === '' ? 0 : parsed(inchesInFoot, toNumber(inchesText))
  return Number.isNaN(feet) || Number.isNaN(inches) ? Number.NaN : cmFromFeetAndInches(feet, inches)
}

const parseGoalRate = (values: ProfileFormValues, unit: WeightUnit): number => {
  if (values.goalDirection === 'maintain') return 0
  const value = parsed(amount, toNumber(values.goalAmount))
  if (Number.isNaN(value)) return value
  const kg = goalRateToKg(values.goalDirection, value, unit)
  // An amount too small to store would save as keeping the weight.
  return kg === 0 ? Number.NaN : kg
}

// Required with any goal; NaN fails the profile's range check.
const parseTargetWeight = (values: ProfileFormValues, unit: WeightUnit): number => {
  const value = parsed(amount, toNumber(values.targetWeight))
  return Number.isNaN(value) ? value : roundTo(toKg(value, unit), 2)
}

const goalFields = ['goalDirection', 'goalAmount', 'targetWeight'] as const

// The goal as typed, in stored units, for the form's preview; null while either part is
// incomplete or out of range.
export const typedGoal = (
  values: ProfileFormValues,
  unit: WeightUnit,
): { goalRateKgPerWeek: number; targetWeightKg: number } | null => {
  const goalRateKgPerWeek = parseGoalRate(values, unit)
  const targetWeightKg = parseTargetWeight(values, unit)
  const errors = profileErrors(
    { ...profileSettings(null), goalRateKgPerWeek, targetWeightKg },
    '9999-12-31',
  )
  return errors.length === 0 && !Number.isNaN(targetWeightKg)
    ? { goalRateKgPerWeek, targetWeightKg }
    : null
}

// No days chosen saves no extra. With days chosen the extra must be at least 1 kcal; NaN fails
// the profile's range check.
const parseCalorieDays = (values: ProfileFormValues): CalorieDays => {
  if (values.higherDays === 0) return { days: 0, extraKcal: 0 }
  const extra = parsed(wholeNumber, toNumber(values.higherExtra))
  return { days: values.higherDays, extraKcal: extra >= 1 ? extra : Number.NaN }
}

const changed = (
  values: ProfileFormValues,
  shown: ProfileFormValues,
  fields: readonly (keyof ProfileFormValues)[],
): boolean => fields.some((field) => values[field] !== shown[field])

const errorFor: Record<ProfileField, keyof ProfileFormErrors | null> = {
  heightCm: 'height',
  birthDate: 'birthDate',
  goalRateKgPerWeek: 'goalRate',
  proteinGPerKg: 'protein',
  calorieFloorKcal: 'calorieFloor',
  calorieDays: 'calorieDays',
  targetWeightKg: 'targetWeight',
  // Sex and activity come from fixed choices.
  sex: null,
  activityLevel: null,
}

// Reads the fields that differ from what was shown into stored units. Untouched fields are
// left out, so the save keeps their stored values exactly, including ones that display
// rounded. The range checks are the profile table's, from profileErrors.
const changedSettings = (
  values: ProfileFormValues,
  shown: ProfileFormValues,
  unit: WeightUnit,
): Partial<ProfileSettings> => {
  const changes: Partial<ProfileSettings> = {}
  const heightFields =
    unit === 'kg' ? (['heightCm'] as const) : (['heightFeet', 'heightInches'] as const)
  if (changed(values, shown, heightFields)) changes.heightCm = parseHeight(values, unit)
  if (changed(values, shown, ['birthDate'])) {
    changes.birthDate = values.birthDate.trim() || null
  }
  if (changed(values, shown, ['sex'])) changes.sex = values.sex || null
  if (changed(values, shown, ['activityLevel']))
    changes.activityLevel = values.activityLevel || null
  // The rate and the weight are saved together, so one can't be checked against a stale other.
  if (changed(values, shown, goalFields)) {
    changes.goalRateKgPerWeek = parseGoalRate(values, unit)
    changes.targetWeightKg = parseTargetWeight(values, unit)
  }
  if (changed(values, shown, ['proteinGPerKg'])) {
    changes.proteinGPerKg = parsed(protein, Number(values.proteinGPerKg || Number.NaN))
  }
  if (changed(values, shown, ['calorieFloorKcal'])) {
    changes.calorieFloorKcal = parsed(wholeNumber, toNumber(values.calorieFloorKcal))
  }
  if (changed(values, shown, ['higherDays', 'higherExtra'])) {
    changes.calorieDays = parseCalorieDays(values)
  }
  return changes
}

// `trendWeightKg` is today's trend; a goal weight must lie ahead of it (decision 0035).
export const parseProfileForm = (
  values: ProfileFormValues,
  shown: ProfileFormValues,
  unit: WeightUnit,
  today: string,
  trendWeightKg: number | null = null,
): ProfileFormResult => {
  const changes = changedSettings(values, shown, unit)

  // Each check covers one field, so defaults fill the rest without hiding a change's error.
  const errors: ProfileFormErrors = {}
  for (const field of profileErrors({ ...profileSettings(null), ...changes }, today)) {
    const error = errorFor[field]
    if (field in changes && error !== null) errors[error] = true
  }
  const { goalRateKgPerWeek: rate, targetWeightKg: target } = changes
  if (
    trendWeightKg !== null &&
    rate !== undefined &&
    typeof target === 'number' &&
    !errors.goalRate &&
    !errors.targetWeight &&
    !goalAhead(trendWeightKg, rate, target)
  ) {
    errors.targetWeightBehind = true
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, changes }
}

// Kilograms show with two decimals and pounds with one, as entered.
export const targetWeightText = (kg: number, unit: WeightUnit, locale: string): string =>
  editableNumber(roundTo(fromKg(kg, unit), unit === 'kg' ? 2 : 1), locale)

// Stored settings as form text, in the profile's units and the locale's decimal mark.
export const profileFormValues = (
  settings: ProfileSettings,
  unit: WeightUnit,
  locale: string,
): ProfileFormValues => {
  const height = settings.heightCm === null ? null : feetAndInchesFromCm(settings.heightCm)
  const goal = goalRateFromKg(settings.goalRateKgPerWeek, unit)
  return {
    heightCm: settings.heightCm === null ? '' : editableNumber(settings.heightCm, locale),
    heightFeet: height === null ? '' : String(height.feet),
    heightInches: height === null ? '' : String(height.inches),
    birthDate: settings.birthDate ?? '',
    sex: settings.sex ?? '',
    activityLevel: settings.activityLevel ?? '',
    goalDirection: goal.direction,
    goalAmount: goal.direction === 'maintain' ? '' : editableNumber(goal.amount, locale),
    targetWeight:
      settings.targetWeightKg === null
        ? ''
        : targetWeightText(settings.targetWeightKg, unit, locale),
    proteinGPerKg: String(settings.proteinGPerKg),
    calorieFloorKcal: String(settings.calorieFloorKcal),
    higherDays: settings.calorieDays?.days ?? 0,
    higherExtra:
      settings.calorieDays && settings.calorieDays.days !== 0
        ? String(settings.calorieDays.extraKcal)
        : '',
  }
}
