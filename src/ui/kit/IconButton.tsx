import type { MouseEvent, ReactNode } from 'react'

type Props = {
  // The button's accessible name; the icon itself is hidden from screen readers.
  label: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
  disabled?: boolean
}

// A round, outlined, 44-pixel button holding one icon.
export const IconButton = ({ label, onClick, children, disabled = false }: Props) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-control disabled:opacity-60"
  >
    {children}
  </button>
)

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
