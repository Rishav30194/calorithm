import type { ReactNode } from 'react'

type Props = {
  // The always-shown line that opens and closes it.
  summary: ReactNode
  // caption: a quiet line inside a card, such as the day's share of energy (decision 0068).
  size?: 'body' | 'caption'
  children: ReactNode
}

const summaryClass: Record<NonNullable<Props['size']>, string> = {
  body: 'font-medium',
  caption: 'text-caption text-muted',
}

// Detail most people skip, such as how a number was worked out, behind a line that opens it.
export const Disclosure = ({ summary, size = 'body', children }: Props) => (
  <details>
    <summary className={`min-h-11 cursor-pointer py-2.5 ${summaryClass[size]}`}>{summary}</summary>
    {children}
  </details>
)
