import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  // section: a named region (pass a label); aside: a named note beside the screen's content;
  // div: a plain block; p: a block of text; dl: a list of terms and values.
  as?: 'div' | 'section' | 'aside' | 'p' | 'dl'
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

type HeaderProps = {
  title: string
  level: 2 | 3
  // A line under the title, such as a meal's totals.
  detail?: ReactNode
  // Buttons at the end of the row, such as a menu and an add button.
  actions?: ReactNode
}

// A card's heading, with its detail under it and its actions at the end of the row. At large
// text the actions wrap under the heading rather than squeeze it (decision 0061).
export const CardHeader = ({ title, level, detail, actions }: HeaderProps) => {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <div className="flex min-w-0 flex-1 basis-40 flex-col">
        <Heading className="text-heading font-semibold">{title}</Heading>
        {detail !== undefined && <p className="text-caption text-muted">{detail}</p>}
      </div>
      {actions}
    </div>
  )
}
