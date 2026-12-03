import { render as renderBare, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { CheckinState } from '@/data/checkins'
import type { CheckinFields } from '@/domain/checkin'
import { strings } from '@/strings'
import { ToastProvider } from '../kit/Toast'
import { TargetProgress } from '../log/TargetProgress'
import { CheckinView } from './CheckinView'

// Toasts need the provider the shell puts around every screen.
const render = (ui: ReactElement) => renderBare(ui, { wrapper: ToastProvider })

const text = strings.checkin

const updated: CheckinFields = {
  date: '2026-11-21',
  status: 'updated',
  skipReason: null,
  method: 'adaptive',
  previousMaintenanceKcal: 2500,
  rawMaintenanceKcal: 2300,
  maintenanceKcal: 2400,
  kcalTarget: 1850,
  proteinTargetG: 147.6,
  trendWeightKg: 82,
  trendChangeKg: -1.2,
  windowDays: 28,
  completeDaysInWindow: 24,
  averageIntakeKcal: 2070,
  completeDaysInWeek: 6,
  goalRateRequestedKgPerWeek: -0.5,
  goalRateAppliedKgPerWeek: -0.5,
  proteinGPerKg: 1.8,
  calorieFloorKcal: 1200,
  floorApplied: false,
  rateCapped: false,
  goalMode: null,
  targetWeightKg: null,
}

const skipped: CheckinFields = {
  ...updated,
  status: 'skipped',
  skipReason: 'too_few_complete_days',
  method: null,
  previousMaintenanceKcal: 2500,
  rawMaintenanceKcal: null,
  maintenanceKcal: 2500,
  trendChangeKg: null,
  windowDays: null,
  completeDaysInWindow: null,
  averageIntakeKcal: null,
  completeDaysInWeek: 2,
}

const due = (checkin: CheckinFields): CheckinState => ({
  latest: null,
  due: true,
  unit: 'kg',
  outcome: { kind: 'ready', checkin },
})

const setup = (state: CheckinState) => {
  const onSave = vi.fn(async () => {})
  render(<CheckinView state={state} locale="en-GB" onSave={onSave} />)
  return { onSave, user: userEvent.setup() }
}

describe('CheckinView', () => {
  it('shows the estimate, how it changed and was made, and the targets, then saves', async () => {
    const { onSave, user } = setup(due(updated))
    expect(screen.getByText(text.perDay('2,400 kcal'))).toBeInTheDocument()
    expect(screen.getByText(text.down('100 kcal', '2,500 kcal'))).toBeInTheDocument()
    expect(
      screen.getByText(text.adaptive('24', '28', text.trendDown('1.2 kg'))),
    ).toBeInTheDocument()
    expect(screen.getByText('1,850 kcal')).toBeInTheDocument()
    expect(screen.getByText('147.6 g')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith(updated)
    expect(await screen.findByRole('status')).toHaveTextContent(text.saved)
  })

  it('says a first estimate came from the formula', () => {
    setup(
      due({
        ...updated,
        method: 'formula',
        previousMaintenanceKcal: null,
        trendChangeKg: null,
        windowDays: null,
        completeDaysInWindow: null,
        averageIntakeKcal: null,
      }),
    )
    expect(screen.getByText(text.first)).toBeInTheDocument()
    expect(screen.getByText(text.formula)).toBeInTheDocument()
  })

  it('names each safety limit applied', () => {
    setup(
      due({
        ...updated,
        kcalTarget: 1200,
        floorApplied: true,
        goalRateRequestedKgPerWeek: -1,
        goalRateAppliedKgPerWeek: -0.82,
        rateCapped: true,
      }),
    )
    expect(screen.getByText(text.floorApplied('1,200 kcal'))).toBeInTheDocument()
    // Two decimals, as stored: 0.8 would read above 1% of an 81 kg trend.
    expect(screen.getByText(text.rateCapped('0.82 kg'))).toBeInTheDocument()
  })

  // Phase 5 criterion: a week with fewer than 4 complete days leaves targets unchanged and
  // says why.
  it('says why a skipped week leaves the targets unchanged', () => {
    setup(due(skipped))
    expect(screen.getByText(text.skipped('2'))).toBeInTheDocument()
    expect(screen.queryByText(text.estimate)).toBeNull()
    expect(screen.getByText('1,850 kcal')).toBeInTheDocument()
  })

  it('rounds a capped rate in pounds down, so it never reads above the cap', () => {
    setup({
      ...due({
        ...updated,
        goalRateRequestedKgPerWeek: -1,
        goalRateAppliedKgPerWeek: -0.82,
        rateCapped: true,
      }),
      unit: 'lb',
    })
    // 0.82 kg is 1.8078 lb.
    expect(screen.getByText(text.rateCapped('1.8 lb'))).toBeInTheDocument()
  })

  // The saved message is a toast now, which goes by itself (src/ui/kit/kit.test.tsx); a failed
  // save's message stays until the next check-in becomes due.
  it('clears a failed save’s message when a new check-in becomes due', async () => {
    const onSave = vi.fn(async () => {
      throw new Error('offline')
    })
    const { rerender } = render(<CheckinView state={due(updated)} locale="en-GB" onSave={onSave} />)
    await userEvent.setup().click(screen.getByRole('button', { name: text.save }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.failed)

    rerender(
      <CheckinView
        state={due({ ...updated, date: '2026-11-28' })}
        locale="en-GB"
        onSave={onSave}
      />,
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('points to what a blocked check-in needs', () => {
    setup({
      latest: null,
      due: true,
      unit: 'kg',
      outcome: { kind: 'blocked', reason: 'no_weigh_ins' },
    })
    expect(screen.getByText(text.noWeighIns)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: text.goToWeight })).toHaveAttribute('href', '#/weight')
  })

  it('shows the last check-in and when the next is due, with nothing to save', () => {
    setup({ latest: updated, due: false, unit: 'kg', outcome: null })
    expect(screen.getByText(text.last('21 November 2026'), { exact: false })).toBeInTheDocument()
    expect(screen.getByText(text.next('28 November 2026'), { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.save })).toBeNull()
  })
})

// Phase 19 (decision 0033).
describe('CheckinView with higher-calorie days', () => {
  it('lists the week’s targets by day', () => {
    render(
      <CheckinView
        state={due(updated)}
        locale="en-GB"
        onSave={vi.fn()}
        calorieDays={{ days: 96, extraKcal: 400 }}
      />,
    )
    // 1850 with Saturday and Sunday at +400: the other five days give 160 each.
    const week = screen.getByRole('region', { name: text.week })
    expect(week).toHaveTextContent('Mon1,690 kcal')
    expect(week).toHaveTextContent('Sun2,250 kcal')
  })

  it('says when the floor trims the extra', () => {
    render(
      <CheckinView
        state={due({ ...updated, kcalTarget: 1300 })}
        locale="en-GB"
        onSave={vi.fn()}
        calorieDays={{ days: 96, extraKcal: 400 }}
      />,
    )
    expect(screen.getByText(text.weekTrimmed('250 kcal'))).toBeInTheDocument()
  })

  it('says every day is the same when the target sits on the floor', () => {
    render(
      <CheckinView
        state={due({ ...updated, kcalTarget: 1200, floorApplied: true })}
        locale="en-GB"
        onSave={vi.fn()}
        calorieDays={{ days: 96, extraKcal: 400 }}
      />,
    )
    const week = screen.getByRole('region', { name: text.week })
    expect(week).toHaveTextContent(text.weekNone)
    expect(week).not.toHaveTextContent('Mon')
  })

  it('shows no week with no days chosen', () => {
    render(
      <CheckinView
        state={due(updated)}
        locale="en-GB"
        onSave={vi.fn()}
        calorieDays={{ days: 0, extraKcal: 0 }}
      />,
    )
    expect(screen.queryByRole('region', { name: text.week })).toBeNull()
  })
})

describe('TargetProgress', () => {
  it('shows the day’s intake against each target', () => {
    render(
      <TargetProgress
        total={{ kcal: 950, proteinG: 80.5 }}
        targets={{ kcal: 1900, proteinG: 147.6 }}
        locale="en-GB"
      />,
    )
    expect(screen.getByText(strings.targets.progress('950 kcal', '1,900 kcal'))).toBeInTheDocument()
    expect(screen.getByText(strings.targets.progress('80.5 g', '147.6 g'))).toBeInTheDocument()
  })

  it('points to the check-in before the first one', () => {
    render(<TargetProgress total={{ kcal: 0, proteinG: 0 }} targets={null} locale="en-GB" />)
    expect(screen.getByRole('link', { name: strings.targets.goToCheckin })).toHaveAttribute(
      'href',
      '#/checkin',
    )
  })
})

// Phase 18 (decision 0035): the trend is 82 kg.
describe('CheckinView goal', () => {
  const goalText = () => screen.getByRole('region', { name: text.goal })

  it('shows nothing without a target weight', () => {
    setup(due(updated))
    expect(screen.queryByRole('region', { name: text.goal })).not.toBeInTheDocument()
  })

  // Hand-computed: 7 kg at 0.5 kg a week is 98 days from 21 November 2026, 27 February 2027.
  it('shows the goal, the rate, and the projected date', () => {
    setup(due({ ...updated, goalMode: 'toward_goal', targetWeightKg: 75 }))
    expect(goalText()).toHaveTextContent(text.towardGoal('75 kg', '0.5 kg'))
    expect(goalText()).toHaveTextContent(text.projected('27 February 2027'))
  })

  // Hand-computed: the band around 80 kg is 78.8 to 81.2 kg, and 82 kg is above it.
  it('explains a slow rate back to the band, then holding inside it', () => {
    const returning = {
      ...updated,
      goalMode: 'returning' as const,
      targetWeightKg: 80,
      goalRateRequestedKgPerWeek: -0.2,
      goalRateAppliedKgPerWeek: -0.2,
    }
    const { unmount } = render(
      <CheckinView state={due(returning)} locale="en-GB" onSave={vi.fn()} />,
    )
    expect(goalText()).toHaveTextContent(text.returningDown('82 kg', '81.2 kg', '0.2 kg'))
    unmount()

    const inside = {
      ...returning,
      goalMode: 'maintaining' as const,
      targetWeightKg: 81,
      goalRateRequestedKgPerWeek: 0,
      goalRateAppliedKgPerWeek: 0,
    }
    setup(due(inside))
    // Hand-computed: the band around 81 kg is 79.78 to 82.22 kg, shown with one decimal.
    expect(goalText()).toHaveTextContent(text.maintaining('82 kg', '79.8 kg', '82.2 kg'))
    expect(goalText()).not.toHaveTextContent('Projected')
  })

  it('says when the goal is reached', () => {
    setup(
      due({
        ...updated,
        goalMode: 'goal_reached',
        targetWeightKg: 82.5,
        goalRateRequestedKgPerWeek: 0,
        goalRateAppliedKgPerWeek: 0,
      }),
    )
    // Hand-computed: 1.5% of 82.5 kg is 1.24 kg, so 81.26 to 83.74 kg.
    expect(goalText()).toHaveTextContent(text.goalReached('82.5 kg', '81.3 kg', '83.7 kg'))
  })
})

describe('CheckinView goal under the floor or in a skipped week', () => {
  // Hand-computed: 1,850 − 2,400 is 550 kcal under maintenance, 0.5 kg a week, unchanged;
  // at a floor of 2,100, 300 kcal under, 0.27 kg a week, and 7 kg takes 181.5, so 182 days
  // from 21 November 2026, 22 May 2027.
  it('projects at the rate the floor leaves', () => {
    setup(
      due({
        ...updated,
        goalMode: 'toward_goal',
        targetWeightKg: 75,
        calorieFloorKcal: 2100,
        kcalTarget: 2100,
        floorApplied: true,
      }),
    )
    const goal = screen.getByRole('region', { name: text.goal })
    expect(goal).toHaveTextContent(text.towardGoal('75 kg', '0.27 kg'))
    expect(goal).toHaveTextContent(text.projected('22 May 2027'))
  })

  it('shows no goal section in a skipped week', () => {
    setup(due({ ...skipped, goalMode: 'toward_goal', targetWeightKg: 75 }))
    expect(screen.queryByRole('region', { name: text.goal })).not.toBeInTheDocument()
  })
})

// Phase 17: eaten or left.
describe('TargetProgress eaten and left', () => {
  const targets = { kcal: 2000, proteinG: 150 }
  const progress = strings.targets

  it('shows what’s left, or how far over, and reports the choice', async () => {
    const onViewChange = vi.fn()
    const { rerender } = render(
      <TargetProgress
        total={{ kcal: 1200, proteinG: 160.4 }}
        targets={targets}
        locale="en-GB"
        view="eaten"
        onViewChange={onViewChange}
      />,
    )
    expect(screen.getByText(progress.progress('1,200 kcal', '2,000 kcal'))).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('radio', { name: progress.left }))
    expect(onViewChange).toHaveBeenCalledWith('left')

    rerender(
      <TargetProgress
        total={{ kcal: 1200, proteinG: 160.4 }}
        targets={targets}
        locale="en-GB"
        view="left"
        onViewChange={onViewChange}
      />,
    )
    expect(screen.getByRole('radio', { name: progress.left })).toBeChecked()
    expect(screen.getByText(progress.leftOf('800 kcal', '2,000 kcal'))).toBeInTheDocument()
    expect(screen.getByText(progress.overBy('10.4 g', '150 g'))).toBeInTheDocument()
  })

  it('offers no toggle without a handler', () => {
    render(<TargetProgress total={{ kcal: 0, proteinG: 0 }} targets={targets} locale="en-GB" />)
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })
})
