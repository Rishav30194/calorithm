import type { MouseEvent, ReactNode } from 'react'

import { ChevronRightIcon } from './icons'

type Props = {
  title: string
  detail?: ReactNode
  // A short value at the row's end, such as the current choice; read last in the row's name.
  value?: ReactNode
  // The event gives the row's button, which a sheet the row opens gives focus back to.
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  // A control beside the row, such as an add button; kept outside the row's own button.
  trailing?: ReactNode
  disabled?: boolean
  // A chevron at the row's end, for a row that opens something to change, such as a weigh-in.
  chevron?: boolean
  // Where the row is narrower than 18rem, as at large text, the value moves under the title
  // and starts at the left, so neither is squeezed into a narrow column (decision 0082).
  stack?: boolean
}

// One row of a list: the whole row is a button, at least 56 pixels tall. Render it inside a
// <ul>; it's the <li>.
export const ListRow = ({
  title,
  detail,
  value,
  onClick,
  trailing,
  disabled = false,
  chevron = false,
  stack = false,
}: Props) => (
  <li className="flex items-center gap-2">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      // The button is measured, not the row, which also holds any trailing control.
      className={`flex min-h-14 flex-1 items-center gap-2 py-2 text-left disabled:opacity-60 ${
        stack ? '@container' : ''
      }`}
    >
      <span
        className={`flex min-w-0 flex-1 items-center gap-2 ${
          stack ? '@max-[18rem]:flex-col @max-[18rem]:items-start @max-[18rem]:gap-0' : ''
        }`}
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
            <span
              className={`max-w-1/2 text-right text-muted wrap-anywhere ${
                stack ? '@max-[18rem]:max-w-none @max-[18rem]:text-left' : ''
              }`}
            >
              {value}
            </span>
          </>
        )}
      </span>
      {chevron && (
        <span className="text-muted">
          <ChevronRightIcon />
        </span>
      )}
    </button>
    {trailing}
  </li>
)

// One row of a list that only shows a value, with nothing to tap and no chevron, such as Sync's
// status while all is well (decision 0088). Render it inside a <ul>; it's the <li>. It stacks
// as a LinkRow with `stack` does, so it lines up with the rows around it.
export const InfoRow = ({ title, value }: { title: string; value: ReactNode }) => (
  <li>
    <div className="@container flex min-h-14 items-center py-2">
      <span className="flex min-w-0 flex-1 items-center gap-2 @max-[18rem]:flex-col @max-[18rem]:items-start @max-[18rem]:gap-0">
        <span className="min-w-0 flex-1 font-medium">{title}</span>{' '}
        <span className="max-w-1/2 text-right text-muted wrap-anywhere @max-[18rem]:max-w-none @max-[18rem]:text-left">
          {value}
        </span>
      </span>
    </div>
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
  stack = false,
}: {
  title: string
  detail?: ReactNode
  // A short value before the chevron, such as the current choice; read last in the link's name.
  value?: ReactNode
  href: string
  oneLine?: boolean
  // Where the link is narrower than 18rem, as at large text, the value moves under the title
  // and starts at the left, as in ListRow (decisions 0082 and 0087).
  stack?: boolean
}) => (
  <li>
    <a href={href} className={`flex min-h-14 items-center gap-2 py-2 ${stack ? '@container' : ''}`}>
      {/* Only a stacked row needs the wrapper; without it the value's half is the whole link's,
          as before stacking existed. */}
      <span
        className={
          stack
            ? 'flex min-w-0 flex-1 items-center gap-2 @max-[18rem]:flex-col @max-[18rem]:items-start @max-[18rem]:gap-0'
            : 'contents'
        }
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={oneLine ? 'truncate font-medium' : 'font-medium'}>{title}</span>
          {detail !== undefined && (
            <span
              className={
                oneLine
                  ? 'truncate text-caption text-muted'
                  : 'text-caption text-muted wrap-anywhere'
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
            <span
              className={`max-w-1/2 text-right text-muted wrap-anywhere ${
                stack ? '@max-[18rem]:max-w-none @max-[18rem]:text-left' : ''
              }`}
            >
              {value}
            </span>
          </>
        )}
      </span>
      <span className="text-muted">
        <ChevronRightIcon />
      </span>
    </a>
  </li>
)
