import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { FailedChange, OutboxView } from '@/data/DataProvider'
import type { SetUnitsResult } from '@/data/profile'
import type { DiscardOutcome } from '@/data/sync/discard'
import type { SyncStatus } from '@/data/sync/engine'
import { strings } from '@/strings'

import { SyncBadge } from './SyncBadge'
import { SyncPanel } from './SyncPanel'
import { SyncRow } from './SyncRow'
import { UnitsSetting } from './UnitsSetting'
import { UpdateRequired } from './UpdateRequired'

const now = Date.parse('2026-11-20T10:00:00.000Z')
const synced: SyncStatus = { state: 'idle', lastSyncedAt: now - 5 * 60_000, problem: null }
const offline: SyncStatus = { state: 'idle', lastSyncedAt: null, problem: 'offline' }
const refused: FailedChange = {
  seq: 7,
  table: 'profile',
  code: '23514',
  message: 'violates check constraint',
}

const box = (pending: number, failed: FailedChange[] = []): OutboxView => ({
  state: 'loaded',
  summary: { pending, failed },
})
const loading: OutboxView = { state: 'loading' }

const failedRead: OutboxView = { state: 'failed', retry: () => {} }
const expired: SyncStatus = { ...synced, problem: 'signed_out' }

describe('SyncBadge', () => {
  it.each<[string, SyncStatus, OutboxView]>([
    ['everything is synced', synced, box(0)],
    ['the outbox is still loading, rather than a count it doesn’t have', offline, loading],
  ])('shows nothing when %s', (_, status, outbox) => {
    const { container } = render(<SyncBadge status={status} outbox={outbox} locale="en-GB" />)
    expect(container).toBeEmptyDOMElement()
  })

  // A failed outbox read still says the session expired or the device is offline, which need
  // no counts.
  it.each<[string, SyncStatus, OutboxView, string, string]>([
    ['offline with the changes waiting', offline, box(2), 'en-GB', strings.sync.badge.offline('2')],
    [
      'offline, counted in the locale’s digits',
      offline,
      box(1234),
      'de-DE',
      'Offline · 1.234 waiting',
    ],
    [
      'refused changes first',
      offline,
      box(2, [refused]),
      'en-GB',
      strings.sync.badge.failed('1', true),
    ],
    [
      'a paused sync when the session expired',
      expired,
      box(0),
      'en-GB',
      strings.sync.badge.signedOut,
    ],
    [
      'an expired session, though the outbox read failed',
      expired,
      failedRead,
      'en-GB',
      strings.sync.badge.signedOut,
    ],
    [
      'offline, though the outbox read failed',
      offline,
      failedRead,
      'en-GB',
      strings.sync.badge.offline(null),
    ],
    [
      'an unknown status when the outbox read failed',
      synced,
      failedRead,
      'en-GB',
      strings.sync.badge.unknown,
    ],
  ])('shows %s', (_, status, outbox, locale, text) => {
    render(<SyncBadge status={status} outbox={outbox} locale={locale} />)
    expect(screen.getByRole('status')).toHaveTextContent(text)
  })
})

// Phase 36 (decision 0088): Sync's row in Settings shows the status, and opens the Sync screen
// only while there's a problem.
describe('SyncRow', () => {
  const renderRow = (status: SyncStatus, outbox: OutboxView, locale = 'en-US') =>
    render(
      <ul>
        <SyncRow status={status} outbox={outbox} now={now} locale={locale} />
      </ul>,
    )
  const syncing: SyncStatus = { ...synced, state: 'syncing' }

  // Neither a count nor a finished sync is claimed until the changes waiting load.
  it.each<[string, SyncStatus, OutboxView, string, string?]>([
    ['when it last synced', synced, box(0), 'Synced 5 minutes ago'],
    [
      'just now for under a minute, never "Synced now"',
      { ...synced, lastSyncedAt: now - 59_000 },
      box(0),
      'Synced just now',
    ],
    [
      'when nothing has synced yet',
      { state: 'idle', lastSyncedAt: null, problem: null },
      box(0),
      'Not synced yet',
    ],
    ['the changes waiting', synced, box(3), '3 waiting'],
    ['the changes waiting while a sync sends them', syncing, box(3), '3 waiting'],
    [
      'the changes waiting in the locale’s digits and grouping',
      synced,
      box(1200),
      '1.200 waiting',
      'de-DE',
    ],
    ['it’s syncing while a sync runs with nothing waiting', syncing, box(0), 'Syncing…'],
    ['it’s offline', offline, box(0), 'Offline'],
    ['it’s offline, with the changes waiting', offline, box(2), 'Offline · 2 waiting'],
    ['it’s checking while the changes waiting load', synced, loading, 'Checking…'],
    ['it’s offline while the changes waiting load', offline, loading, 'Offline'],
    ['it’s syncing while the changes waiting load', syncing, loading, 'Syncing…'],
  ])('says %s, as a plain row', (_, status, outbox, text, locale) => {
    renderRow(status, outbox, locale)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('listitem')).toHaveTextContent(`Sync ${text}`)
  })

  it.each<[string, SyncStatus, OutboxView, string]>([
    ['refused changes, ahead of being offline', offline, box(2, [refused]), 'Sync 1 sync problem'],
    ['an expired session', expired, box(0), 'Sync Sync paused'],
    ['changes waiting that couldn’t be read', synced, failedRead, 'Sync Sync status unknown'],
    [
      'changes waiting that couldn’t be read while offline, saying offline as the badge does',
      offline,
      failedRead,
      'Sync Offline',
    ],
  ])('opens the Sync screen for %s', (_, status, outbox, name) => {
    renderRow(status, outbox)
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '#/settings/sync')
  })
})

