import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import { EllipsisIcon } from './icons'

// Closes the open menu and puts focus back on its button; each choice calls it.
const CloseContext = createContext<() => void>(() => {})

type Props = {
  // The button's accessible name, such as "Day options".
  label: string
  // MenuButton and MenuLink choices.
  children: ReactNode
}

// A button that shows a short list of choices under it (decision 0048). It's a disclosure,
// not an ARIA menu: the choices are ordinary buttons and links reached with Tab, so no
// arrow-key handling is promised. Escape, a tap outside, focus leaving, or a choice closes
// it; Escape and a choice put focus back on the button.
export const Menu = ({ label, children }: Props) => {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  const choose = () => {
    setOpen(false)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    // A tap outside, or focus moving outside (Tab past the last choice), closes it. The
    // layer counts as outside.
    const onOutside = (event: Event) => {
      const target = event.target
      if (
        target instanceof Node &&
        (trigger.current?.contains(target) || panel.current?.contains(target))
      )
        return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('focusin', onOutside)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onOutside)
      document.removeEventListener('focusin', onOutside)
    }
  }, [open])

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex size-11 shrink-0 items-center justify-center rounded-control text-accent"
      >
        <EllipsisIcon />
      </button>
      {/* While open, a clear layer covers the page, so a tap outside only closes the menu
          rather than also acting on what's under it; the pointer listener does the closing. */}
      {open && <div aria-hidden="true" className="fixed inset-0 z-10" />}
      {open && (
        <div
          ref={panel}
          id={panelId}
          className="absolute top-full right-0 z-20 mt-1 flex min-w-56 flex-col rounded-card border border-border bg-raised py-1"
        >
          <CloseContext value={choose}>{children}</CloseContext>
        </div>
      )}
    </div>
  )
}

const itemClass = 'flex min-h-11 w-full items-center px-4 text-left hover:bg-surface'

export const MenuButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => {
  const choose = useContext(CloseContext)
  return (
    <button
      type="button"
      onClick={() => {
        choose()
        onClick()
      }}
      className={itemClass}
    >
      {children}
    </button>
  )
}

export const MenuLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const choose = useContext(CloseContext)
  return (
    <a href={href} onClick={choose} className={itemClass}>
      {children}
    </a>
  )
}
