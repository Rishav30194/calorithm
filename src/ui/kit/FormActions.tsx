import type { ReactNode } from 'react'

// A bar of actions the page's full width, set off by a rule above it.
export const actionBar = '-mx-4 border-t border-divider bg-bg px-4 py-3'

// The bar, in view above the tab bar (its 56-pixel row and 1-pixel border) while the page
// scrolls under it, and in place at the page's end, where it covers nothing.
export const aboveTabBar = `sticky bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] ${actionBar}`

type Props = {
  children: ReactNode
  // On a screen with the tab bar: the actions stay in view above it while a long form
  // scrolls. Off in a sheet, which has no tab bar.
  sticky?: boolean
}

// A form's save button and any error about saving, at the end of the form.
export const FormActions = ({ children, sticky = false }: Props) => (
  <div className={sticky ? `${aboveTabBar} flex flex-col gap-2` : 'flex flex-col gap-2'}>
    {children}
  </div>
)