describe('SyncPanel', () => {
  const panelWith = (overrides: Partial<Parameters<typeof SyncPanel>[0]> = {}) => (
    <SyncPanel
      status={synced}
      outbox={box(0)}
      now={now}
      locale="en-GB"
      onDiscard={async () => ({ status: 'done' })}
      {...overrides}
    />
  )
  const panel = (overrides: Partial<Parameters<typeof SyncPanel>[0]> = {}) =>
    render(panelWith(overrides))

  it('says when it last synced', () => {
    panel()
    expect(screen.getByText(strings.sync.lastSynced('5 minutes ago'))).toBeInTheDocument()
    expect(screen.getByText(strings.sync.allSynced)).toBeInTheDocument()
  })

  it('explains being offline and counts the changes waiting', () => {
    panel({ status: offline, outbox: box(3) })
    expect(screen.getByText(strings.sync.neverSynced)).toBeInTheDocument()
    expect(screen.getByText(strings.sync.waiting('3', false))).toBeInTheDocument()
    expect(screen.getByText(strings.sync.offline)).toBeInTheDocument()
  })

  it('only says everything is synced after a sync succeeded with no problem', () => {
    const { rerender } = panel({ status: offline })
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()

    rerender(panelWith({ status: { state: 'idle', lastSyncedAt: null, problem: null } }))
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
  })

  // The outbox count loads after the first render; until then the panel can't know.
  it('says it’s checking, not that everything is synced, until the outbox loads', () => {
    const { rerender } = panel({ outbox: loading })
    expect(screen.getByText(strings.sync.checking)).toBeInTheDocument()
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
    expect(screen.getByText(strings.sync.lastSynced('5 minutes ago'))).toBeInTheDocument()

    rerender(panelWith({ outbox: box(1) }))
    expect(screen.queryByText(strings.sync.checking)).not.toBeInTheDocument()
    expect(screen.getByText(strings.sync.waiting('1', true))).toBeInTheDocument()
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
  })

  it('shows a failed outbox read with Try again, and never as everything synced', async () => {
    const retry = vi.fn()
    panel({ outbox: { state: 'failed', retry } })
    expect(screen.getByRole('alert')).toHaveTextContent(strings.sync.outboxFailed)
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.sync.retry }))
    expect(retry).toHaveBeenCalled()
  })

  it('lists refused changes with their reason and discards one', async () => {
    const onDiscard = vi.fn(async (): Promise<DiscardOutcome> => ({ status: 'done' }))
    panel({ outbox: box(0, [refused]), onDiscard })

    expect(screen.getByText(strings.sync.failedReason(refused.message))).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: strings.sync.discard }))

    expect(onDiscard).toHaveBeenCalledWith(7)
  })

  it.each<[string, DiscardOutcome, string]>([
    ['needs the network when offline', { status: 'retry_later' }, strings.sync.discardOffline],
    [
      'needs a new sign-in once the session expired',
      { status: 'needs_auth' },
      strings.sync.signedOut,
    ],
  ])('says a discard %s, and offers it again', async (_, outcome, message) => {
    panel({ outbox: box(0, [refused]), onDiscard: async () => outcome })

    await userEvent.setup().click(screen.getByRole('button', { name: strings.sync.discard }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: strings.sync.discard })).toBeEnabled()
  })
})

describe('UnitsSetting', () => {
  it('shows the current units and reports a change', async () => {
    const onChange = vi.fn(async (): Promise<SetUnitsResult> => ({ ok: true }))
    render(<UnitsSetting units="metric" onChange={onChange} />)

    expect(screen.getByRole('radio', { name: strings.units.metric })).toBeChecked()
    await userEvent.setup().click(screen.getByRole('radio', { name: strings.units.imperial }))

    expect(onChange).toHaveBeenCalledWith('imperial')
    expect(screen.getByRole('radio', { name: strings.units.imperial })).toBeChecked()
  })

  // Phase 36: a segmented control, named for screen readers by the hidden legend.
  it('draws the choice as one segmented control', () => {
    render(<UnitsSetting units="metric" onChange={async () => ({ ok: true })} />)
    const group = screen.getByRole('group', { name: strings.units.legend })
    for (const radio of within(group).getAllByRole('radio')) {
      expect(radio).toHaveClass('sr-only')
      expect(radio.closest('label')).toHaveClass('rounded-segment')
    }
  })

  it.each<[string, () => Promise<SetUnitsResult>, string]>([
    [
      'can’t be made offline',
      async () => ({ ok: false, reason: 'offline' }),
      strings.units.offline,
    ],
    [
      'finds the session expired',
      async () => ({ ok: false, reason: 'signed_out' }),
      strings.sync.signedOut,
    ],
    [
      'fails to save',
      async () => {
        throw new Error('quota exceeded')
      },
      strings.units.failed,
    ],
  ])(
    'goes back to the saved units and explains when the change %s',
    async (_, onChange, message) => {
      render(<UnitsSetting units="metric" onChange={onChange} />)

      await userEvent.setup().click(screen.getByRole('radio', { name: strings.units.imperial }))

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(screen.getByRole('group', { name: strings.units.legend })).toHaveAccessibleDescription(
        message,
      )
      expect(screen.getByRole('radio', { name: strings.units.metric })).toBeChecked()
    },
  )
})

describe('UpdateRequired', () => {
  it('starts the update once and shows progress', async () => {
    const onUpdate = vi.fn(() => new Promise<void>(() => {}))
    render(<UpdateRequired onUpdate={onUpdate} />)

    expect(screen.getByRole('heading', { name: strings.update.title })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: strings.update.button }))

    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: strings.update.updating })).toBeDisabled()
  })
})
