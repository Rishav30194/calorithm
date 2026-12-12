import type { CatalogFood } from '@/data/catalog/search'
import type { Nutrients, Source } from '@/domain/nutrition'
import { isMeasuredByWeight, type Portion, weightPerServing } from '@/domain/portion'

export type Row = {
  key: string
  // A built-in item has no source until it's copied into your foods.
  pick: { source: Source; servings: number } | { builtIn: CatalogFood }
  name: string
  detail: string
  // One serving's size and unit, to word an amount as the log does; null for a recipe.
  serving: { size: number; unit: string } | null
  recipe: boolean
  // A food measured by weight opens the amount step instead of logging at once (phase 14).
  weighed: Weighed | null
  // One serving's weight, when it has one (a "bowl (40 g)" too), so the plate can change the
  // amount in grams or ml, as the entry dialog does.
  portion: Portion | null
  // One serving's values, to refuse servings past what an entry holds before logging, and to
  // total the plate; null only for a quick pick whose food isn't loaded.
  perServing: Nutrients | null
}

// An item on the plate: the row it came from and the servings chosen.
export type PlateEntry = { id: number; row: Row; servings: number }

export type Weighed = { portion: Portion; perServing: Nutrients }

export const noNutrients: Nutrients = { kcal: 0, proteinG: 0, carbsG: null, fatG: null }

export const weighedOf = (servingSize: number, servingUnit: string, perServing: Nutrients) => {
  if (!isMeasuredByWeight(servingUnit)) return null
  const portion = weightPerServing(servingSize, servingUnit)
  return portion ? { portion, perServing } : null
}

export const servingsOf = (row: Row): number => ('builtIn' in row.pick ? 1 : row.pick.servings)
