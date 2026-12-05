import type { ReactNode } from 'react'

// label: the option's text, or markup with a shorter visible text than its spoken name.
type Option<Value extends string> = { readonly value: Value; readonly label: ReactNode }

type Props<Value extends string> = {
  // Names the group for screen readers; not shown.
  legend: string
  // The radios' shared name, unique on the page.
  name: string
  options: readonly Option<Value>[]
  value: Value
  onChange: (value: Value) => void
  // Layout only, such as the grid of the weight ranges. Keep flex-wrap (or a grid that
  // wraps) so the options move to another row at large text rather than overflow.
  className?: string
}

// A choice of one among a few, drawn as joined buttons. Underneath it's a radio group, so
// arrow keys move between options and screen readers announce the choice.
export const SegmentedControl = <Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  className = 'flex flex-wrap items-center gap-2',
}: Props<Value>) => (
  <fieldset className={className}>
    <legend className="sr-only">{legend}</legend>
    {options.map((option) => (
      <label
        key={option.value}
        className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-control border px-3 text-caption font-medium has-focus-visible:outline-2 ${
          value === option.value
            ? 'border-accent bg-accent font-semibold text-accent-text'
            : 'border-control'
        }`}
      >
        <input
          type="radio"
          name={name}
          value={option.value}
          checked={value === option.value}
          onChange={() => onChange(option.value)}
          className="sr-only"
        />
        {option.label}
      </label>
    ))}
  </fieldset>
)
