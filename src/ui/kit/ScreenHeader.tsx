import type { ReactNode } from 'react'

import { ChevronLeftIcon } from './icons'

type Props = {
  // The screen's name, the page's one h1.
  title: string
  // Inner screens only: where back goes, and its name for screen readers.
  back?: { href: string; label: string }
  // One action for the screen, such as a ButtonLink to add a food.
  action?: ReactNode
}

// The row at the top of every screen: back, title, and the screen's action.
export const ScreenHeader = ({ title, back, action }: Props) => (
  <div className="flex min-h-11 items-center gap-1">
    {back && (
      <a
        href={back.href}
        aria-label={back.label}
        className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-control text-accent"
      >
        <ChevronLeftIcon />
      </a>
    )}
    <h1 className="min-w-0 flex-1 truncate text-title font-semibold">{title}</h1>
    {action}
  </div>
)
