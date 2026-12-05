import type { ExportReminder as Reminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { ButtonLink } from '../kit/Button'
import { routeHref } from '../routes'

type Props = { reminder: Reminder; locale: string }

export const ExportReminder = ({ reminder, locale }: Props) => {
  const text = strings.exportReminder
  return (
    <aside
      aria-label={strings.backup.title}
      className="flex flex-col gap-2 rounded-card border border-border p-3"
    >
      <p>
        {reminder.kind === 'never'
          ? text.never
          : text.stale(longDate(reminder.lastExportDay, locale))}
      </p>
      <ButtonLink
        href={routeHref({ tab: 'settings', screen: 'setting', section: 'data' })}
        className="self-start"
      >
        {text.link}
      </ButtonLink>
    </aside>
  )
}
