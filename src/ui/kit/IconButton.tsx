import type { MouseEvent, ReactNode, Ref } from 'react'

type Props = {
  // The button's accessible name; the icon itself is hidden from screen readers.
  label: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
  disabled?: boolean
  // Disabled but still focusable, for a button that turns off as it's used, such as a
  // stepper's − at its end: a disabled button would drop the keyboard's focus to the page.
  keepFocus?: boolean
  // outlined: the default. tonal: filled with the accent tint and drawn in the accent, for
  // the one action a card leads with, such as a meal's + (decision 0076). plain: the accent
  // alone, as the header's IconLink, for a screen's header action that opens a sheet.
  look?: 'outlined' | 'tonal' | 'plain'
  ref?: Ref<HTMLButtonElement>
}

const lookClass = {
  outlined: 'border border-control',
  tonal: 'bg-accent-tint text-accent',
  plain: 'text-accent',
} as const

// A round 44-pixel button holding one icon.
export const IconButton = ({
  label,
  onClick,
  children,
  disabled = false,
  keepFocus = false,
  look = 'outlined',
  ref,
}: Props) => {
  const soft = disabled && keepFocus
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={soft ? undefined : onClick}
      disabled={disabled && !keepFocus}
      aria-disabled={soft ? true : undefined}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full ${lookClass[look]} disabled:opacity-60 aria-disabled:opacity-60`}
    >
      {children}
    </button>
  )
}

// A 44-pixel link holding one icon, in the accent color like the header's back chevron.
export const IconLink = ({
  label,
  href,
  children,
}: {
  // The link's accessible name; the icon itself is hidden from screen readers.
  label: string
  href: string
  children: ReactNode
}) => (
  <a
    href={href}
    aria-label={label}
    className="flex size-11 shrink-0 items-center justify-center rounded-control text-accent"
  >
    {children}
  </a>
)
