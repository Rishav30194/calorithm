import { useEffect, useState } from 'react'

// screen: a summary card over three cards (log, weight, check-in, progress). list: rows
// (foods, recipes, the picker). form: labels over fields (settings, the editors). line: one
// line of text (a count in a dialog).
export type SkeletonLayout = 'screen' | 'list' | 'form' | 'line'

type Props = {
  layout: SkeletonLayout
  // What screen readers hear in its place, such as "Loading…".
  label: string
}

// Most loads finish within a frame or two from the local database; showing the shapes only
// after this long keeps those from flashing (decision 0059).
export const SKELETON_DELAY_MS = 150

const bar = 'block rounded-control bg-divider'

const Blocks = ({ layout }: { layout: SkeletonLayout }) => {
  switch (layout) {
    case 'screen':
      return (
        <>
          <span className="flex h-36 flex-col justify-center gap-3 rounded-card bg-surface p-4">
            <span className={`${bar} h-8 w-2/5`} />
            <span className={`${bar} h-4 w-3/5`} />
          </span>
          {[0, 1, 2].map((key) => (
            <span key={key} className="flex h-24 flex-col gap-3 rounded-card bg-surface p-4">
              <span className={`${bar} h-5 w-1/3`} />
              <span className={`${bar} h-4 w-2/3`} />
            </span>
          ))}
        </>
      )
    case 'list':
      return [0, 1, 2, 3].map((key) => <span key={key} className={`${bar} h-11`} />)
    case 'form':
      return [0, 1, 2, 3].map((key) => (
        <span key={key} className="flex flex-col gap-1">
          <span className={`${bar} h-5 w-1/3`} />
          <span className={`${bar} h-11`} />
        </span>
      ))
    case 'line':
      return <span className={`${bar} h-5 w-40`} />
  }
}

// Shapes in place of content that hasn't loaded. Built from spans, so it fits inside a
// paragraph as well as a page.
export const Skeleton = ({ layout, label }: Props) => {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <span data-skeleton={layout} className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {shown && (
        <span aria-hidden="true" className="flex flex-col gap-3 motion-safe:animate-pulse">
          <Blocks layout={layout} />
        </span>
      )}
    </span>
  )
}
