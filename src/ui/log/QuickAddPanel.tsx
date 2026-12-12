import { type FormEvent, useState } from 'react'

import type { QuickAdd } from '@/data/logPlate'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { SheetBack } from '../kit/Sheet'
import { FieldRow, TextField } from '../kit/TextField'
import { parseQuickAdd, type QuickAddField, type QuickAddValues } from './parse'

type Props = {
  onLog: (input: QuickAdd) => Promise<boolean>
  onBack: () => void
  onDone: () => void
}

const empty: QuickAddValues = { name: '', kcal: '', proteinG: '', carbsG: '', fatG: '' }

// Phase 16: a meal logged by its numbers, for one you won't log again. It isn't saved as a food.
export const QuickAddPanel = ({ onLog, onBack, onDone }: Props) => {
  const text = strings.log.quickAdd
  const [values, setValues] = useState<QuickAddValues>(empty)
  const [errors, setErrors] = useState<Partial<Record<QuickAddField, true>>>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const set = (field: QuickAddField) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseQuickAdd(values)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    setErrors({})
    setBusy(true)
    setFailed(false)
    const ok = await onLog(parsed.input).catch(() => false)
    setBusy(false)
    if (ok) onDone()
    else setFailed(true)
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
      <SheetBack label={strings.log.label.back} onBack={onBack} />
      <h3 className="font-semibold">{text.title}</h3>
      <p className="text-caption text-muted">{text.hint}</p>
      {failed && (
        <p role="alert" className="text-danger">
          {strings.log.picker.failed}
        </p>
      )}
      <TextField
        label={text.name}
        value={values.name}
        onChange={set('name')}
        error={errors.name ? text.errors.name : undefined}
        autoFocus
      />
      {/* Phase 33: kcal with protein and carbs with fat, side by side until large text. */}
      <FieldRow>
        <TextField
          inRow
          label={text.kcal}
          value={values.kcal}
          onChange={set('kcal')}
          inputMode="numeric"
          error={errors.kcal ? text.errors.kcal : undefined}
        />
        <TextField
          inRow
          label={text.protein}
          value={values.proteinG}
          onChange={set('proteinG')}
          inputMode="decimal"
          error={errors.proteinG ? text.errors.grams : undefined}
        />
      </FieldRow>
      <FieldRow>
        <TextField
          inRow
          label={text.carbs}
          hint={text.optional}
          value={values.carbsG}
          onChange={set('carbsG')}
          inputMode="decimal"
          error={errors.carbsG ? text.errors.grams : undefined}
        />
        <TextField
          inRow
          label={text.fat}
          hint={text.optional}
          value={values.fatG}
          onChange={set('fatG')}
          inputMode="decimal"
          error={errors.fatG ? text.errors.grams : undefined}
        />
      </FieldRow>
      <Button type="submit" disabled={busy} variant="primary">
        {text.log}
      </Button>
    </form>
  )
}
