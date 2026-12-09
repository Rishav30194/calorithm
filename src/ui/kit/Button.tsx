import type { ComponentProps, ReactNode } from 'react'

// primary: the one main action in a place. secondary: other actions, outlined. quiet: text
// only, for actions beside content, such as Close or Change. danger: the confirming step of
// an action that can't be undone, such as removing entries or deleting the account.
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger'
// The text color of a secondary or quiet button; primary and danger keep their own.
export type ButtonTone = 'default' | 'accent' | 'danger'

type Look = {
  variant?: ButtonVariant
  tone?: ButtonTone
  // Narrower padding, for buttons set in a grid or beside a field.
  compact?: boolean
  // Fully rounded, for a small action set apart from a screen's buttons, such as the log's
  // Today (decision 0074).
  pill?: boolean
}

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-accent font-semibold text-accent-text',
  secondary: 'border border-control font-medium',
  quiet: 'font-medium',
  danger: 'bg-danger font-semibold text-accent-text',
}

const toneClass: Record<ButtonTone, string> = {
  default: '',
  accent: 'text-accent',
  danger: 'text-danger',
}

const paddingOf = (variant: ButtonVariant, compact: boolean): string => {
  if (variant === 'quiet') return 'px-2'
  return compact ? 'px-3' : 'px-4'
}

// The classes for a button's look, at least 44 pixels tall; `extra` adds layout only, such
// as flex-1 or self-start.
export const buttonClass = (
  { variant = 'secondary', tone = 'default', compact = false, pill = false }: Look,
  extra?: string,
): string =>
  [
    'inline-flex min-h-11 items-center justify-center disabled:opacity-60',
    pill ? 'rounded-full' : 'rounded-control',
    paddingOf(variant, compact),
    variantClass[variant],
    variant === 'primary' || variant === 'danger' ? '' : toneClass[tone],
    extra ?? '',
  ]
    .filter((part) => part !== '')
    .join(' ')

type ButtonProps = Look & Omit<ComponentProps<'button'>, 'type'> & { type?: 'button' | 'submit' }

export const Button = ({
  variant,
  tone,
  compact,
  pill,
  className,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button
    {...props}
    type={type}
    className={buttonClass(
      {
        ...(variant && { variant }),
        ...(tone && { tone }),
        ...(compact !== undefined && { compact }),
        ...(pill !== undefined && { pill }),
      },
      className,
    )}
  />
)

type ButtonLinkProps = Look & ComponentProps<'a'> & { href: string }

// A link that goes somewhere, drawn as a button.
export const ButtonLink = ({
  variant,
  tone,
  compact,
  pill,
  className,
  ...props
}: ButtonLinkProps) => (
  <a
    {...props}
    className={buttonClass(
      {
        ...(variant && { variant }),
        ...(tone && { tone }),
        ...(compact !== undefined && { compact }),
        ...(pill !== undefined && { pill }),
      },
      className,
    )}
  />
)

type TileProps = {
  // The full name; it must contain the caption, so speech control finds it by what it shows
  // (WCAG 2.5.3).
  label: string
  caption: string
  icon: ReactNode
  onClick: () => void
}

// An icon over a short caption, for a row of equal choices such as the picker's sources.
export const TileButton = ({ label, caption, icon, onClick }: TileProps) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-control border border-control px-1 py-2 text-small font-medium"
  >
    {icon}
    <span>{caption}</span>
  </button>
)
