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

describe('SyncBadge', () => {
  it('shows nothing when everything is synced', () => {
    const { container } = render(<SyncBadge status={synced} outbox={box(0)} locale="en-GB" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows offline with the number of changes waiting', () => {
    render(<SyncBadge status={offline} outbox={box(2)} locale="en-GB" />)
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.offline('2'))
  })

  it('puts refused changes first', () => {
    render(<SyncBadge status={offline} outbox={box(2, [refused])} locale="en-GB" />)
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.failed('1', true))
  })

  it('shows a paused sync when the session expired', () => {
    const status: SyncStatus = { state: 'idle', lastSyncedAt: null, problem: 'signed_out' }
    render(<SyncBadge status={status} outbox={box(0)} locale="en-GB" />)
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.signedOut)
  })

  it('shows nothing until the outbox loads, rather than a count it doesn’t have', () => {
    const { container } = render(<SyncBadge status={offline} outbox={loading} locale="en-GB" />)
    expect(container).toBeEmptyDOMElement()
  })
})

// Phase 36 (decision 0088): Sync's row in Settings shows the status, and opens the Sync screen
// only while there's a problem.
describe('SyncRow', () => {
  const renderRow = (status: SyncStatus, outbox: OutboxView) =>
    render(
      <ul>
        <SyncRow status={status} outbox={outbox} now={now} locale="en-US" />
      </ul>,
    )
  const plain = (text: string) => {
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('listitem')).toHaveTextContent(`Sync ${text}`)
  }
  const opens = (name: string) =>
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '#/settings/sync')

  it('says when it last synced, as a plain row', () => {
    renderRow(synced, box(0))
    plain('Synced 5 minutes ago')
  })

  it('says it synced just now for under a minute, never "Synced now"', () => {
    renderRow({ ...synced, lastSyncedAt: now - 59_000 }, box(0))
    plain('Synced just now')
  })

  it('says when nothing has synced yet', () => {
    renderRow({ state: 'idle', lastSyncedAt: null, problem: null }, box(0))
    plain('Not synced yet')
  })

  it('counts the changes waiting until they go, even while a sync sends them', () => {
    const { unmount } = renderRow(synced, box(3))
    plain('3 waiting')
    unmount()
    renderRow({ ...synced, state: 'syncing' }, box(3))
    plain('3 waiting')
  })

  it('says it’s syncing while a sync runs with nothing waiting', () => {
    renderRow({ ...synced, state: 'syncing' }, box(0))
    plain('Syncing…')
  })

  it('says it’s offline, with any changes waiting', () => {
    const { unmount } = renderRow(offline, box(0))
    plain('Offline')
    unmount()
    renderRow(offline, box(2))
    plain('Offline · 2 waiting')
  })

  it('opens the Sync screen for refused changes, ahead of being offline', () => {
    renderRow(offline, box(2, [refused]))
    opens('Sync 1 sync problem')
  })

  it('opens the Sync screen when the session expired', () => {
    renderRow({ ...synced, problem: 'signed_out' }, box(0))
    opens('Sync Sync paused')
  })

  it('opens the Sync screen when the changes waiting couldn’t be read', () => {
    renderRow(synced, { state: 'failed', retry: vi.fn() })
    opens('Sync Sync status unknown')
  })

  it('says offline, as the badge does, when offline and the changes waiting couldn’t be read', () => {
    renderRow(offline, { state: 'failed', retry: vi.fn() })
    opens('Sync Offline')
  })

  it('claims neither a count nor a finished sync until the changes waiting load', () => {
    const { unmount } = renderRow(synced, loading)
    plain('Checking…')
    unmount()
    const offlineRow = renderRow(offline, loading)
    plain('Offline')
    offlineRow.unmount()
    renderRow({ ...synced, state: 'syncing' }, loading)
    plain('Syncing…')
  })

  it('formats the count with the locale’s digits and grouping', () => {
    render(
      <ul>
        <SyncRow status={synced} outbox={box(1200)} now={now} locale="de-DE" />
      </ul>,
    )
    plain('1.200 waiting')
  })
})

