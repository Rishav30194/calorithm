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

// Where the user asked to go while a form held changes: by a link, or by browser back or
// forward, which useRoute has already undone with a new history entry.
type Pending = { href: string; via: 'link' | 'history' }

export type LeaveGuards = {
  registry: Registry
  // For useRoute: true keeps the screen, since a form asks first (decision 0051).
  shouldStay: (hash: string) => boolean
  pending: Pending | null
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
  // Set by Leave: the next change of address passes without asking.
  const leaving = useRef(false)
  const [pending, setPending] = useState<Pending | null>(null)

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
      if (leaving.current) {
        leaving.current = false
        return false
      }
      if (!blocks()) return false
      setPending({ href: hash, via: 'history' })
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
      setPending({ href, via: 'link' })
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!blocks()) return
      event.preventDefault()
      // The older way to ask, for browsers that ignore preventDefault here.
      event.returnValue = true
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
    leaving.current = true
    setPending(null)
    // After back or forward, the form's address was pushed after the one asked for, so going
    // back one lands there without adding another entry.
    if (pending.via === 'history') window.history.back()
    else window.location.hash = pending.href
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

// A form calls this with whether it holds unsaved changes, and runs its save through
// `guardSave`. Outside a provider it does nothing.
export const useLeaveGuard = (changed: boolean) => {
  const registry = useContext(RegistryContext)
  const changedNow = useRef(changed)
  const allowed = useRef(false)

  useEffect(() => {
    changedNow.current = changed
  }, [changed])

  useEffect(() => registry?.register(() => changedNow.current && !allowed.current), [registry])

  // Leaving doesn't ask while the save runs, nor once it succeeds, since a successful save
  // moves on by itself: the hash change from that arrives as a later task, after this. A form
  // that `staysShown`, such as a settings section, compares with what it saved instead, so
  // asking resumes once the save succeeds; anything typed while it ran still asks.
  const guardSave = useCallback(
    async (
      save: () => Promise<boolean>,
      { staysShown = false }: { staysShown?: boolean } = {},
    ): Promise<boolean> => {
      allowed.current = true
      try {
        const saved = await save()
        allowed.current = saved && !staysShown
        return saved
      } catch (error) {
        allowed.current = false
        throw error
      }
    },
    [],
  )

  return { guardSave }
}
