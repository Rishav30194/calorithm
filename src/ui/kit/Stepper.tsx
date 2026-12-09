import { useId } from 'react'

import { IconButton } from './IconButton'
import { MinusIcon, PlusIcon } from './icons'

type Step = {
  // The button's name, such as "Fewer servings".
  label: string
  onClick: () => void
  // At the end of the range the screen allows.
  disabled?: boolean
}

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  // The screen works out each step, such as half a serving or a gram step for the unit.
  decrement: Step
  increment: Step
  hint?: string | undefined
  error?: string | undefined
  // Focus on the field when it first shows, such as the picker's amount step.
  autoFocus?: boolean
}

// A decimal field between − and + buttons, laid out as TextField is: label, hint, the row,
// error (decision 0073). Each step changes the field's value; screen readers hear it on the
// field, not on every tap. At large text, where the field would be too narrow for its value,
// it takes a row of its own with − and + under it (decision 0061).
export const Stepper = ({
  label,
  value,
  onChange,
  decrement,
  increment,
  hint,
  error,
  autoFocus = false,
}: Props) => {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  return (
    <div className="@container flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 @max-[16rem]:grid-cols-2">
        <IconButton
          label={decrement.label}
          onClick={() => decrement.onClick()}
          disabled={decrement.disabled ?? false}
          keepFocus
        >
          <MinusIcon />
        </IconButton>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={value}
          // biome-ignore lint/a11y/noAutofocus: only a field in a dialog the user just opened, such as the picker's amount
          autoFocus={autoFocus}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="min-h-11 w-full min-w-0 rounded-control border border-control bg-bg px-3 text-center text-body aria-[invalid=true]:border-danger @max-[16rem]:order-first @max-[16rem]:col-span-2"
        />
        {/* At large text + sits at the end of its row, under the field's right edge. */}
        <span className="flex justify-end">
          <IconButton
            label={increment.label}
            onClick={() => increment.onClick()}
            disabled={increment.disabled ?? false}
            keepFocus
          >
            <PlusIcon />
          </IconButton>
        </span>
      </div>
      {error && (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
