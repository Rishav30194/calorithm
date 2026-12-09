import { type ReactNode, useId } from 'react'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | undefined
  // For a field whose error is shown elsewhere, such as one message for several fields.
  invalid?: boolean
  describedBy?: string | undefined
  hint?: string | undefined
  inputMode?: 'text' | 'decimal' | 'numeric'
  // A search box is the kit's SearchField.
  type?: 'text' | 'date'
  min?: string
  max?: string
  autoFocus?: boolean
  // A text area this many rows tall, for text such as a pasted nutrition label.
  rows?: number
  disabled?: boolean
  // Set inside a FieldRow, whose fields share their rows so the inputs line up.
  inRow?: boolean
}

// A labelled input whose hint and error are announced with it. Text is 16 pixels so iPhone
// doesn't zoom, and the field is at least 44 pixels tall.
export const TextField = ({
  label,
  value,
  onChange,
  error,
  invalid = false,
  describedBy: externalDescription,
  hint,
  inputMode = 'text',
  type = 'text',
  min,
  max,
  autoFocus = false,
  rows,
  disabled = false,
  inRow = false,
}: Props) => {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null, externalDescription ?? null]
    .filter(Boolean)
    .join(' ')
  return (
    // In a row, the field keeps its own small gaps when the row stacks with wider ones.
    <div
      className={
        inRow ? 'row-span-4 grid min-w-0 grid-rows-subgrid gap-y-1' : 'flex flex-col gap-1'
      }
    >
      <label htmlFor={id} className={inRow ? 'row-start-1 self-end font-medium' : 'font-medium'}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="row-start-2 text-caption text-muted">
          {hint}
        </p>
      )}
      {rows !== undefined ? (
        <textarea
          id={id}
          rows={rows}
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error || invalid ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="row-start-3 rounded-control border border-control bg-bg px-3 py-2 text-body disabled:opacity-60 aria-[invalid=true]:border-danger"
        />
      ) : (
        <input
          id={id}
          type={type}
          min={min}
          max={max}
          inputMode={inputMode}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error || invalid ? true : undefined}
          aria-describedby={describedBy || undefined}
          // biome-ignore lint/a11y/noAutofocus: only fields in a dialog the user just opened, such as the picker's search or an amount
          autoFocus={autoFocus}
          className="row-start-3 min-h-11 min-w-0 rounded-control border border-control bg-bg px-3 text-body aria-[invalid=true]:border-danger"
        />
      )}
      {error && (
        <p id={errorId} className="row-start-4 text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

// Fields that belong together, side by side, such as a serving's size and unit. Pass each
// TextField `inRow`: they share label, hint, input, and error rows, so the inputs line up when
// one label or hint wraps and the other doesn't. At large text they stack (decision 0061).
export const FieldRow = ({ children }: { children: ReactNode }) => (
  <div className="@container">
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 @max-[16rem]:grid-cols-1 @max-[16rem]:gap-y-4">
      {children}
    </div>
  </div>
)
