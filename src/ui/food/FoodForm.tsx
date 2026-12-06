import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'

import type { FoodInput, FoodView } from '@/data/foods'
import { isMeasuredByWeight, weightPerServing } from '@/domain/portion'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { Choice, ChoiceGroup } from '../kit/ChoiceGroup'
import { FormActions } from '../kit/FormActions'
import { FieldRow, TextField } from '../kit/TextField'
import {
  editableNumber,
  type FoodField,
  type FoodFormValues,
  parseFoodForm,
  toNumber,
} from './forms'

const measuredByOptions: { unit: string; label: string }[] = [
  { unit: 'g', label: strings.foods.editor.byWeight },
  { unit: 'ml', label: strings.foods.editor.byVolume },
]

export const emptyFoodValues: FoodFormValues = {
  name: '',
  servingSize: '',
  servingUnit: '',
  kcal: '',
  proteinG: '',
  carbsG: '',
  fatG: '',
  barcode: '',
}

export const foodValues = (food: FoodView, locale: string): FoodFormValues => {
  const show = (value: number) => editableNumber(value, locale)
  return {
    name: food.name,
    servingSize: show(food.servingSize),
    servingUnit: food.servingUnit,
    kcal: show(food.kcal),
    proteinG: show(food.proteinG),
    // Not set on foods saved before carbs and fat existed: left empty to fill in.
    carbsG: food.carbsG === null ? '' : show(food.carbsG),
    fatG: food.fatG === null ? '' : show(food.fatG),
    barcode: food.barcode ?? '',
  }
}

type Props = {
  initial: FoodFormValues
  locale: string
  // The barcode the food has saved, which can be changed but not removed (decision 0025).
  savedBarcode: string | null
  // Shown under the serving fields, such as where the values came from.
  note?: ReactNode
  submitLabel?: string
  // Offers g or ml for the serving, for values Open Food Facts gives per 100 g or 100 ml but
  // sometimes labels g for a drink (phase 21). Only the unit changes, never the values.
  unitChoice?: boolean
  // Told of every edit, so a screen can keep what was typed when it swaps the form out.
  onValuesChange?: (values: FoodFormValues) => void
  onSave: (input: FoodInput) => Promise<boolean>
  // Keeps the save button in view on a screen with the tab bar; off in a sheet.
  stickyActions?: boolean
}

// The food fields, shared by the food editor and the picker's barcode flow.
export const FoodForm = ({
  initial,
  locale,
  savedBarcode,
  note,
  submitLabel,
  unitChoice = false,
  onValuesChange,
  onSave,
  stickyActions = false,
}: Props) => {
  const text = strings.foods.editor
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<FoodField, string>>>({})
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const unitGroup = useId()
  // Any spelling the amount step reads as a weight or volume, such as grams or litre.
  const chosenUnit = isMeasuredByWeight(values.servingUnit)
    ? weightPerServing(1, values.servingUnit)?.unit
    : undefined

  // After a rejected save, focus moves to the first field with an error.
  useEffect(() => {
    if (attempt === 0) return
    form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
  }, [attempt])

  const set = (key: FoodField) => (value: string) => {
    const next = { ...values, [key]: value }
    setValues(next)
    onValuesChange?.(next)
  }

  // The serving keeps its size in g or ml, so switching from 1 oz gives 28.35 ml, not 1 ml;
  // like the switch between g and ml itself, it reads a weight as the same volume.
  const chooseUnit = (unit: string) => {
    const size = toNumber(values.servingSize)
    const current = Number.isFinite(size) ? weightPerServing(size, values.servingUnit) : null
    const next = {
      ...values,
      servingUnit: unit,
      ...(current && isMeasuredByWeight(values.servingUnit)
        ? { servingSize: editableNumber(current.amount, locale) }
        : {}),
    }
    setValues(next)
    onValuesChange?.(next)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFailed(false)
    const parsed = parseFoodForm(values, savedBarcode)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      setAttempt((n) => n + 1)
      return
    }
    setErrors({})
    setSaving(true)
    const saved = await onSave(parsed.input).catch(() => false)
    setSaving(false)
    if (!saved) setFailed(true)
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField label={text.name} value={values.name} onChange={set('name')} error={errors.name} />
      <FieldRow>
        <TextField
          inRow
          label={text.servingSize}
          value={values.servingSize}
          onChange={set('servingSize')}
          inputMode="decimal"
          error={errors.servingSize}
        />
        <TextField
          inRow
          label={text.servingUnit}
          hint={text.servingUnitHint}
          value={values.servingUnit}
          onChange={set('servingUnit')}
          error={errors.servingUnit}
        />
      </FieldRow>
      {unitChoice && (
        <ChoiceGroup legend={text.measuredBy} hint={text.measuredByHint} inline>
          {measuredByOptions.map(({ unit, label }) => (
            <Choice
              key={unit}
              type="radio"
              name={unitGroup}
              value={unit}
              label={label}
              checked={chosenUnit === unit}
              onChange={() => chooseUnit(unit)}
            />
          ))}
        </ChoiceGroup>
      )}
      {note}
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-heading font-semibold">{text.perServing}</legend>
        <FieldRow>
          <TextField
            inRow
            label={text.kcal}
            value={values.kcal}
            onChange={set('kcal')}
            inputMode="numeric"
            error={errors.kcal}
          />
          <TextField
            inRow
            label={text.proteinG}
            value={values.proteinG}
            onChange={set('proteinG')}
            inputMode="decimal"
            error={errors.proteinG}
          />
        </FieldRow>
        <FieldRow>
          <TextField
            inRow
            label={text.carbsG}
            value={values.carbsG}
            onChange={set('carbsG')}
            inputMode="decimal"
            error={errors.carbsG}
          />
          <TextField
            inRow
            label={text.fatG}
            value={values.fatG}
            onChange={set('fatG')}
            inputMode="decimal"
            error={errors.fatG}
          />
        </FieldRow>
      </fieldset>
      <TextField
        label={text.barcode}
        hint={text.barcodeHint}
        value={values.barcode}
        onChange={set('barcode')}
        inputMode="numeric"
        error={errors.barcode}
      />
      <FormActions sticky={stickyActions}>
        {failed && (
          <p role="alert" className="text-danger">
            {text.saveFailed}
          </p>
        )}
        <Button type="submit" disabled={saving} variant="primary">
          {saving ? text.saving : (submitLabel ?? text.save)}
        </Button>
      </FormActions>
    </form>
  )
}
