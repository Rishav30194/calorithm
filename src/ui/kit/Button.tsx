import type { ComponentProps } from 'react'

// primary: the one main action in a place. secondary: other actions, outlined. quiet: text
// only, for actions beside content, such as Close or Change.
export type ButtonVariant = 'primary' | 'secondary' | 'quiet'
// The text color of a secondary or quiet button; a primary button keeps the accent's.
export type ButtonTone = 'default' | 'accent' | 'danger'

type Look = {
  variant?: ButtonVariant
  tone?: ButtonTone
  // Narrower padding, for buttons set in a grid or beside a field.
  compact?: boolean
}

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-accent font-semibold text-accent-text',
  secondary: 'border border-control font-medium',
  quiet: 'font-medium',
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
  { variant = 'secondary', tone = 'default', compact = false }: Look,
  extra?: string,
): string =>
  [
    'inline-flex min-h-11 items-center justify-center rounded-control disabled:opacity-60',
    paddingOf(variant, compact),
    variantClass[variant],
    variant === 'primary' ? '' : toneClass[tone],
    extra ?? '',
  ]
    .filter((part) => part !== '')
    .join(' ')

type ButtonProps = Look & Omit<ComponentProps<'button'>, 'type'> & { type?: 'button' | 'submit' }

export const Button = ({
  variant,
  tone,
  compact,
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
      },
      className,
    )}
  />
)

type ButtonLinkProps = Look & ComponentProps<'a'> & { href: string }

// A link that goes somewhere, drawn as a button.
export const ButtonLink = ({ variant, tone, compact, className, ...props }: ButtonLinkProps) => (
  <a
    {...props}
    className={buttonClass(
      {
        ...(variant && { variant }),
        ...(tone && { tone }),
        ...(compact !== undefined && { compact }),
      },
      className,
    )}
  />
)
