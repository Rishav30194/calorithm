import type { ReactNode } from 'react'

type Props = {
  // The number with its unit and any words around it, such as "Trend 77.7 kg".
  value: string
  // A line under it, such as the change over a week.
  detail?: ReactNode
}

// The one big number on a screen.
export const Stat = ({ value, detail }: Props) => (
  <div className="flex flex-col">
    <p className="text-display font-semibold">{value}</p>
    {detail !== undefined && <p className="text-muted">{detail}</p>}
  </div>
)
