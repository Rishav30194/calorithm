import type { ExportReminder as Reminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { Card } from '../kit/Card'

type Props = { reminder: Reminder; locale: string }

// The Your data screen's note while a backup is due, above Export data (decision 0085).
export const ExportReminder = ({ reminder, locale }: Props) => {
  const text = strings.exportReminder
  return (
    <Card as="p">
      {reminder.kind === 'never'
        ? text.never
        : text.stale(longDate(reminder.lastExportDay, locale))}
    </Card>
  )
}
