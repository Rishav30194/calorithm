import type { ReactNode } from 'react'

type Props = {
  title: string
  level: 2 | 3
  // Secondary text beside the title, such as a meal's totals.
  detail?: ReactNode
}

// A section's heading, with its detail on the same line where it fits.
export const SectionHeader = ({ title, level, detail }: Props) => {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <div className="flex items-baseline justify-between gap-2">
      <Heading className="text-heading font-semibold">{title}</Heading>
      {detail !== undefined && <span className="text-caption text-muted">{detail}</span>}
    </div>
  )
}
