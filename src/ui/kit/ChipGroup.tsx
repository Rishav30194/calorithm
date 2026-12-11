import { useId } from 'react'

// One chip's name in three widths: the full name, which screen readers always get, the short
// name, and one letter for large text.
type Chip = {
  readonly name: string
  readonly short: string
  readonly letter: string
  readonly checked: boolean
  readonly disabled?: boolean
}

type Props = {
  legend: string
  hint?: string | undefined
  chips: readonly Chip[]
  // The index of the chip tapped.
  onToggle: (index: number) => void
}

// Toggles under one legend, drawn as chips with the "on" ones filled, laid out for the seven
// days of a week. Each chip is a real checkbox with role="switch", hidden visually as in
// SwitchRow, so it's read as "Saturday, on". The visible name follows the week strip
// (decision 0061): full where the row is wide, short by default, and one letter at large
// text, where seven short names don't fit inside their borders. Chips are at least 44 pixels
// wide with a 2-pixel gap, fixed rather than in rem, so seven fit in one row from 320 pixels.
// The page's padding grows with the text, so at the largest sizes the row is narrower than
// that, and the chips wrap as four and three, wide enough for short names again, rather than
// overflow or leave one alone on a row.
export const ChipGroup = ({ legend, hint, chips, onToggle }: Props) => {
  const hintId = `${useId()}-hint`
  return (
    <fieldset className="flex flex-col gap-1" aria-describedby={hint ? hintId : undefined}>
      <legend className="mb-1 font-medium">{legend}</legend>
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
      <div className="@container mt-1">
        <div className="grid grid-cols-7 gap-[2px] @max-[320px]:grid-cols-4">
          {chips.map((chip, index) => (
            <label
              key={chip.name}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-control border text-caption has-disabled:cursor-default has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                chip.checked
                  ? 'border-accent bg-accent font-semibold text-accent-text'
                  : 'border-control font-medium'
              }`}
            >
              <input
                type="checkbox"
                // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox's checked state is its aria-checked; ARIA in HTML says not to repeat it
                role="switch"
                checked={chip.checked}
                disabled={chip.disabled}
                onChange={() => onToggle(index)}
                className="sr-only"
              />
              {/* 42 pixels and the 1-pixel border on each side make 44. */}
              <span className="min-w-[42px] text-center">
                <span aria-hidden="true" className="hidden @min-[36rem]:inline">
                  {chip.name}
                </span>
                <span
                  aria-hidden="true"
                  className="@min-[36rem]:hidden @min-[320px]:@max-[18rem]:hidden"
                >
                  {chip.short}
                </span>
                <span aria-hidden="true" className="hidden @min-[320px]:@max-[18rem]:inline">
                  {chip.letter}
                </span>
                <span className="sr-only">{chip.name}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  )
}
