import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  // On a screen with the tab bar: the actions stay in view above it (its 56-pixel row and
  // 1-pixel border) while a long form scrolls. Off in a sheet, which has no tab bar.
  sticky?: boolean
}

// A form's save button and any error about saving, at the end of the form.
export const FormActions = ({ children, sticky = false }: Props) => (
  <div
    className={
      sticky
        ? 'sticky bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] -mx-4 flex flex-col gap-2 border-t border-divider bg-bg px-4 py-3'
        : 'flex flex-col gap-2'
    }
  >
    {children}
  </div>
)
