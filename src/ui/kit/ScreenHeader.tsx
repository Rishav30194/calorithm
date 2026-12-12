import { createContext, type ReactNode, useContext } from 'react'
import { createPortal } from 'react-dom'

import { ChevronLeftIcon } from './icons'

// The bar the header row sits in, below the status bar or the update banner.
export const headerBar =
  'flex flex-col items-start gap-2 border-b border-divider px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 [.update-banner_&]:pt-3'

const backClass =
  '-ml-3 flex size-11 shrink-0 items-center justify-center rounded-control text-accent'

type Props = {
  // The screen's name, the page's one h1.
  title: string
  // Inner screens only: where back goes, or for a step in a flow such as the setup, what it
  // does; and its name for screen readers.
  back?: { href: string; label: string } | { onBack: () => void; label: string }
  // One action for the screen, such as Add food's + IconLink (decision 0072).
  action?: ReactNode
}

// The row at the top of every screen: back, title, and the screen's action. Back and title
// stay together; at large text the action wraps under them rather than squeeze the title
// (decision 0061).
export const ScreenHeader = ({ title, back, action }: Props) => (
  <div className="flex min-h-11 flex-wrap items-center gap-1">
    <div className="flex min-w-0 flex-1 basis-24 items-center gap-1">
      {back &&
        ('href' in back ? (
          <a href={back.href} aria-label={back.label} className={backClass}>
            <ChevronLeftIcon />
          </a>
        ) : (
          <button type="button" aria-label={back.label} onClick={back.onBack} className={backClass}>
            <ChevronLeftIcon />
          </button>
        ))}
      <h1 className="min-w-0 flex-1 truncate text-title font-semibold">{title}</h1>
    </div>
    {action}
  </div>
)

// Undefined outside a provider; null while the shell's slot isn't on the page.
const SlotContext = createContext<HTMLElement | null | undefined>(undefined)

// The shell gives the header an empty slot for a screen that owns its action, such as the
// log's day menu, which depends on the day's state.
export const HeaderSlotProvider = ({
  slot,
  children,
}: {
  slot: HTMLElement | null
  children: ReactNode
}) => <SlotContext value={slot}>{children}</SlotContext>

// Puts a screen's action into the header slot. Outside a provider, as when a screen is
// tested alone, it renders in place.
export const HeaderAction = ({ children }: { children: ReactNode }) => {
  const slot = useContext(SlotContext)
  if (slot === undefined) return children
  return slot ? createPortal(children, slot) : null
}
