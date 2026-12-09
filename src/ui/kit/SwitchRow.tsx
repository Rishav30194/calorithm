import { type ReactNode, useId } from 'react'

type Props = {
  title: string
  // A line under the title, read as the switch's description.
  detail?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

// A row with a switch at its end; a tap anywhere on the row turns it on or off. In a list,
// wrap it in an <li>. The switch is a real checkbox with role="switch", hidden visually, so
// the keyboard and screen readers work as for any checkbox; the drawn switch beside it shows
// its state and focus (decision 0073). Off is an outlined track with a muted knob, as a
// filled track color would be under 3 to 1 against the page.
export const SwitchRow = ({ title, detail, checked, onChange, disabled = false }: Props) => {
  const id = useId()
  const titleId = `${id}-title`
  const detailId = `${id}-detail`
  return (
    <label className="group/switch flex min-h-14 cursor-pointer items-center gap-3 py-2 has-disabled:cursor-default has-disabled:opacity-60">
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={titleId} className="font-medium">
          {title}
        </span>
        {detail !== undefined && (
          <span id={detailId} className="text-caption text-muted">
            {detail}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox's checked state is its aria-checked; ARIA in HTML says not to repeat it
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        // The label around the row would name it with the detail too; the detail describes it.
        aria-labelledby={titleId}
        aria-describedby={detail !== undefined ? detailId : undefined}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className="flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-control p-0.5 group-has-checked/switch:border-accent group-has-checked/switch:bg-accent group-has-focus-visible/switch:outline-2 group-has-focus-visible/switch:outline-offset-2 group-has-focus-visible/switch:outline-accent"
      >
        <span className="size-5 rounded-full bg-muted group-has-checked/switch:translate-x-5 group-has-checked/switch:bg-accent-text motion-safe:transition-transform" />
      </span>
    </label>
  )
}
