import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

import { Button } from './Button'
import { ChevronLeftIcon } from './icons'
import { Menu } from './Menu'

type Props = {
  // The sheet's name and heading.
  title: string
  closeLabel: string
  // From Close and from Escape; the owner decides whether to close, as the picker asks first
  // when its plate isn't empty.
  onClose: () => void
  children: ReactNode
  // Stays at the bottom while the content scrolls, such as the picker's plate bar.
  footer?: ReactNode | undefined
  // The control that opened the sheet, which gets focus back. Without it, whatever had focus
  // when the sheet opened does; Safari doesn't focus a button on a tap, so pass it.
  opener?: HTMLElement | null | undefined
  // Names the view the sheet shows, such as the picker's list or its plate. When it changes
  // and the focused control went with the old view, focus moves to the title, not the page.
  view?: string | undefined
  // Makes the title a menu button, such as the picker's "Add to Dinner" switching the meal
  // (decision 0079): the hint says what it does, and the choices are MenuButtons.
  titleMenu?: { hint: string; choices: ReactNode } | undefined
}

// Undefined outside a sheet; null until the header's back slot is on the page.
const BackSlot = createContext<HTMLElement | null | undefined>(undefined)

// A modal <dialog> (decision 0049): full height on phones, a centred panel on wider screens.
// Focus stays inside it, Escape closes it, and focus goes back to what opened it.
export const Sheet = ({
  title,
  closeLabel,
  onClose,
  children,
  footer,
  opener,
  view,
  titleMenu,
}: Props) => {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [backSlot, setBackSlot] = useState<HTMLElement | null>(null)
  // Read once, when the sheet opens.
  const openedBy = useRef(opener)
  const mounted = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const shownView = useRef(view)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = openedBy.current ?? document.activeElement
    mounted.current = true
    dialog.showModal()
    return () => {
      mounted.current = false
      dialog.close()
      // The dialog is already off the page when this runs, so the browser's own return of
      // focus doesn't happen; the opener, such as a meal's +, gets it back here.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  // Only on a change of view: a tap in Safari leaves focus on the page, and moving it on every
  // render would pull a screen reader to the title after each tap.
  useEffect(() => {
    if (shownView.current === view) return
    shownView.current = view
    const dialog = ref.current
    if (dialog?.open && !dialog.contains(document.activeElement)) titleRef.current?.focus()
  }, [view])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        // Android's back reaches the dialog as a close request with no keydown, so an open
        // menu inside, such as the title's, closes first, as Escape closes it. A tap on the
        // menu's layer is how it closes from outside.
        const menuLayer = ref.current?.querySelector('[data-menu-layer]')
        if (menuLayer instanceof HTMLElement) menuLayer.click()
        else onClose()
      }}
      // Chrome lets a second Escape (or Android back) close the dialog without asking, when
      // nothing was tapped since the first; onCancel has already asked the owner, so the sheet
      // opens again and stays modal until the owner removes it.
      onClose={() => {
        const dialog = ref.current
        if (mounted.current && dialog && !dialog.open) dialog.showModal()
      }}
      // open:flex, not flex, so a closed dialog stays hidden as the browser's own style hides it.
      className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-raised open:flex p-0 text-text backdrop:bg-bg/80 sm:m-auto sm:h-[85dvh] sm:max-w-sm sm:rounded-card sm:border sm:border-border motion-safe:animate-sheet-in motion-safe:backdrop:animate-fade-in"
    >
      <div className="flex min-h-11 shrink-0 items-center gap-1 border-b border-divider px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <div ref={setBackSlot} className="-ml-3 flex empty:hidden" />
        {titleMenu ? (
          <div className="min-w-0 flex-1">
            <Menu
              text={title}
              hint={titleMenu.hint}
              align="start"
              wrap={(button) => (
                <h2
                  ref={titleRef}
                  id={titleId}
                  tabIndex={-1}
                  className="flex min-w-0 text-heading font-semibold"
                >
                  {button}
                </h2>
              )}
            >
              {titleMenu.choices}
            </Menu>
          </div>
        ) : (
          <h2
            ref={titleRef}
            id={titleId}
            tabIndex={-1}
            className="min-w-0 flex-1 truncate text-heading font-semibold"
          >
            {title}
          </h2>
        )}
        <Button onClick={onClose} variant="quiet" className="-mr-2">
          {closeLabel}
        </Button>
      </div>
      <BackSlot value={backSlot}>
        <div
          className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-3 ${
            footer ? 'pb-3' : 'pb-[max(env(safe-area-inset-bottom),0.75rem)]'
          }`}
        >
          {children}
        </div>
      </BackSlot>
      {footer && (
        <div className="shrink-0 border-t border-divider px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          {footer}
        </div>
      )}
    </dialog>
  )
}

const BackButton = ({ label, onBack }: { label: string; onBack: () => void }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onBack}
    className="flex size-11 shrink-0 items-center justify-center rounded-control text-accent"
  >
    <ChevronLeftIcon />
  </button>
)

// A view inside a sheet puts its way back into the sheet's header, before the title. Outside
// a sheet, as when a panel is tested alone, it renders in place.
export const SheetBack = ({ label, onBack }: { label: string; onBack: () => void }) => {
  const slot = useContext(BackSlot)
  const button = <BackButton label={label} onBack={onBack} />
  if (slot === undefined) return button
  return slot ? createPortal(button, slot) : null
}
