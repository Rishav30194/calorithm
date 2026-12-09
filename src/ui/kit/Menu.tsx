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

import { CheckIcon, ChevronDownIcon, EllipsisIcon } from './icons'

// Closes the open menu and puts focus back on its button; each choice calls it.
const CloseContext = createContext<() => void>(() => {})

// The button: the … icon, named by a label such as "Day options" and in a tone; or text
// with a chevron, as the picker's title is (decision 0079), which also names it.
type Trigger =
  | {
      label: string
      // accent: the default, as a screen's own menu. neutral: muted, beside a card's tonal
      // action such as a meal's +, so that action is the one in teal (decision 0076).
      tone?: 'accent' | 'neutral'
      text?: undefined
    }
  | { text: string; label?: undefined; tone?: undefined }

type Props = Trigger & {
  // MenuButton and MenuLink choices.
  children: ReactNode
  // The menu's button, for a screen that puts focus back on it, such as the log when
  // selecting ends.
  ref?: RefObject<HTMLButtonElement | null>
  // Says what the button does where its text says what it shows, such as "Change meal".
  hint?: string | undefined
  // Which of the button's edges the panel lines up with: end for a button at a row's end,
  // start for one at its start, such as a title.
  align?: 'start' | 'end'
  // Places the button, such as inside a heading; the panel stays outside it.
  wrap?: ((button: ReactNode) => ReactNode) | undefined
}

type Place = ({ top: number } | { bottom: number }) & ({ left: number } | { right: number })

type Size = { width: number; height: number }

const sizeOf = (panel: HTMLElement | null): Size => ({
  width: panel?.offsetWidth ?? 0,
  height: panel?.offsetHeight ?? 0,
})

// 4 pixels under the button, lined up with its end (or start) edge, in viewport pixels; above
// it instead where a panel that tall would run off the screen and fits above, as for a meal's
// menu low on the page. At large text a panel can be wider than the room from that edge to the
// screen's, so it moves in to stay 8 pixels clear. The size is 0 until the panel has rendered
// once.
const placeBy = (button: HTMLElement | null, panel: Size, align: 'start' | 'end'): Place | null => {
  if (!button) return null
  const rect = button.getBoundingClientRect()
  const width = document.documentElement.clientWidth
  const clear = (from: number) => Math.max(8, Math.min(from, width - panel.width - 8))
  const edge = align === 'start' ? { left: clear(rect.left) } : { right: clear(width - rect.right) }
  const panelHeight = panel.height
  const viewport = window.innerHeight
  if (rect.bottom + 4 + panelHeight > viewport && rect.top - 4 - panelHeight >= 0) {
    return { bottom: viewport - rect.top + 4, ...edge }
  }
  return { top: rect.bottom + 4, ...edge }
}

// A button that shows a short list of choices under it (decision 0048). It's a disclosure,
// not an ARIA menu: the choices are ordinary buttons and links reached with Tab, so no
// arrow-key handling is promised. Escape, a tap outside, focus leaving, its own button, or a
// choice closes it; Escape and a choice put focus back on the button.
export const Menu = ({
  label,
  children,
  tone = 'accent',
  ref,
  text,
  hint,
  align = 'end',
  wrap,
}: Props) => {
  // Where the panel sits in the viewport, measured from the button when it opens; null while
  // closed.
  const [place, setPlace] = useState<Place | null>(null)
  const open = place !== null
  const panelId = useId()
  const hintId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  const toggle = () =>
    setPlace(open ? null : placeBy(trigger.current, { width: 0, height: 0 }, align))

  // Once the panel has its size, it moves above the button if it doesn't fit under it, and in
  // from the screen's edge if it's too wide.
  useLayoutEffect(() => {
    if (!open) return
    setPlace(placeBy(trigger.current, sizeOf(panel.current), align))
  }, [open, align])

  const choose = () => {
    setPlace(null)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const close = () => setPlace(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Inside a sheet, the same Escape is the dialog's close request; cancelling the keydown
      // stops that, so it closes only the menu.
      event.preventDefault()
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
        current ? placeBy(trigger.current, sizeOf(panel.current), align) : null,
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
  }, [open, align])

  const button = (
    <button
      ref={(element) => {
        trigger.current = element
        if (ref) ref.current = element
      }}
      type="button"
      aria-label={text === undefined ? label : undefined}
      aria-expanded={open}
      aria-controls={panelId}
      aria-describedby={hint ? hintId : undefined}
      onClick={toggle}
      // Above the layer only while open: closed, it would also sit above the bottom
      // navigation as the page scrolls under it.
      className={[
        text === undefined
          ? `flex size-11 shrink-0 items-center justify-center rounded-control ${
              tone === 'accent' ? 'text-accent' : 'text-muted'
            }`
          : 'flex min-h-11 max-w-full min-w-0 items-center gap-1 rounded-control text-left',
        open && 'relative z-20',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {text === undefined ? (
        <EllipsisIcon />
      ) : (
        <>
          {/* Wraps rather than truncating, so at large text the title still names its choice,
              such as the meal. */}
          <span className="min-w-0">{text}</span>
          {/* The chevron is the sign that the text opens choices; it turns while open. */}
          <span
            className={`shrink-0 text-accent motion-safe:transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          >
            <ChevronDownIcon />
          </span>
        </>
      )}
    </button>
  )

  return (
    <div className={text === undefined ? undefined : 'min-w-0'}>
      {wrap ? wrap(button) : button}
      {hint && (
        <span id={hintId} hidden>
          {hint}
        </span>
      )}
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
          className="fixed z-20 flex max-w-[calc(100vw-1rem)] min-w-[min(14rem,calc(100vw-1rem))] flex-col rounded-card border border-border bg-raised py-1 motion-safe:animate-menu-in"
        >
          <CloseContext value={choose}>{children}</CloseContext>
        </div>
      )}
    </div>
  )
}

const itemClass =
  'flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left hover:bg-surface'

export const MenuButton = ({
  onClick,
  children,
  label,
  current = false,
}: {
  onClick: () => void
  children: ReactNode
  // A fuller name where the text alone is ambiguous, such as "Copy from… into Breakfast"; it
  // starts with the visible text, so speech control users can say what they see.
  label?: string
  // The choice in effect, such as the picker's meal: marked with a check, and announced.
  current?: boolean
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
      aria-current={current ? 'true' : undefined}
      className={itemClass}
    >
      {children}
      {current && (
        <span className="text-accent">
          <CheckIcon />
        </span>
      )}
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
