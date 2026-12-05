import { useId, useState } from 'react'
import type { Units } from '@/data/profile'
import { formatAmount, formatKcal, formatProtein } from '@/domain/format'
import type { DailyTargets, Nutrients } from '@/domain/nutrition'
import { scaleNutrients } from '@/domain/nutrition'
import {
  type AmountUnit,
  amountInUnit,
  amountUnitsFor,
  convertAmount,
  type Portion,
  portionInUnit,
  servingsForAmountIn,
} from '@/domain/portion'
import { leftOf } from '@/domain/targets'
import { strings } from '@/strings'

import { editableNumber, toNumber } from '../food/forms'
import { SegmentedControl } from '../kit/SegmentedControl'
import { TextField } from '../kit/TextField'
import { carbsAndFatText } from '../macros'
import { parseServings } from './parse'

// Today's targets, and what's eaten without the entry being sized, for the preview of what's
// left after it; null or left out on a day without targets.
export type Budget = { eaten: DailyTargets; targets: DailyTargets }

// The budget for changing an entry already in the day's total: its own amount comes off. An
// entry no longer on the day, as after a sync removed it, isn't in the total to take off.
export const budgetWithout = (
  budget: Budget | null,
  entry: DailyTargets | undefined,
): Budget | null =>
  budget && entry
    ? {
        targets: budget.targets,
        eaten: {
          kcal: budget.eaten.kcal - entry.kcal,
          proteinG: budget.eaten.proteinG - entry.proteinG,
        },
      }
    : budget

type Unit = 'servings' | AmountUnit

type Props = {
  // One serving's weight; null for a recipe or a piece, which have servings only.
  portion: Portion | null
  // Measured by weight or volume, so it starts in that amount as its log row shows it;
  // otherwise it starts in servings, as a counted food's row does.
  measured: boolean
  perServing: Nutrients
  initialServings: number
  locale: string
  // Picks g or ml, or oz or fl oz for imperial (decision 0043).
  units: Units
  error: string | undefined
  budget?: Budget | null | undefined
  // The servings typed or worked out from the amount; null while they don't parse.
  onChange: (servings: number | null) => void
}

// One amount field, with the unit chosen beside it (decision 0050), and a preview of what the
// entry comes to.
export const AmountFields = ({
  portion,
  measured,
  perServing,
  initialServings,
  locale,
  units,
  error,
  budget,
  onChange,
}: Props) => {
  const text = strings.log.amount
  const show = (value: number) => editableNumber(value, locale)
  const weights = portion ? amountUnitsFor(portion.unit) : null
  // The weight unit the Units setting picks, for the amount and the hint.
  const preferred = weights ? weights[units === 'imperial' ? 1 : 0] : null
  const [unit, setUnit] = useState<Unit>(() => (measured && preferred ? preferred : 'servings'))
  const [value, setValue] = useState(() =>
    portion && unit !== 'servings'
      ? show(amountInUnit(initialServings, portion, unit))
      : show(initialServings),
  )
  const [servings, setServings] = useState<number | null>(initialServings)
  const name = useId()
  const hintId = useId()
  const errorId = useId()

  // Servings as typed, or the servings an amount comes to, rounded as servings are stored.
  const servingsIn = (typed: string, from: Unit): number | null => {
    if (from === 'servings' || !portion) return parseServings(typed)
    const amount = toNumber(typed)
    return Number.isFinite(amount) && amount > 0
      ? parseServings(show(servingsForAmountIn(amount, portion, from)))
      : null
  }

  const report = (next: number | null) => {
    setServings(next)
    onChange(next)
  }

  const type = (typed: string) => {
    setValue(typed)
    report(servingsIn(typed, unit))
  }

  // Between weights the typed amount converts itself, since the servings are rounded; to or
  // from servings it comes from the servings. What doesn't parse stays as typed and still
  // reports nothing, so a number refused in one unit isn't taken in another until retyped.
  const choose = (next: Unit) => {
    if (!portion || next === unit) return
    if (servings !== null) {
      if (next === 'servings') setValue(show(servings))
      else if (unit === 'servings') setValue(show(amountInUnit(servings, portion, next)))
      else setValue(show(convertAmount(toNumber(value), unit, next)))
    }
    setUnit(next)
  }

  const hintUnit = unit === 'servings' ? preferred : unit
  const hint =
    portion && hintUnit
      ? text.perServing(
          text.weight(formatAmount(portionInUnit(portion, hintUnit), locale), text.units[hintUnit]),
        )
      : null

  return (
    <div className="flex flex-col gap-3">
      {/* Ends level, so the unit choice stays beside the input when a narrow label wraps; the
          error and hint go under the row for the same reason. At large text the unit choice
          wraps under the input (decision 0061). */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-24">
          <TextField
            label={unit === 'servings' ? text.servings : text.amount(text.units[unit])}
            value={value}
            onChange={type}
            inputMode="decimal"
            invalid={error !== undefined}
            describedBy={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')}
            // Only with an amount to type: a recipe's entry opened to remove it shouldn't bring
            // up the phone's keyboard.
            autoFocus={portion !== null}
          />
        </div>
        {weights && (
          <SegmentedControl
            legend={text.unit}
            name={name}
            options={[
              { value: 'servings', label: text.servingsUnit },
              ...weights.map((weight) => ({ value: weight, label: text.units[weight] })),
            ]}
            value={unit}
            onChange={choose}
            className="flex flex-wrap items-center gap-1"
          />
        )}
      </div>
      {error && (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
      {servings !== null && (
        <Preview
          nutrients={scaleNutrients(perServing, servings)}
          budget={budget ?? null}
          locale={locale}
        />
      )}
    </div>
  )
}

// What the entry comes to: kcal and protein first, then carbs and fat, then on a day with
// targets what's left of them after it.
const Preview = ({
  nutrients,
  budget,
  locale,
}: {
  nutrients: Nutrients
  budget: Budget | null
  locale: string
}) => {
  const text = strings.log.amount
  const kcal = budget && leftOf(budget.eaten.kcal + nutrients.kcal, budget.targets.kcal, 0)
  const protein =
    budget && leftOf(budget.eaten.proteinG + nutrients.proteinG, budget.targets.proteinG, 1)
  return (
    <div role="status" className="flex flex-col gap-1">
      <p className="text-heading font-semibold">
        {strings.log.kcalAndProtein(
          formatKcal(nutrients.kcal, locale),
          formatProtein(nutrients.proteinG, locale),
        )}
      </p>
      <p className="text-caption text-muted">{carbsAndFatText(nutrients, locale)}</p>
      {kcal && protein && (
        <p className="text-caption">
          {text.leftAfter(
            (kcal.over ? strings.log.summary.kcalOver : strings.log.summary.kcalLeft)(
              formatKcal(kcal.amount, locale),
            ),
            (protein.over ? text.proteinOver : text.proteinLeft)(
              formatProtein(protein.amount, locale),
            ),
          )}
        </p>
      )}
    </div>
  )
}
