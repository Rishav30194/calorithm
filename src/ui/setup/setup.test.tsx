import { render as renderBare, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lightFormat } from 'date-fns'
import type { ReactElement } from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { GoalBasis } from '@/data/checkins'
import type { SaveProfileResult, SetUnitsResult, Units } from '@/data/profile'
import type { ProfileViewState } from '@/data/profileHooks'
import type { SetWeighInResult } from '@/data/weights'
import type { ProfileSettings } from '@/domain/profile'
import type { WeighIn } from '@/domain/trend'
import { strings } from '@/strings'

import { ToastProvider } from '../kit/Toast'
import { Shell } from '../Shell'
import { SetupScreen } from './SetupScreen'

// The screen's data hooks, replaced so each test sets what they give.
const data = vi.hoisted(() => ({
  units: 'metric' as Units,
  setUnits: vi.fn(async (_units: Units): Promise<SetUnitsResult> => ({ ok: true })),
  profile: { kind: 'loading' } as ProfileViewState,
  saveProfile: vi.fn(
    async (_changes: Partial<ProfileSettings>, _today: string): Promise<SaveProfileResult> => ({
      ok: true,
    }),
  ),
  skip: vi.fn(async (_today: string) => {}),
  weighIns: [] as WeighIn[],
  setWeighIn: vi.fn(
    async (weighIn: WeighIn): Promise<SetWeighInResult> => ({
      ok: true,
      row: {
        id: 'w1',
        user_id: 'u1',
        date: weighIn.date,
        weight_kg: weighIn.kg,
        updated_at: '',
        client_updated_at: '',
        deleted_at: null,
        schema_version: 1,
      },
    }),
  ),
  basis: { maintenanceKcal: null, trendWeightKg: 80, floorKcal: 1200 } as GoalBasis,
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
vi.mock('@/data/weightHooks', () => ({
  useWeightUnit: () => 'kg',
  useWeighIns: () => data.weighIns,
  useWeightActions: () => ({ set: data.setWeighIn, remove: vi.fn() }),
}))
vi.mock('@/data/checkinHooks', () => ({
  useWeekPlan: () => null,
  useGoalBasis: () => data.basis,
}))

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

const complete: ProfileSettings = {
  ...empty,
  heightCm: 175,
  birthDate: '1990-04-12',
  sex: 'female',
  activityLevel: 'light',
  targetWeightKg: 80,
}

const button = (name: string) => screen.getByRole('button', { name })
const stepHeading = () => screen.getByRole('heading', { level: 2 })
const weightField = () => screen.getByLabelText(strings.weight.weight('kg'))

// Units, then the profile filled in and saved, to the weigh-in.
const toWeighIn = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(button(text.next))
  await fillProfile(user)
  await user.click(button(text.next))
  await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.weighIn))
}

// On from the weigh-in, which keeps the latest one saved.
const toGoal = async (user: ReturnType<typeof userEvent.setup>) => {
  await toWeighIn(user)
  await user.click(button(text.next))
  await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
}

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
  data.weighIns = []
  data.setWeighIn.mockClear()
  data.basis = { maintenanceKcal: null, trendWeightKg: 80, floorKcal: 1200 }
})

