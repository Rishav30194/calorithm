import type { ProfileView } from '@/data/profileHooks'
import { higherWeekdays } from '@/domain/calorieDays'
import { formatAmount, formatCount, formatWeight } from '@/domain/format'
import { feetAndInchesFromCm, goalRateFromKg, type ProfileSettings } from '@/domain/profile'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'

export type SettingsValues = { profile: string; goal: string; higherDays: string; units: string }

// More named days than this read as a count, so the value stays short.
const MAX_NAMED_DAYS = 3

const height = (cm: number, unit: WeightUnit, locale: string): string => {
  const text = strings.settings.values
  if (unit === 'kg') return text.heightCm(formatCount(cm, locale))
  const { feet, inches } = feetAndInchesFromCm(cm)
  return text.heightFeet(formatCount(feet, locale), formatCount(inches, locale))
}

const profile = (
  { heightCm, birthDate, sex, activityLevel }: ProfileSettings,
  unit: WeightUnit,
  locale: string,
) => {
  const text = strings.settings.values
  // The first check-in needs every field, so a missing one is what the row says.
  if (heightCm === null || birthDate === null || sex === null || activityLevel === null) {
    return text.incomplete
  }
  return text.profile(height(heightCm, unit, locale), text.activity[activityLevel])
}

const goal = (settings: ProfileSettings, unit: WeightUnit, locale: string): string => {
  const text = strings.settings.values
  const { direction, amount } = goalRateFromKg(settings.goalRateKgPerWeek, unit)
  // Pounds round to one decimal, as entered, which turns a rate under 0.05 lb into 0; two
  // decimals of the stored rate keep it from reading as no change.
  const exact = amount === 0 ? fromKg(Math.abs(settings.goalRateKgPerWeek), unit) : amount
  const shown = `${formatAmount(exact, locale)} ${unit}`
  switch (direction) {
    case 'lose':
      return text.lose(shown)
    case 'gain':
      return text.gain(shown)
    case 'maintain':
      return settings.targetWeightKg === null
        ? text.keepUnset
        : text.keep(formatWeight(settings.targetWeightKg, unit, locale))
  }
}

const higherDays = ({ calorieDays }: ProfileSettings, locale: string): string => {
  const text = strings.settings.values
  const weekdays = higherWeekdays(calorieDays?.days ?? 0)
  if (weekdays.length === 0) return text.off
  if (weekdays.length > MAX_NAMED_DAYS) return text.dayCount(formatCount(weekdays.length, locale))
  // Both count Monday as 0.
  const short = weekdayNames(locale, 'short')
  const names = weekdays.map((weekday) => short[weekday] ?? '')
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names)
}

// Each Your plan and Units row's value on the Settings list (decision 0087), from this
// device's copy of the profile.
export const settingsValues = (
  { settings, unit }: ProfileView,
  locale: string,
): SettingsValues => ({
  profile: profile(settings, unit, locale),
  goal: goal(settings, unit, locale),
  higherDays: higherDays(settings, locale),
  units: strings.settings.values.units[unit],
})
