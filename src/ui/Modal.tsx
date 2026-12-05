import { type ReactNode, useEffect, useId, useRef } from 'react'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  // Shown beside the title, such as a Close button.
  action?: ReactNode
}

// A modal <dialog>: focus stays inside it, and Escape closes it.
export const Modal = ({ title, onClose, children, action }: Props) => {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const mounted = useRef(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    mounted.current = true
    dialog.showModal()
    return () => {
      mounted.current = false
      dialog.close()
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
      // Chrome lets a second Escape close the dialog without a cancel event, when nothing was
      // tapped since the first; onCancel has already told the owner, so it opens again and
      // stays modal until the owner removes it.
      onClose={() => {
        const dialog = ref.current
        if (mounted.current && dialog && !dialog.open) dialog.showModal()
      }}
      className="m-auto flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm flex-col gap-3 overflow-y-auto rounded-card border border-border bg-raised p-4 text-text backdrop:bg-bg/80 motion-safe:animate-dialog-in motion-safe:backdrop:animate-fade-in"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-heading font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </dialog>
  )
}