describe('SetupScreen', () => {
  it('opens on units, with its heading focused and no way back', () => {
    open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(text.title)
    expect(stepHeading()).toHaveTextContent(text.steps.units)
    expect(stepHeading()).toHaveFocus()
    expect(screen.getByText(text.step('1', '4'))).toBeInTheDocument()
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
    expect(screen.getByText(text.step('2', '4'))).toBeInTheDocument()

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

  it('needs a weight while none is saved', async () => {
    const user = open()
    await toWeighIn(user)
    expect(stepHeading()).toHaveFocus()
    expect(screen.getByText(text.step('3', '4'))).toBeInTheDocument()
    await user.click(button(text.next))
    expect(weightField()).toHaveAccessibleDescription(/Enter a weight between/)
    expect(stepHeading()).toHaveTextContent(text.steps.weighIn)
    expect(data.setWeighIn).not.toHaveBeenCalled()
  })

  it('saves a weight without a toast, moves to the goal, and clears the field', async () => {
    const user = open()
    await toWeighIn(user)
    await user.type(weightField(), '80.4')
    await user.click(button(text.next))

    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    expect(data.setWeighIn).toHaveBeenCalledWith({ date: localDay(), kg: 80.4 })
    expect(screen.queryByText(strings.weight.saved)).not.toBeInTheDocument()
    await user.click(button(text.back))
    expect(weightField()).toHaveValue('')
  })

  it('names the latest weigh-in, and keeps it when the field is left empty', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 81.2 }]
    const user = open()
    await toWeighIn(user)
    expect(weightField()).toHaveAccessibleDescription(/^Latest weigh-in: 81\.2 kg, /)
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    expect(data.setWeighIn).not.toHaveBeenCalled()
  })

  it('needs a weight for a picked day, even with one saved', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = open()
    await toWeighIn(user)
    await user.click(
      screen.getByRole('button', { name: `${strings.weight.day} ${strings.weight.today}` }),
    )
    await user.clear(screen.getByLabelText(strings.weight.day))
    await user.type(screen.getByLabelText(strings.weight.day), '2026-01-04')
    await user.click(button(text.next))
    expect(weightField()).toHaveAccessibleDescription(/Enter a weight between/)
    expect(stepHeading()).toHaveTextContent(text.steps.weighIn)
  })

  it('asks before leaving a weight typed after the step’s save', async () => {
    const user = openInShell()
    await toWeighIn(user)
    await user.type(weightField(), '80')
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    await user.click(button(text.back))
    await user.type(weightField(), '79')
    await user.click(button(text.skip))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/setup')
  })

  it('starts Keep at a new trend after the weigh-in is changed', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = open()
    await toGoal(user)
    expect(screen.getByLabelText(strings.profile.keepWeight('kg'))).toHaveValue('80')
    await user.click(button(text.back))
    data.basis = { maintenanceKcal: null, trendWeightKg: 85, floorKcal: 1200 }
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    expect(screen.getByLabelText(strings.profile.keepWeight('kg'))).toHaveValue('85')
  })

  it('says a weight replaces today’s only once one is typed', async () => {
    data.weighIns = [{ date: localDay(), kg: 80 }]
    const user = open()
    await toWeighIn(user)
    expect(weightField()).toHaveAccessibleDescription(/^Latest weigh-in: 80 kg, today\./)
    expect(screen.queryByText(strings.weight.replaces)).not.toBeInTheDocument()
    await user.type(weightField(), '79')
    expect(screen.getByText(strings.weight.replaces)).toBeInTheDocument()
  })

  it('shows only the goal’s own fields, with Keep at the trend weight', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = open()
    await toGoal(user)
    expect(stepHeading()).toHaveFocus()
    expect(screen.getByText(text.step('4', '4'))).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: strings.profile.maintain })).toBeChecked()
    expect(screen.getByLabelText(strings.profile.keepWeight('kg'))).toHaveValue('80')
    expect(screen.queryByLabelText(strings.profile.protein)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(strings.profile.calorieFloor)).not.toBeInTheDocument()
    expect(screen.queryByText(strings.profile.goalPreview)).not.toBeInTheDocument()
  })

  it('refuses a goal weight behind the trend', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = open()
    await toGoal(user)
    await user.click(screen.getByRole('radio', { name: strings.profile.lose }))
    await user.type(screen.getByLabelText(strings.profile.goalAmount('kg')), '0.5')
    await user.type(screen.getByLabelText(strings.profile.goalWeight('kg')), '85')
    await user.click(button(text.done))
    expect(screen.getByLabelText(strings.profile.goalWeight('kg'))).toHaveAccessibleDescription(
      /below your trend weight/,
    )
    expect(data.saveProfile).toHaveBeenCalledOnce()
  })

  it('stays on the goal offline, and keeps Skip', async () => {
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = open()
    await toGoal(user)
    data.saveProfile.mockResolvedValueOnce({ ok: false, reason: 'offline' })
    await user.click(button(text.done))
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.profile.offline)
    expect(stepHeading()).toHaveTextContent(text.steps.goal)
    expect(button(text.skip)).toBeInTheDocument()
  })

  // Until the setup ends in the first targets (phase 37, PR 3), Done also stops it opening by
  // itself, as Skip does.
  it('saves each step, then opens Plan with Done without asking to leave', async () => {
    const user = openInShell()
    await toWeighIn(user)
    await user.type(weightField(), '80')
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    const entries = window.history.length
    await user.click(button(text.done))

    await waitFor(() => expect(window.location.hash).toBe('#/plan'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(data.saveProfile).toHaveBeenCalledTimes(2)
    expect(data.saveProfile).toHaveBeenLastCalledWith(
      { goalRateKgPerWeek: 0, targetWeightKg: 80 },
      localDay(),
    )
    expect(data.setWeighIn).toHaveBeenCalledOnce()
    expect(data.skip).toHaveBeenCalledWith(localDay())
    expect(window.history.length).toBe(entries)
  })

  it('moves on without saving what’s already saved', async () => {
    data.profile = { kind: 'ready', view: { settings: complete, unit: 'kg' } }
    data.weighIns = [{ date: '2026-01-05', kg: 80 }]
    const user = openInShell()
    await user.click(button(text.next))
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.weighIn))
    await user.click(button(text.next))
    await waitFor(() => expect(stepHeading()).toHaveTextContent(text.steps.goal))
    await user.click(button(text.done))

    await waitFor(() => expect(window.location.hash).toBe('#/plan'))
    expect(data.saveProfile).not.toHaveBeenCalled()
    expect(data.setWeighIn).not.toHaveBeenCalled()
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
