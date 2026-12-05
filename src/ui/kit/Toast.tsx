import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

// How long a message stays, long enough to read a short sentence twice.
export const TOAST_MS = 4000

type Toast = { show: (message: string) => void }

// Outside a provider a message goes nowhere, so a screen rendered on its own in a test still
// works; the app wraps every screen in one.
const ToastContext = createContext<Toast>({ show: () => {} })

export const useToast = (): Toast => useContext(ToastContext)

// Confirms that something worked, such as a save or a copy (decision 0047). Errors stay inline
// next to what failed, and a toast never holds a button: it's gone after a few seconds, so it
// can't be the only way to undo or retry anything.
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  // Counted so each message, even the same text again, remounts and plays its entrance.
  const [message, setMessage] = useState<{ text: string; count: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = useCallback((next: string) => {
    if (timer.current !== null) clearTimeout(timer.current)
    setMessage((current) => ({ text: next, count: (current?.count ?? 0) + 1 }))
    timer.current = setTimeout(() => {
      timer.current = null
      setMessage(null)
    }, TOAST_MS)
  }, [])

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {/* Always on the page, even when empty: screen readers announce changes to a status
          region only if it was there before the text arrived. It sits above the tab bar. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex justify-center"
      >
        {message !== null && (
          <p
            key={message.count}
            className="rounded-card bg-text px-4 py-3 font-medium text-bg shadow-lg motion-safe:animate-toast-in"
          >
            {message.text}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  )
}
