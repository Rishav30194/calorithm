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

type RowProps = {
  label: string
  // The current choice, such as the day; read after the label in the row's name.
  value: string
  open: boolean
  // The id of what the row opens, which the owner shows while open.
  controls: string
  onToggle: () => void
}

// A row that opens something its owner keeps, such as the weigh-in's day field, which must stay
// open while it holds an error (decision 0081). The label, the value, and a chevron that turns
// down while open, as the disclosure's (decision 0072). Its name is its text, such as
// "Day Today"; the space keeps the two apart in it.
export const DisclosureRow = ({ label, value, open, controls, onToggle }: RowProps) => (
  <button
    type="button"
    aria-expanded={open}
    aria-controls={open ? controls : undefined}
    onClick={onToggle}
    className="flex min-h-11 items-center gap-2 border-y border-divider py-2 text-left"
  >
    <span className="flex-1 font-medium">{label}</span> <span className="text-muted">{value}</span>
    <span className={open ? 'rotate-90 text-muted' : 'text-muted'}>
      <ChevronRightIcon />
    </span>
  </button>
)
