import { useId } from 'react'

import { addDays } from '@/domain/dates'
import { activityLevels } from '@/domain/maintenance'
import { EARLIEST_BIRTH_DATE } from '@/domain/profile'
import { strings } from '@/strings'

import { Choice, ChoiceGroup } from '../kit/ChoiceGroup'
import { FieldRow, TextField } from '../kit/TextField'
import { SectionActions, type SectionProps, useSectionForm } from './useSectionForm'

// The Profile section: what the check-in's first estimate reads. The parent remounts it with a
// `key` when the unit changes, since typed text means something else in another unit.
export const ProfileForm = (props: SectionProps) => {
  const text = strings.profile
  const { unit, today } = props
  const heightErrorId = useId()
  const { values, set, errors, status, submit } = useSectionForm({ ...props, section: 'profile' })

  const heightError = errors.height
    ? unit === 'kg'
      ? text.errors.heightCm
      : text.errors.heightImperial
    : undefined

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
      <p className="text-muted">{text.intro}</p>
      {unit === 'kg' ? (
        <TextField
          label={text.heightCm}
          value={values.heightCm}
          onChange={(value) => set('heightCm', value)}
          inputMode="decimal"
          error={heightError}
        />
      ) : (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-medium">{text.height}</legend>
          <FieldRow>
            <TextField
              label={text.feet}
              value={values.heightFeet}
              onChange={(value) => set('heightFeet', value)}
              inputMode="numeric"
              invalid={heightError !== undefined}
              describedBy={heightError ? heightErrorId : undefined}
              inRow
            />
            <TextField
              label={text.inches}
              value={values.heightInches}
              onChange={(value) => set('heightInches', value)}
              inputMode="numeric"
              invalid={heightError !== undefined}
              describedBy={heightError ? heightErrorId : undefined}
              inRow
            />
          </FieldRow>
          {heightError && (
            <p id={heightErrorId} className="text-caption text-danger">
              {heightError}
            </p>
          )}
        </fieldset>
      )}

      <TextField
        label={text.birthDate}
        type="date"
        min={EARLIEST_BIRTH_DATE}
        max={addDays(today, -1)}
        value={values.birthDate}
        onChange={(value) => set('birthDate', value)}
        error={errors.birthDate ? text.errors.birthDate : undefined}
      />

      <ChoiceGroup legend={text.sex} hint={text.sexHint} inline>
        {(['female', 'male'] as const).map((sex) => (
          <Choice
            key={sex}
            type="radio"
            name="sex"
            value={sex}
            label={text[sex]}
            checked={values.sex === sex}
            onChange={() => set('sex', sex)}
          />
        ))}
      </ChoiceGroup>

      <ChoiceGroup legend={text.activity}>
        {activityLevels.map((level) => (
          <Choice
            key={level}
            type="radio"
            name="activity"
            value={level}
            label={text.activityLevels[level]}
            checked={values.activityLevel === level}
            onChange={() => set('activityLevel', level)}
          />
        ))}
      </ChoiceGroup>

      <SectionActions status={status} />
    </form>
  )
}
