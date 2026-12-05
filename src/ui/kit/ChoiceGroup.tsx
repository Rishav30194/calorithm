import { type ReactNode, useId } from 'react'

type GroupProps = {
  legend: string
  hint?: string | undefined
  error?: string | undefined
  // Choice rows; `inline` sets them side by side, for two or three short ones.
  children: ReactNode
  inline?: boolean
}

// Radios or checkboxes under one legend, laid out as TextField is: legend, hint, choices,
// error.
export const ChoiceGroup = ({ legend, hint, error, children, inline = false }: GroupProps) => {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  return (
    <fieldset className="flex flex-col gap-1" aria-describedby={describedBy || undefined}>
      <legend className="mb-1 font-medium">{legend}</legend>
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
      <div className={inline ? 'flex flex-wrap gap-x-6' : 'flex flex-col'}>{children}</div>
      {error && (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}

type ChoiceProps = {
  type: 'radio' | 'checkbox'
  label: ReactNode
  checked: boolean
  onChange: () => void
  // Radios in one group share a name.
  name?: string
  value?: string
  disabled?: boolean
}

// One radio or checkbox with its label, at least 44 pixels tall.
export const Choice = ({ type, label, checked, onChange, name, value, disabled }: ChoiceProps) => (
  <label className="flex min-h-11 items-center gap-3">
    <input
      type={type}
      name={name}
      value={value}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-5 shrink-0 accent-accent"
    />
    {label}
  </label>
)
