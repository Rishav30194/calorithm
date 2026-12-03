import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  // section: a named region (pass a label); div: a plain block; p: a block of text; dl: a
  // list of terms and values.
  as?: 'div' | 'section' | 'p' | 'dl'
  label?: string
  // Layout only, such as flex and gap.
  className?: string
}

// A block set apart on the surface color, with the card radius and padding.
export const Card = ({ children, as: Tag = 'div', label, className }: Props) => (
  <Tag
    aria-label={label}
    className={['rounded-card bg-surface p-3', className].filter(Boolean).join(' ')}
  >
    {children}
  </Tag>
)
