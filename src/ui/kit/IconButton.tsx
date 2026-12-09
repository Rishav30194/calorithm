import type { MouseEvent, ReactNode } from 'react'

type Props = {
  // The button's accessible name; the icon itself is hidden from screen readers.
  label: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
  disabled?: boolean
  // Disabled but still focusable, for a button that turns off as it's used, such as a
  // stepper's − at its end: a disabled button would drop the keyboard's focus to the page.
  keepFocus?: boolean
}

// A round, outlined, 44-pixel button holding one icon.
export const IconButton = ({
  label,
  onClick,
  children,
  disabled = false,
  keepFocus = false,
}: Props) => {
  const soft = disabled && keepFocus
  return (
    <button
      type="button"
      aria-label={label}
      onClick={soft ? undefined : onClick}
      disabled={disabled && !keepFocus}
      aria-disabled={soft ? true : undefined}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-control disabled:opacity-60 aria-disabled:opacity-60"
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
