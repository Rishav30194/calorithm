import type { OutboxView } from '@/data/DataProvider'
import type { SyncStatus } from '@/data/sync/engine'
import { formatAgo, formatCount } from '@/domain/format'
import { strings } from '@/strings'

import { InfoRow, LinkRow } from './kit/ListRow'
import { routeHref } from './routes'

// formatAgo's smallest unit; under it, the time reads "now".
const MINUTE = 60_000

type Props = { status: SyncStatus; outbox: OutboxView; now: number; locale: string }

// The row's text, and whether it opens the Sync screen: only for a problem there that the
// screen explains or fixes (decision 0088). Null where the row keeps its description.
const rowState = ({
  status,
  outbox,
  now,
  locale,
}: Props): { text: string; opens: boolean } | null => {
  // The signed-in app shows Update required in place of the shell, so this never draws.
  if (status.state === 'update_required') return null
  const badge = strings.sync.badge
  const problem = (text: string) => ({ text, opens: true })
  const plain = (text: string) => ({ text, opens: false })
  // Counts only once they load, so the row never shows one it doesn't have yet.
  const summary = outbox.state === 'loaded' ? outbox.summary : null
  const failed = summary?.failed.length ?? 0
  if (failed > 0) return problem(badge.failed(formatCount(failed, locale), failed === 1))
  if (status.problem === 'signed_out') return problem(badge.signedOut)
  if (outbox.state === 'failed') return problem(badge.unknown)
  const pending = summary?.pending ?? 0
  if (status.problem === 'offline') {
    return plain(badge.offline(pending > 0 ? formatCount(pending, locale) : null))
  }
  if (status.state === 'syncing') return plain(strings.sync.syncing)
  if (pending > 0) return plain(strings.sync.row.waiting(formatCount(pending, locale)))
  if (status.lastSyncedAt === null) return plain(strings.sync.neverSynced)
  const elapsed = now - status.lastSyncedAt
  if (elapsed < MINUTE) return plain(strings.sync.row.justSynced)
  return plain(strings.sync.row.synced(formatAgo(elapsed, locale)))
}

const href = routeHref({ tab: 'settings', screen: 'setting', section: 'sync' })

// Sync's row in the Settings list: its status, as a link only while there's a problem.
export const SyncRow = (props: Props) => {
  const { title, detail } = strings.settings.sections.sync
  const state = rowState(props)
  if (state === null) return <LinkRow title={title} detail={detail} href={href} />
  return state.opens ? (
    <LinkRow title={title} value={state.text} href={href} stack />
  ) : (
    <InfoRow title={title} value={state.text} />
  )
}