describe('counts', () => {
  it('format with the locale’s digits and grouping', () => {
    render(<SyncBadge status={offline} outbox={box(1234)} locale="de-DE" />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline · 1.234 waiting')
  })
})

describe('a failed outbox read', () => {
  it('still says the session expired or the device is offline, which need no counts', () => {
    const failed: OutboxView = { state: 'failed', retry: vi.fn() }
    const expired: SyncStatus = { ...synced, problem: 'signed_out' }
    const { rerender } = render(<SyncBadge status={expired} outbox={failed} locale="en-GB" />)
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.signedOut)
    rerender(<SyncBadge status={offline} outbox={failed} locale="en-GB" />)
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.offline(null))
  })

  it('shows in the badge as an unknown status', () => {
    render(
      <SyncBadge status={synced} outbox={{ state: 'failed', retry: vi.fn() }} locale="en-GB" />,
    )
    expect(screen.getByRole('status')).toHaveTextContent(strings.sync.badge.unknown)
  })

  it('shows in the panel with Try again, and never as everything synced', async () => {
    const retry = vi.fn()
    render(
      <SyncPanel
        status={synced}
        outbox={{ state: 'failed', retry }}
        now={now}
        locale="en-GB"
        onDiscard={async () => ({ status: 'done' })}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(strings.sync.outboxFailed)
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.sync.retry }))
    expect(retry).toHaveBeenCalled()
  })
})

describe('SyncPanel', () => {
  const panel = (overrides: Partial<Parameters<typeof SyncPanel>[0]> = {}) =>
    render(
      <SyncPanel
        status={synced}
        outbox={box(0)}
        now={now}
        locale="en-GB"
        onDiscard={async () => ({ status: 'done' })}
        {...overrides}
      />,
    )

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

    const neverSynced: SyncStatus = { state: 'idle', lastSyncedAt: null, problem: null }
    rerender(
      <SyncPanel
        status={neverSynced}
        outbox={box(0)}
        now={now}
        locale="en-GB"
        onDiscard={async () => ({ status: 'done' })}
      />,
    )
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
  })

  // The outbox count loads after the first render; until then the panel can't know.
  it('says it’s checking, not that everything is synced, until the outbox loads', () => {
    const { rerender } = panel({ outbox: loading })
    expect(screen.getByText(strings.sync.checking)).toBeInTheDocument()
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
    expect(screen.getByText(strings.sync.lastSynced('5 minutes ago'))).toBeInTheDocument()

    rerender(
      <SyncPanel
        status={synced}
        outbox={box(1)}
        now={now}
        locale="en-GB"
        onDiscard={async () => ({ status: 'done' })}
      />,
    )
    expect(screen.queryByText(strings.sync.checking)).not.toBeInTheDocument()
    expect(screen.getByText(strings.sync.waiting('1', true))).toBeInTheDocument()
    expect(screen.queryByText(strings.sync.allSynced)).not.toBeInTheDocument()
  })

  it('lists refused changes with their reason and discards one', async () => {
    const onDiscard = vi.fn(async (): Promise<DiscardOutcome> => ({ status: 'done' }))
    panel({ outbox: box(0, [refused]), onDiscard })

    expect(screen.getByText(strings.sync.failedReason(refused.message))).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: strings.sync.discard }))

    expect(onDiscard).toHaveBeenCalledWith(7)
  })

  it('says a discard needs the network when offline', async () => {
    panel({ outbox: box(0, [refused]), onDiscard: async () => ({ status: 'retry_later' }) })

    await userEvent.setup().click(screen.getByRole('button', { name: strings.sync.discard }))

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.sync.discardOffline)
    expect(screen.getByRole('button', { name: strings.sync.discard })).toBeEnabled()
  })

  it('says to sign in again when a discard finds the session expired', async () => {
    panel({ outbox: box(0, [refused]), onDiscard: async () => ({ status: 'needs_auth' }) })

    await userEvent.setup().click(screen.getByRole('button', { name: strings.sync.discard }))

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.sync.signedOut)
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

  it('goes back to the saved units and explains when the change can’t be made offline', async () => {
    render(
      <UnitsSetting units="metric" onChange={async () => ({ ok: false, reason: 'offline' })} />,
    )

    await userEvent.setup().click(screen.getByRole('radio', { name: strings.units.imperial }))

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.units.offline)
    expect(screen.getByRole('group', { name: strings.units.legend })).toHaveAccessibleDescription(
      strings.units.offline,
    )
    expect(screen.getByRole('radio', { name: strings.units.metric })).toBeChecked()
  })

  it('goes back to the saved units when saving fails', async () => {
    render(
      <UnitsSetting
        units="metric"
        onChange={async () => {
          throw new Error('quota exceeded')
        }}
      />,
    )

    await userEvent.setup().click(screen.getByRole('radio', { name: strings.units.imperial }))

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.units.failed)
    expect(screen.getByRole('radio', { name: strings.units.metric })).toBeChecked()
  })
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
