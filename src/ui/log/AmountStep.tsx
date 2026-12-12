import type { ComponentProps, ReactNode } from 'react'

import { Button } from '../kit/Button'
import { SheetBack } from '../kit/Sheet'
import { AmountFields } from './AmountFields'

type Props = {
  title: string
  backLabel: string
  onBack: () => void
  onSubmit: () => void
  submitLabel: string
  // While a pick is being logged.
  busy?: boolean
  // Between the title and the fields: the sources note and the alert for a failed pick.
  notice?: ReactNode
  // After the submit button: Use ingredients, for a recipe on the plate.
  extra?: ReactNode
  fields: ComponentProps<typeof AmountFields>
}

// The picker's amount form: for a weighed food before it's logged (phase 14), and for an item
// on the plate (phase 15).
export const AmountStep = ({
  title,
  backLabel,
  onBack,
  onSubmit,
  submitLabel,
  busy,
  notice,
  extra,
  fields,
}: Props) => (
  <form
    noValidate
    onSubmit={(event) => {
      event.preventDefault()
      onSubmit()
    }}
    className="flex flex-col gap-3"
  >
    <SheetBack label={backLabel} onBack={onBack} />
    <h3 className="font-semibold">{title}</h3>
    {notice}
    <AmountFields {...fields} />
    <Button type="submit" disabled={busy} variant="primary">
      {submitLabel}
    </Button>
    {extra}
  </form>
)
