import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { strings } from '@/strings'

import { Button } from './kit/Button'
import { Modal } from './Modal'

// True while a form on the screen holds changes that leaving would lose.
type Check = () => boolean

type Registry = { register: (check: Check) => () => void }

const RegistryContext = createContext<Registry | null>(null)

export type LeaveGuards = {
  registry: Registry
  // For useRoute: true keeps the screen, since a form asks first (decision 0051).
  shouldStay: (hash: string) => boolean
  // Where the user asked to go while a form held changes.
  pending: string | null
  leave: () => void
  stay: () => void
}

const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

// The shell's side of decision 0051. A tap on an in-app link is stopped before the address
// changes; browser back and forward are caught by useRoute through shouldStay; a reload or
// closing the tab gets the browser's own question.
export const useLeaveGuards = (): LeaveGuards => {
  const checks = useRef(new Set<Check>())
  // The address the user chose to leave for, which passes without asking.
  const leaving = useRef<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  const blocks = useCallback(() => [...checks.current].some((check) => check()), [])

  const registry = useMemo<Registry>(
    () => ({
      register: (check) => {
        checks.current.add(check)
        return () => {
          checks.current.delete(check)
        }
      },
    }),
    [],
  )

  const shouldStay = useCallback(
    (hash: string) => {
      if (leaving.current !== null && leaving.current === hash) {
        leaving.current = null
        return false
      }
      if (!blocks()) return false
      setPending(hash)
      return true
    },
    [blocks],
  )

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainClick(event)) return
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      const href = link?.getAttribute('href')
      if (!href || href === window.location.hash || !blocks()) return
      event.preventDefault()
      setPending(href)
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (blocks()) event.preventDefault()
    }
    // Capture, so the link is stopped before anything else acts on the tap.
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [blocks])

  const leave = useCallback(() => {
    if (pending === null) return
    leaving.current = pending
    setPending(null)
    window.location.hash = pending
  }, [pending])

  const stay = useCallback(() => setPending(null), [])

  return { registry, shouldStay, pending, leave, stay }
}

const LeaveDialog = ({ onLeave, onStay }: { onLeave: () => void; onStay: () => void }) => {
  const text = strings.leave
  return (
    <Modal title={text.title} onClose={onStay}>
      <p>{text.body}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={onStay}>{text.stay}</Button>
        <Button onClick={onLeave} variant="danger">
          {text.leave}
        </Button>
      </div>
    </Modal>
  )
}

// Gives screens below it useLeaveGuard, and asks when one holds changes.
export const LeaveGuardProvider = ({
  guards,
  children,
}: {
  guards: LeaveGuards
  children: ReactNode
}) => (
  <RegistryContext value={guards.registry}>
    {children}
    {guards.pending !== null && <LeaveDialog onLeave={guards.leave} onStay={guards.stay} />}
  </RegistryContext>
)

// A form calls this with whether it holds unsaved changes, and calls `allowLeave` once a save
// has gone through and the screen moves on by itself. Outside a provider it does nothing.
export const useLeaveGuard = (changed: boolean) => {
  const registry = useContext(RegistryContext)
  const changedNow = useRef(changed)
  const allowed = useRef(false)

  useEffect(() => {
    changedNow.current = changed
  }, [changed])

  useEffect(() => registry?.register(() => changedNow.current && !allowed.current), [registry])

  // The hash change from the save's own navigation arrives as a later task, so this, run
  // when the save resolves, is in time for it.
  const allowLeave = useCallback(() => {
    allowed.current = true
  }, [])

  return { allowLeave }
}
