import type { ReactNode } from 'react'

import { ChevronRightIcon } from './icons'

type Props = {
  title: string
  detail?: ReactNode
  // A short value at the row's end, such as the current choice; read last in the row's name.
  value?: ReactNode
  onClick: () => void
  // A control beside the row, such as an add button; kept outside the row's own button.
  trailing?: ReactNode
  disabled?: boolean
}

// One row of a list: the whole row is a button, at least 56 pixels tall. Render it inside a
// <ul>; it's the <li>.
export const ListRow = ({ title, detail, value, onClick, trailing, disabled = false }: Props) => (
  <li className="flex items-center gap-2">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-14 flex-1 items-center gap-2 py-2 text-left disabled:opacity-60"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{title}</span>
        {detail !== undefined && <span className="text-caption text-muted">{detail}</span>}
      </span>
      {/* The space keeps the title and value apart in the button's name. The value takes at
          most half the row, so it can't squeeze the title. */}
      {value !== undefined && (
        <>
          {' '}
          <span className="max-w-1/2 text-right text-muted wrap-anywhere">{value}</span>
        </>
      )}
    </button>
    {trailing}
  </li>
)

// One row of a list that goes to another screen, with a chevron at its end. Render it inside
// a <ul>; it's the <li>. `oneLine` cuts the title and the detail short with an ellipsis, so the
// row is never taller than two lines (phase 27); the link's name keeps the full text. Without
// it they wrap, as the settings list's email must.
export const LinkRow = ({
  title,
  detail,
  value,
  href,
  oneLine = false,
}: {
  title: string
  detail?: ReactNode
  // A short value before the chevron, such as the current choice; read last in the link's name.
  value?: ReactNode
  href: string
  oneLine?: boolean
}) => (
  <li>
    <a href={href} className="flex min-h-14 items-center gap-2 py-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={oneLine ? 'truncate font-medium' : 'font-medium'}>{title}</span>
        {detail !== undefined && (
          <span
            className={
              oneLine ? 'truncate text-caption text-muted' : 'text-caption text-muted wrap-anywhere'
            }
          >
            {detail}
          </span>
        )}
      </span>
      {/* The space keeps the title and value apart in the link's name; at most half the row. */}
      {value !== undefined && (
        <>
          {' '}
          <span className="max-w-1/2 text-right text-muted wrap-anywhere">{value}</span>
        </>
      )}
      <span className="text-muted">
        <ChevronRightIcon />
      </span>
    </a>
  </li>
)
