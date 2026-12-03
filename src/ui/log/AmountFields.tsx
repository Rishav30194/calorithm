import { useId, useState } from 'react'
import type { Units } from '@/data/profile'
import { formatAmount } from '@/domain/format'
import type { Nutrients } from '@/domain/nutrition'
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
import { strings } from '@/strings'

import { editableNumber, toNumber } from '../food/forms'
import { macroText } from '../macros'
import { TextField } from '../TextField'
import { parseServings } from './parse'

type Props = {
  // One serving's weight; null for a recipe or a piece, which have servings only.
  portion: Portion | null
  perServing: Nutrients
  initialServings: number
  locale: string
  // Picks the unit the amount starts in: g or ml, or oz or fl oz for imperial (decision 0043).
  units: Units
  // Shown on the field typed last, which is the one that didn't parse.
  error: string | undefined
  // The servings typed or worked out from the amount; null while they don't parse.
  onChange: (servings: number | null) => void
}

// Servings, and for a food with a weight its amount in grams or ml, kept in step as either is
// typed, with what the entry will come to.
export const AmountFields = ({
  portion,
  perServing,
  initialServings,
  locale,
  units,
  error,
  onChange,
}: Props) => {
  const text = strings.log.amount
  const show = (value: number) => editableNumber(value, locale)
  const [servingsText, setServingsText] = useState(() => show(initialServings))
  const choices = portion ? amountUnitsFor(portion.unit) : null
  const [unit, setUnit] = useState<AmountUnit | null>(() =>
    choices ? choices[units === 'imperial' ? 1 : 0] : null,
  )
  const [amountText, setAmountText] = useState(() =>
    portion && unit ? show(amountInUnit(initialServings, portion, unit)) : '',
  )
  const unitName = useId()
  const [servings, setServings] = useState<number | null>(initialServings)
  const [typedAmount, setTypedAmount] = useState(portion !== null)

  const report = (value: number | null) => {
    setServings(value)
    onChange(value)
  }

  // The other field follows; while this one doesn't parse, the other is cleared rather than
  // left showing a value that no longer matches.
  const typeServings = (value: string) => {
    setServingsText(value)
    setTypedAmount(false)
    const parsed = parseServings(value)
    report(parsed)
    if (portion && unit) {
      setAmountText(parsed === null ? '' : show(amountInUnit(parsed, portion, unit)))
    }
  }

  const typeAmount = (value: string) => {
    setAmountText(value)
    const amount = toNumber(value)
    const parsed =
      portion && unit && Number.isFinite(amount) && amount > 0
        ? parseServings(show(servingsForAmountIn(amount, portion, unit)))
        : null
    setTypedAmount(true)
    report(parsed)
    setServingsText(parsed === null ? '' : show(parsed))
  }

  // The servings stay as they are. A typed amount converts itself, since the servings are
  // rounded; otherwise the amount comes from the servings. With neither, the amount clears
  // and any error moves to the servings.
  const chooseUnit = (next: AmountUnit) => {
    if (!portion || !unit) return
    const typed = toNumber(amountText)
    if (typedAmount && servings !== null && Number.isFinite(typed)) {
      setAmountText(show(convertAmount(typed, unit, next)))
    } else if (servings !== null) {
      setAmountText(show(amountInUnit(servings, portion, next)))
    } else {
      setAmountText('')
      setTypedAmount(false)
    }
    setUnit(next)
  }

  return (
    <div className="flex flex-col gap-3">
      {choices && (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-medium">{text.unit}</legend>
          <div className="flex gap-6">
            {choices.map((choice) => (
              <label key={choice} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name={unitName}
                  value={choice}
                  checked={unit === choice}
                  onChange={() => chooseUnit(choice)}
                  className="size-5 accent-accent"
                />
                {text.units[choice]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {portion && unit && (
        <TextField
          label={text.amount(text.units[unit])}
          value={amountText}
          onChange={typeAmount}
          inputMode="decimal"
          error={typedAmount ? error : undefined}
          autoFocus
        />
      )}
      <TextField
        label={text.servings}
        hint={
          portion && unit
            ? text.perServing(
                text.weight(formatAmount(portionInUnit(portion, unit), locale), text.units[unit]),
              )
            : undefined
        }
        value={servingsText}
        onChange={typeServings}
        inputMode="decimal"
        error={typedAmount ? undefined : error}
      />
      {servings !== null && (
        <p role="status" className="text-muted">
          {text.preview(macroText(scaleNutrients(perServing, servings), locale))}
        </p>
      )}
    </div>
  )
}
