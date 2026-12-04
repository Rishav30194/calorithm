import { formatGrams, formatKcal, formatProtein } from '@/domain/format'
import type { Nutrients } from '@/domain/nutrition'
import { strings } from '@/strings'

// Grams of carbs or fat, or null when not set. A total over nothing at all has carbs and fat
// not set (decision 0025), so `empty` shows them as 0 g instead.
const gramsOrUnset = (value: number | null, locale: string, empty: boolean): string | null =>
  value === null ? (empty ? formatGrams(0, locale) : null) : formatGrams(value, locale)

// kcal, protein, carbs, and fat as one line of text.
export const macroText = (nutrients: Nutrients, locale: string, empty = false): string =>
  strings.macros(
    formatKcal(nutrients.kcal, locale),
    formatProtein(nutrients.proteinG, locale),
    gramsOrUnset(nutrients.carbsG, locale, empty),
    gramsOrUnset(nutrients.fatG, locale, empty),
  )

// Carbs and fat alone, as the day summary shows them under kcal and protein.
export const carbsAndFatText = (nutrients: Nutrients, locale: string, empty = false): string =>
  strings.log.summary.carbsAndFat(
    gramsOrUnset(nutrients.carbsG, locale, empty),
    gramsOrUnset(nutrients.fatG, locale, empty),
  )
