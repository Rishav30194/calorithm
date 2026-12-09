import { useId, useRef } from 'react'

import { SearchIcon, XIcon } from './icons'

type Props = {
  // The field's name for screen readers, shown as its placeholder.
  label: string
  clearLabel: string
  value: string
  onChange: (value: string) => void
  autoFocus?: boolean
}

// A search box with a magnifier and a clear button (decision 0071). The label is for screen
// readers only: the placeholder and the magnifier show what the field is. At large text,
// where the placeholder would be cut off, the label shows above the field instead (decision
// 0061). The browser's own clear button is hidden in index.css, as it's too small to tap and
// Firefox draws none.
export const SearchField = ({ label, clearLabel, value, onChange, autoFocus = false }: Props) => {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="@container">
      <label htmlFor={id} className="sr-only font-medium @max-[16rem]:not-sr-only">
        {label}
      </label>
      <div className="relative @max-[16rem]:mt-1">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          <SearchIcon />
        </span>
        <input
          ref={input}
          id={id}
          type="search"
          inputMode="search"
          placeholder={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // biome-ignore lint/a11y/noAutofocus: only in a dialog the user just opened, such as the ingredient picker
          autoFocus={autoFocus}
          className="min-h-11 w-full min-w-0 rounded-control border border-control bg-bg pr-11 pl-10 text-body placeholder:text-muted @max-[16rem]:placeholder:text-transparent"
        />
        {value !== '' && (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={() => {
              onChange('')
              input.current?.focus()
            }}
            className="absolute inset-y-0 right-0 flex size-11 items-center justify-center rounded-control text-muted"
          >
            <XIcon />
          </button>
        )}
      </div>
    </div>
  )
}
