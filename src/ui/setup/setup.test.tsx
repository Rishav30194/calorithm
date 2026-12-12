import { render as renderBare, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lightFormat } from 'date-fns'
import type { ReactElement } from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SetUnitsResult, Units } from '@/data/profile'
import type { ProfileViewState } from '@/data/profileHooks'
import type { ProfileSettings } from '@/domain/profile'
import { strings } from '@/strings'

import { ToastProvider } from '../kit/Toast'
import { Shell } from '../Shell'
import { SetupScreen } from './SetupScreen'

// The screen's data hooks, replaced so each test sets what they give.
const data = vi.hoisted(() => ({
  units: 'metric' as Units,
  setUnits: vi.fn(async (_units: Units): Promise<SetUnitsResult> => ({ ok: true })),
  profile: { kind: 'loading' } as ProfileViewState,
  saveProfile: vi.fn(async () => ({ ok: true as const })),
  skip: vi.fn(async (_today: string) => {}),
}))

vi.mock('@/data/DataProvider', () => ({
  useUnits: () => data.units,
  useSetUnits: () => data.setUnits,
}))
vi.mock('@/data/profileHooks', () => ({
  useProfileView: () => data.profile,
  useSaveProfile: () => data.saveProfile,
}))
vi.mock('@/data/setupHooks', () => ({ useSkipSetup: () => data.skip }))

const render = (ui: ReactElement) => renderBare(ui, { wrapper: ToastProvider })

const text = strings.setup

const empty: ProfileSettings = {
  heightCm: null,
  birthDate: null,
  sex: null,
  activityLevel: null,
  goalRateKgPerWeek: 0,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
  calorieDays: null,
  targetWeightKg: null,
}

const ready: ProfileViewState = { kind: 'ready', view: { settings: empty, unit: 'kg' } }

const open = () => {
  render(<SetupScreen locale="en-GB" />)
  return userEvent.setup()
}

// Inside the shell, which unmounts the setup when the address leaves it, and whose leave guard
// asks before leaving a changed form (decision 0051).
const openInShell = () => {
  renderBare(
    <Shell
      email="setup.user@calorithm.test"
      signOut={{
        state: { step: 'idle' },
        start: vi.fn(async () => {}),
        confirm: vi.fn(),
        cancel: vi.fn(),
        unsentFile: vi.fn(() => ({ name: 'unsent.json', contents: '{}' })),
        deleteAccount: vi.fn(async () => ({ ok: true as const })),
      }}
      setupScreen={<SetupScreen locale="en-GB" />}
    />,
  )
  return userEvent.setup()
}

const fillProfile = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(strings.profile.heightCm), '175')
  await user.type(screen.getByLabelText(strings.profile.birthDate), '1990-04-12')
  await user.click(screen.getByLabelText(strings.profile.female))
  await user.click(screen.getByLabelText(strings.profile.activityLevels.light))
}

const localDay = () => lightFormat(new Date(), 'yyyy-MM-dd')

const button = (name: string) => screen.getByRole('button', { name })
const stepHeading = () => screen.getByRole('heading', { level: 2 })

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

beforeEach(() => {
  window.location.hash = '#/setup'
  data.units = 'metric'
  data.profile = ready
  data.setUnits.mockClear()
  data.saveProfile.mockClear()
  data.skip.mockClear()
})

describe('SetupScreen', () => {
  it('opens on units, with its heading focused and no way back', () => {
    open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(text.title)
    expect(stepHeading()).toHaveTextContent(text.steps.units)
    expect(stepHeading()).toHaveFocus()
    expect(screen.getByText(text.step('1', '2'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.back })).not.toBeInTheDocument()
    expect(button(text.skip)).toBeInTheDocument()
  })

  it('saves a unit as it’s chosen', async () => {
    const user = open()
    await user.click(screen.getByRole('radio', { name: strings.units.imperial }))
    expect(data.setUnits).toHaveBeenCalledWith('imperial')
  })

  it('moves to the profile with Next, and back to units with Back', async () => {
    const user = open()
    await user.click(button(text.next))
    expect(stepHeading()).toHaveTextContent(text.steps.profile)
    expect(stepHeading()).toHaveFocus()
    expect(screen.getByText(text.step('2', '2'))).toBeInTheDocument()

    await user.click(button(text.back))
    expect(stepHeading()).toHaveTextContent(text.steps.units)
    expect(stepHeading()).toHaveFocus()
    expect(screen.queryByRole('button', { name: text.back })).not.toBeInTheDocument()
  })

  it('keeps what was typed in the profile after going back', async () => {
    const user = open()
    await user.click(button(text.next))
    await user.type(screen.getByLabelText(strings.profile.heightCm), '175')
    await user.click(button(text.back))
    await user.click(button(text.next))
    expect(screen.getByLabelText(strings.profile.heightCm)).toHaveValue('175')
  })

  // Until the setup ends in the first targets (phase 37, PR 3), Done also stops it opening by
  // itself, as Skip does.
  it('saves the profile with Done, then opens Plan without asking to leave', async () => {
    const user = openInShell()
    await user.click(button(text.next))
    await fillProfile(user)
    const entries = window.history.length
    await user.click(button(text.done))

    await waitFor(() => expect(window.location.hash).toBe('#/plan'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(data.saveProfile).toHaveBeenCalledOnce()
    expect(data.skip).toHaveBeenCalledWith(localDay())
    expect(window.history.length).toBe(entries)
  })

  it('says why the profile can’t be shown, and keeps Skip', async () => {
    data.profile = { kind: 'unavailable', reason: 'offline', retry: vi.fn() }
    const user = open()
    await user.click(button(text.next))
    expect(screen.getByRole('alert')).toHaveTextContent(strings.profile.unavailable)
    expect(button(text.skip)).toBeInTheDocument()
  })

  it('remembers a skip for today once it opens the log, in place of the setup', async () => {
    const user = openInShell()
    const entries = window.history.length
    await user.click(button(text.skip))
    await waitFor(() => expect(window.location.hash).toBe('#/log'))
    expect(data.skip).toHaveBeenCalledWith(localDay())
    expect(window.history.length).toBe(entries)
  })

  it('remembers no skip while asking to leave typed changes, and one once left', async () => {
    const user = openInShell()
    await user.click(button(text.next))
    await user.type(screen.getByLabelText(strings.profile.heightCm), '175')
    await user.click(button(text.skip))

    const ask = await screen.findByRole('dialog')
    await user.click(within(ask).getByRole('button', { name: strings.leave.stay }))
    expect(window.location.hash).toBe('#/setup')
    expect(stepHeading()).toHaveTextContent(text.steps.profile)
    expect(data.skip).not.toHaveBeenCalled()

    await user.click(button(text.skip))
    const again = await screen.findByRole('dialog')
    await user.click(within(again).getByRole('button', { name: strings.leave.leave }))
    await waitFor(() => expect(window.location.hash).toBe('#/log'))
    expect(data.skip).toHaveBeenCalledOnce()
  })
})
