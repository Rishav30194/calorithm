import { formatAmount, formatKcal, formatProtein } from '@/domain/format'
import type { Nutrients } from '@/domain/nutrition'
import { strings } from '@/strings'

// An amount, then its kcal and protein, as the picker's rows word it (phase 26).
const rowDetail = (amount: string, nutrients: Nutrients, locale: string) =>
  strings.log.picker.rowDetail(
    amount,
    strings.log.kcalAndProtein(
      formatKcal(nutrients.kcal, locale),
      formatProtein(nutrients.proteinG, locale),
    ),
  )

// A food's row in a list (phase 27): its serving as saved, then that serving's kcal and
// protein. Carbs and fat stay in the editor.
export const foodRowDetail = (
  food: Nutrients & { servingSize: number; servingUnit: string },
  locale: string,
): string =>
  rowDetail(
    strings.foods.serving(formatAmount(food.servingSize, locale), food.servingUnit),
    food,
    locale,
  )

// A recipe's row in a list: one serving, as the picker offers it.
export const recipeRowDetail = (perServing: Nutrients, locale: string): string =>
  rowDetail(strings.log.servings(formatAmount(1, locale), true), perServing, locale)
