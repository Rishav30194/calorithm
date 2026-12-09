import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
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
  // accent: the default, as a screen's own menu. neutral: muted, beside a card's tonal action
  // such as a meal's +, so that action is the one in teal (decision 0076).
  tone?: 'accent' | 'neutral'
  // The menu's button, for a screen that puts focus back on it, such as the log when
  // selecting ends.
  ref?: RefObject<HTMLButtonElement | null>
}

type Place = { top: number; right: number } | { bottom: number; right: number }

// 4 pixels under the button, its right edge on the button's, in viewport pixels; above it
// instead where a panel that tall would run off the screen and fits above, as for a meal's
// menu low on the page. The height is 0 until the panel has rendered once.
const placeBy = (button: HTMLElement | null, panelHeight: number): Place | null => {
  if (!button) return null
  const rect = button.getBoundingClientRect()
  const right = document.documentElement.clientWidth - rect.right
  const viewport = window.innerHeight
  if (rect.bottom + 4 + panelHeight > viewport && rect.top - 4 - panelHeight >= 0) {
    return { bottom: viewport - rect.top + 4, right }
  }
  return { top: rect.bottom + 4, right }
}

// A button that shows a short list of choices under it (decision 0048). It's a disclosure,
// not an ARIA menu: the choices are ordinary buttons and links reached with Tab, so no
// arrow-key handling is promised. Escape, a tap outside, focus leaving, its own button, or a
// choice closes it; Escape and a choice put focus back on the button.
export const Menu = ({ label, children, tone = 'accent', ref }: Props) => {
  // Where the panel sits in the viewport, measured from the button when it opens; null while
  // closed.
  const [place, setPlace] = useState<Place | null>(null)
  const open = place !== null
  const panelId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  const toggle = () => setPlace(open ? null : placeBy(trigger.current, 0))

  // Once the panel has its height, it moves above the button if it doesn't fit under it.
  useLayoutEffect(() => {
    if (!open) return
    setPlace(placeBy(trigger.current, panel.current?.offsetHeight ?? 0))
  }, [open])

  const choose = () => {
    setPlace(null)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const close = () => setPlace(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      close()
      trigger.current?.focus()
    }
    // Focus moving outside (Tab past the last choice) or a tap outside closes it. A tap
    // outside lands on the layer, and closes on its click, not its pointerdown: a touch tap's
    // click comes last, and with the layer gone it would reach what was under it.
    const onOutside = (event: Event) => {
      const target = event.target
      if (
        target instanceof Node &&
        (trigger.current?.contains(target) || panel.current?.contains(target))
      )
        return
      close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onOutside)
    document.addEventListener('click', onOutside)
    // The panel is fixed to the viewport, so it moves with its button. Closing on a scroll
    // instead would close it when a tap first scrolls the button into view.
    const follow = () =>
      setPlace((current) =>
        current ? placeBy(trigger.current, panel.current?.offsetHeight ?? 0) : null,
      )
    window.addEventListener('scroll', follow)
    window.addEventListener('resize', follow)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onOutside)
      document.removeEventListener('click', onOutside)
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [open])

  return (
    <div>
      <button
        ref={(button) => {
          trigger.current = button
          if (ref) ref.current = button
        }}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        // Above the layer only while open: closed, it would also sit above the bottom
        // navigation as the page scrolls under it.
        className={[
          'flex size-11 shrink-0 items-center justify-center rounded-control',
          tone === 'accent' ? 'text-accent' : 'text-muted',
          open && 'relative z-20',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <EllipsisIcon />
      </button>
      {/* While open, a clear layer covers the page, so a tap outside only closes the menu
          rather than also acting on what's under it. The panel is fixed like the layer: axe's
          target-size rule keeps fixed elements apart from the page, so an absolute panel read
          as partly covering targets the layer covers whole. */}
      {open && <div data-menu-layer="" aria-hidden="true" className="fixed inset-0 z-10" />}
      {place && (
        <div
          ref={panel}
          id={panelId}
          style={place}
          className="fixed z-20 flex min-w-56 flex-col rounded-card border border-border bg-raised py-1 motion-safe:animate-menu-in"
        >
          <CloseContext value={choose}>{children}</CloseContext>
        </div>
      )}
    </div>
  )
}

const itemClass = 'flex min-h-11 w-full items-center px-4 text-left hover:bg-surface'

export const MenuButton = ({
  onClick,
  children,
  label,
}: {
  onClick: () => void
  children: ReactNode
  // A fuller name where the text alone is ambiguous, such as "Copy from… into Breakfast"; it
  // starts with the visible text, so speech control users can say what they see.
  label?: string
}) => {
  const choose = useContext(CloseContext)
  return (
    <button
      type="button"
      aria-label={label}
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
