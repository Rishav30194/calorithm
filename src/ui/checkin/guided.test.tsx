import { render as renderBare, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { CheckinState } from '@/data/checkins'
import { type CheckinFields, runCheckin } from '@/domain/checkin'
import { addDays } from '@/domain/dates'
import { formatKcal, formatProtein, formatWeight } from '@/domain/format'
import { strings } from '@/strings'

import { ToastProvider } from '../kit/Toast'
import { CheckinView } from './CheckinView'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const render = (ui: ReactElement) => renderBare(ui, { wrapper: ToastProvider })
const text = strings.checkin
const guided = text.guided
const locale = 'en-GB'

// Synthetic history: 5 weeks of weigh-ins easing from 84 to 82 kg, and 2,100 kcal on each
// day, all marked complete, with a previous check-in a week ago.
const today = '2026-11-21'
const days = Array.from({ length: 35 }, (_, at) => addDays(today, at - 35))
const previous = {
  date: addDays(today, -7),
  maintenanceKcal: 2500,
  kcalTarget: 2000,
  proteinTargetG: 150,
  trendWeightKg: 82.5,
  goalRateRequestedKgPerWeek: -0.5,
  goalRateAppliedKgPerWeek: -0.5,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
  floorApplied: false,
  rateCapped: false,
  goalMode: null,
  targetWeightKg: null,
}
const outcome = runCheckin({
  today,
  weighIns: days.map((date, at) => ({ date, kg: 84 - (2 * at) / 34 })),
  days: days.map((date) => ({ date, kcal: 2100, complete: true })),
  previous,
  body: { heightCm: 180, birthDate: '1990-04-12', sex: 'male', activityLevel: 'moderate' },
  settings: {
    goalRateKgPerWeek: -0.5,
    targetWeightKg: null,
    proteinGPerKg: 1.8,
    calorieFloorKcal: 1200,
  },
})
if (outcome.kind !== 'ready') throw new Error('the synthetic check-in should be ready')
const checkin = outcome.checkin

const dueState = (ready: CheckinFields): CheckinState => ({
  latest: null,
  due: true,
  unit: 'kg',
  outcome: { kind: 'ready', checkin: ready },
  goalStart: null,
  latestGoalStart: null,
})

const open = async (ready: CheckinFields, onSave = vi.fn(async () => {})) => {
  const user = userEvent.setup()
  const view = render(<CheckinView state={dueState(ready)} locale={locale} onSave={onSave} />)
  await user.click(screen.getByRole('button', { name: guided.start }))
  const sheet = screen.getByRole('dialog', { name: guided.title })
  return { user, sheet, onSave, view }
}

// The step's heading has focus, and the sheet says where it is.
const expectStep = (sheet: HTMLElement, title: string, at: number, of: number) => {
  const heading = within(sheet).getByRole('heading', { level: 3, name: title })
  expect(heading).toHaveFocus()
  expect(sheet).toHaveTextContent(guided.step(String(at), String(of)))
}

describe('the guided check-in', () => {
  it('is an adaptive, updated check-in for the synthetic history', () => {
    expect(checkin).toMatchObject({ status: 'updated', method: 'adaptive' })
  })

  // Phase 35's second criterion: each step's numbers are the domain's output for the same data.
  it('walks four steps showing the domain’s numbers, then saves that check-in', async () => {
    const { user, sheet, onSave } = await open(checkin)

    expectStep(sheet, guided.steps.week, 1, 4)
    expect(within(sheet).queryByRole('button', { name: guided.back })).toBeNull()
    expect(sheet).toHaveTextContent(formatWeight(checkin.trendWeightKg, 'kg', locale))
    expect(sheet).toHaveTextContent(
      text.perDay(formatKcal(checkin.averageIntakeKcal ?? Number.NaN, locale)),
    )
    expect(sheet).toHaveTextContent(
      guided.intakeDays(String(checkin.completeDaysInWindow), String(checkin.windowDays)),
    )
    expect(sheet).toHaveTextContent(guided.completeOf(String(checkin.completeDaysInWeek)))

    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expectStep(sheet, guided.steps.estimate, 2, 4)
    expect(sheet).toHaveTextContent(text.perDay(formatKcal(checkin.maintenanceKcal, locale)))

    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expectStep(sheet, guided.steps.targets, 3, 4)
    expect(sheet).toHaveTextContent(formatKcal(checkin.kcalTarget, locale))
    expect(sheet).toHaveTextContent(formatProtein(checkin.proteinTargetG, locale))

    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expectStep(sheet, guided.steps.save, 4, 4)
    expect(sheet).toHaveTextContent(formatKcal(checkin.kcalTarget, locale))
    expect(sheet).toHaveTextContent(formatProtein(checkin.proteinTargetG, locale))
    expect(sheet).toHaveTextContent(text.perDay(formatKcal(checkin.maintenanceKcal, locale)))
    expect(within(sheet).queryByRole('button', { name: guided.next })).toBeNull()

    await user.click(within(sheet).getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith(checkin)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByRole('status')).toHaveTextContent(text.saved)
  })

  it('shows on its save step what Plan’s targets card shows for the same check-in', async () => {
    const { user, sheet } = await open(checkin)
    for (let step = 1; step < 4; step++) {
      await user.click(within(sheet).getByRole('button', { name: guided.next }))
    }
    const saveStep = within(sheet).getByRole('region', { name: guided.steps.save })
    const fromSheet = within(saveStep)
      .getAllByRole('definition')
      .slice(0, 2)
      .map((value) => value.textContent)

    render(
      <CheckinView
        state={{ ...dueState(checkin), latest: checkin, due: false, outcome: null }}
        locale={locale}
        onSave={vi.fn()}
      />,
    )
    const card = screen.getByRole('region', { name: text.targets })
    const fromCard = within(card)
      .getAllByRole('definition')
      .map((value) => value.textContent)
    expect(fromSheet).toEqual(fromCard)
  })

  it('goes back a step from the header, focusing that step’s heading', async () => {
    const { user, sheet } = await open(checkin)
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    await user.click(within(sheet).getByRole('button', { name: guided.back }))
    expectStep(sheet, guided.steps.estimate, 2, 4)
  })

  it('says why a skipped week counts no days, then saves the same targets in two steps', async () => {
    const skipped: CheckinFields = {
      ...checkin,
      status: 'skipped',
      skipReason: 'too_few_complete_days',
      method: null,
      rawMaintenanceKcal: null,
      trendChangeKg: null,
      windowDays: null,
      completeDaysInWindow: null,
      averageIntakeKcal: null,
      completeDaysInWeek: 2,
    }
    const { user, sheet, onSave } = await open(skipped)
    expectStep(sheet, guided.steps.week, 1, 2)
    expect(sheet).toHaveTextContent(text.skipped('2'))
    expect(sheet).not.toHaveTextContent(guided.averageIntake)

    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expectStep(sheet, guided.steps.save, 2, 2)
    expect(sheet).toHaveTextContent(formatKcal(skipped.kcalTarget, locale))
    expect(sheet).toHaveTextContent(guided.saveSkipped)
    await user.click(within(sheet).getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith(skipped)
  })

  it('stays open with an alert when the save fails', async () => {
    const failing = vi.fn(async () => {
      throw new Error('offline')
    })
    const { user, sheet } = await open(checkin, failing)
    for (let step = 1; step < 4; step++) {
      await user.click(within(sheet).getByRole('button', { name: guided.next }))
    }
    await user.click(within(sheet).getByRole('button', { name: text.save }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(text.failed)
    expect(screen.getByRole('dialog', { name: guided.title })).toBeInTheDocument()
  })

  it('closes without saving, giving focus back to Start', async () => {
    const { user, sheet, onSave } = await open(checkin)
    await user.click(within(sheet).getByRole('button', { name: guided.close }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: guided.start })).toHaveFocus()
  })

  it('keeps showing the check-in it opened with when the screen’s data changes', async () => {
    const { user, sheet, view } = await open(checkin)
    view.rerender(
      <CheckinView
        state={dueState({ ...checkin, maintenanceKcal: checkin.maintenanceKcal + 300 })}
        locale={locale}
        onSave={vi.fn()}
      />,
    )
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expect(sheet).toHaveTextContent(text.perDay(formatKcal(checkin.maintenanceKcal, locale)))
  })

  // From /code-review: Next and Save sat in one place, so a quick second tap on Next saved.
  it('doesn’t save on a double tap of Next before the last step', async () => {
    const { user, sheet, onSave } = await open(checkin)
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    await user.dblClick(within(sheet).getByRole('button', { name: guided.next }))
    expectStep(sheet, guided.steps.save, 4, 4)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('closes when the check-in it shows is no longer due, as when another device saved it', async () => {
    const { view, onSave } = await open(checkin)
    view.rerender(
      <CheckinView
        state={{ ...dueState(checkin), latest: checkin, due: false, outcome: null }}
        locale={locale}
        onSave={onSave}
      />,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('clears a failed save’s alert on leaving the save step', async () => {
    const failing = vi.fn(async () => {
      throw new Error('offline')
    })
    const { user, sheet } = await open(checkin, failing)
    for (let step = 1; step < 4; step++) {
      await user.click(within(sheet).getByRole('button', { name: guided.next }))
    }
    await user.click(within(sheet).getByRole('button', { name: text.save }))
    expect(await within(sheet).findByRole('alert')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: guided.back }))
    await user.click(within(sheet).getByRole('button', { name: guided.next }))
    expect(within(sheet).queryByRole('alert')).toBeNull()
  })

  it('moves focus to the new last check-in once saved, since Start is gone', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn(async () => {})
    const { rerender } = render(
      <CheckinView state={dueState(checkin)} locale={locale} onSave={onSave} />,
    )
    await user.click(screen.getByRole('button', { name: guided.start }))
    for (let step = 1; step < 4; step++) {
      await user.click(screen.getByRole('button', { name: guided.next }))
    }
    await user.click(screen.getByRole('button', { name: text.save }))
    // The saved check-in arrives as the latest, and none is due.
    rerender(
      <CheckinView
        state={{ ...dueState(checkin), latest: checkin, due: false, outcome: null }}
        locale={locale}
        onSave={onSave}
      />,
    )
    expect(screen.getByText(text.last('21 November 2026')).parentElement).toHaveFocus()
  })
})

// The saved row can reach the screen before the save resolves, closing the sheet first.
it('still moves focus to the new last check-in when the save’s row arrives first', async () => {
  const user = userEvent.setup()
  const saved = { ...dueState(checkin), latest: checkin, due: false, outcome: null }
  let show: (state: CheckinState) => void = () => {}
  const onSave = vi.fn(async () => {
    show(saved)
  })
  const { rerender } = render(
    <CheckinView state={dueState(checkin)} locale={locale} onSave={onSave} />,
  )
  show = (state) => rerender(<CheckinView state={state} locale={locale} onSave={onSave} />)
  await user.click(screen.getByRole('button', { name: guided.start }))
  for (let step = 1; step < 4; step++) {
    await user.click(screen.getByRole('button', { name: guided.next }))
  }
  await user.click(screen.getByRole('button', { name: text.save }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText(text.last('21 November 2026')).parentElement).toHaveFocus()
  expect(await screen.findByRole('status')).toHaveTextContent(text.saved)
})
