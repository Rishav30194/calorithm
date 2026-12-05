import type { ReactNode } from 'react'

import { ChevronRightIcon } from './icons'

type Props = {
  title: string
  detail?: ReactNode
  onClick: () => void
  // A control beside the row, such as an add button; kept outside the row's own button.
  trailing?: ReactNode
  disabled?: boolean
}

// One row of a list: the whole row is a button, at least 56 pixels tall. Render it inside a
// <ul>; it's the <li>.
export const ListRow = ({ title, detail, onClick, trailing, disabled = false }: Props) => (
  <li className="flex items-center gap-2">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-14 flex-1 flex-col items-start justify-center py-2 text-left disabled:opacity-60"
    >
      <span className="font-medium">{title}</span>
      {detail !== undefined && <span className="text-caption text-muted">{detail}</span>}
    </button>
    {trailing}
  </li>
)

// One row of a list that goes to another screen, with a chevron at its end: the title on one
// line and the detail on the next, each cut short when too long, so a row is never taller than
// two lines (phase 27). Render it inside a <ul>; it's the <li>.
export const LinkRow = ({
  title,
  detail,
  href,
}: {
  title: string
  detail?: ReactNode
  href: string
}) => (
  <li>
    <a href={href} className="flex min-h-14 items-center gap-2 py-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{title}</span>
        {detail !== undefined && <span className="truncate text-caption text-muted">{detail}</span>}
      </span>
      <span className="text-muted">
        <ChevronRightIcon />
      </span>
    </a>
  </li>
)
