import type { ReactNode } from 'react'

type Props = {
  // The always-shown line that opens and closes it.
  summary: string
  children: ReactNode
}

// Detail most people skip, such as how a number was worked out, behind a line that opens it.
export const Disclosure = ({ summary, children }: Props) => (
  <details>
    <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{summary}</summary>
    {children}
  </details>
)
