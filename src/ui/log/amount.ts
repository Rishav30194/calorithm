import type { Units } from '@/data/profile'
import { formatAmount } from '@/domain/format'
import { entryAmount } from '@/domain/portion'
import { strings } from '@/strings'

// The amount in the food's own unit (phase 25): "80 g", "3 × piece", or "1 serving". The log's
// rows and the picker's rows (phase 26) word it the same way. `serving` is null for recipes,
// quick adds, and entries logged before phase 14.
export const amountText = (
  servings: number,
  serving: { size: number; unit: string } | null,
  units: Units,
  locale: string,
): string => {
  const shown = entryAmount(servings, serving, units === 'imperial')
  switch (shown.kind) {
    case 'measured':
      return strings.log.amount.weight(
        formatAmount(shown.amount, locale),
        strings.log.amount.units[shown.unit],
      )
    case 'count':
      return strings.log.count(
        formatAmount(shown.servings, locale),
        shown.size === null ? null : formatAmount(shown.size, locale),
        shown.unit,
      )
    case 'servings':
      return strings.log.servings(formatAmount(shown.servings, locale), shown.servings === 1)
  }
}
