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
}

// Undefined outside a sheet; null until the header's back slot is on the page.
const BackSlot = createContext<HTMLElement | null | undefined>(undefined)

// A modal <dialog> (decision 0049): full height on phones, a centred panel on wider screens.
// Focus stays inside it, Escape closes it, and focus goes back to what opened it.
export const Sheet = ({ title, closeLabel, onClose, children, footer }: Props) => {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [backSlot, setBackSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      // The dialog is already off the page when this runs, so the browser's own return of
      // focus doesn't happen; the opener, such as a meal's +, gets it back here.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-0 flex h-dvh max-h-none w-full max-w-none flex-col bg-raised p-0 text-text backdrop:bg-bg/80 sm:m-auto sm:h-[85dvh] sm:max-w-sm sm:rounded-card sm:border sm:border-border"
    >
      <div className="flex min-h-11 shrink-0 items-center gap-1 border-b border-divider px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <div ref={setBackSlot} className="-ml-3 flex empty:hidden" />
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-heading font-semibold">
          {title}
        </h2>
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
