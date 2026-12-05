import type { ExportReminder as Reminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { ButtonLink } from '../kit/Button'
import { Card } from '../kit/Card'
import { routeHref } from '../routes'

type Props = { reminder: Reminder; locale: string }

// A quiet note under the check-in (phase 28): it matters, but less than the targets.
export const ExportReminder = ({ reminder, locale }: Props) => {
  const text = strings.exportReminder
  return (
    <Card as="aside" label={strings.backup.title} className="flex flex-col gap-1">
      <p className="text-caption text-muted">
        {reminder.kind === 'never'
          ? text.never
          : text.stale(longDate(reminder.lastExportDay, locale))}
      </p>
      <ButtonLink
        href={routeHref({ tab: 'settings', screen: 'setting', section: 'data' })}
        variant="quiet"
        tone="accent"
        className="-mx-2 self-start"
      >
        {text.link}
      </ButtonLink>
    </Card>
  )
}
