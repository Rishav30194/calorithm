import type { ReactNode } from 'react'

import { ChevronRightIcon } from './icons'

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
// A chevron that turns down when open replaces the native triangle (decision 0072). It turns
// only with its own details element, so an open disclosure around it can't turn it.
export const Disclosure = ({ summary, size = 'body', children }: Props) => (
  <details>
    <summary
      className={`flex min-h-11 cursor-pointer list-none items-center gap-1 py-2.5 [&::-webkit-details-marker]:hidden ${summaryClass[size]}`}
    >
      <span className="motion-safe:transition-transform [details[open]>summary>&]:rotate-90">
        <ChevronRightIcon />
      </span>
      <span className="min-w-0">{summary}</span>
    </summary>
    {children}
  </details>
)
