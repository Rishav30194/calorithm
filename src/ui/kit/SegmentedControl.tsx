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
  // Placement in the parent, such as growing to fill a row.
  className?: string
  // The track's own layout, for many options, such as the weight ranges' grid. It must move
  // segments to another row at large text rather than overflow (decision 0061). Without it,
  // the segments share the track's width equally and wrap onto more rows when they don't fit.
  layout?: string
}

// A choice of one among a few, drawn as one outlined track with equal segments and the
// selected one filled as a pill (decision 0070). Underneath it's a radio group, so arrow keys
// move between options and screen readers announce the choice.
export const SegmentedControl = <Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  className = '',
  layout,
}: Props<Value>) => {
  const custom = layout !== undefined && layout !== ''
  return (
    // The fieldset keeps the browser's minimum, its widest segment, so a row can't squeeze it.
    <fieldset className={className}>
      <legend className="sr-only">{legend}</legend>
      <div
        className={`gap-0.5 rounded-control border border-control p-0.5 ${custom ? layout : 'flex flex-wrap'}`}
      >
        {options.map((option) => {
          const selected = value === option.value
          return (
            <label
              key={option.value}
              // Segments share the track's width equally (basis 0, the same growth). With no
              // fixed minimum, each is at least its text's width, and the text at least 4rem,
              // so the track wraps a segment to another row once they don't fit, as at large
              // text, where 4rem grows too. A grid's cells take the 44-pixel minimum instead.
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-segment px-3 text-caption has-focus-visible:outline-2 ${
                custom ? 'min-w-11' : 'grow basis-0'
              } ${selected ? 'bg-accent font-semibold text-accent-text' : 'font-medium'}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className={custom ? undefined : 'min-w-16 text-center'}>{option.label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
