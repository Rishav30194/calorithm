import type { ReactNode } from 'react'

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
