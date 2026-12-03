import { useState } from 'react'

import type { FailedChange, OutboxSummary, OutboxView } from '@/data/DataProvider'
import type { DiscardOutcome } from '@/data/sync/discard'
import type { SyncStatus } from '@/data/sync/engine'
import { formatAgo, formatCount } from '@/domain/format'
import { strings } from '@/strings'

type Props = {
  status: SyncStatus
  outbox: OutboxView
  now: number
  locale: string
  onDiscard: (seq: number) => Promise<DiscardOutcome>
}

const lastSyncedLine = (status: SyncStatus, now: number, locale: string): string => {
  if (status.state === 'update_required') return strings.update.title
  if (status.state === 'syncing') return strings.sync.syncing
  if (status.lastSyncedAt === null) return strings.sync.neverSynced
  return strings.sync.lastSynced(formatAgo(now - status.lastSyncedAt, locale))
}

const Refused = ({
  change,
  onDiscard,
}: {
  change: FailedChange
  onDiscard: Props['onDiscard']
}) => {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const discard = async () => {
    setPending(true)
    setError(null)
    const result = await onDiscard(change.seq)
    setPending(false)
    if (result.status === 'retry_later') setError(strings.sync.discardOffline)
    if (result.status === 'needs_auth') setError(strings.sync.signedOut)
  }
  return (
    <li className="flex flex-col gap-2 rounded-card border border-border p-3">
      <p>{strings.sync.failedReason(change.message)}</p>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={discard}
        disabled={pending}
        className="min-h-11 self-start rounded-control border border-control px-4 font-medium disabled:opacity-60"
      >
        {pending ? strings.sync.discarding : strings.sync.discard}
      </button>
    </li>
  )
}

// "Everything is synced" only after a sync succeeded, with nothing waiting or refused.
const allSynced = (status: SyncStatus, outbox: OutboxSummary): boolean =>
  status.state === 'idle' &&
  status.problem === null &&
  status.lastSyncedAt !== null &&
  outbox.pending === 0 &&
  outbox.failed.length === 0

export const SyncPanel = ({ status, outbox, now, locale, onDiscard }: Props) => {
  const summary = outbox.state === 'loaded' ? outbox.summary : null
  const failed: FailedChange[] = summary?.failed ?? []
  const problem = status.state === 'update_required' ? null : status.problem
  return (
    <section aria-labelledby="sync-title" className="flex flex-col gap-2">
      <h2 id="sync-title" className="text-heading font-semibold">
        {strings.sync.title}
      </h2>
      <p>{lastSyncedLine(status, now, locale)}</p>
      {outbox.state === 'loading' && <p className="text-muted">{strings.sync.checking}</p>}
      {outbox.state === 'failed' && (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p className="text-danger">{strings.sync.outboxFailed}</p>
          <button
            type="button"
            onClick={outbox.retry}
            className="min-h-11 rounded-control border border-control px-4 font-medium"
          >
            {strings.sync.retry}
          </button>
        </div>
      )}
      {summary !== null && summary.pending > 0 && (
        <p className="text-muted">
          {strings.sync.waiting(formatCount(summary.pending, locale), summary.pending === 1)}
        </p>
      )}
      {summary !== null && allSynced(status, summary) && (
        <p className="text-muted">{strings.sync.allSynced}</p>
      )}
      {problem === 'offline' && <p className="text-muted">{strings.sync.offline}</p>}
      {problem === 'signed_out' && <p className="text-danger">{strings.sync.signedOut}</p>}
      {failed.length > 0 && (
        <>
          <h3 className="mt-2 font-semibold">{strings.sync.failedTitle}</h3>
          <ul className="flex flex-col gap-2">
            {failed.map((change) => (
              <Refused key={change.seq} change={change} onDiscard={onDiscard} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
