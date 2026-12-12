import { render as renderBare, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { CheckinState } from '@/data/checkins'
import type { CheckinFields } from '@/domain/checkin'
import { strings } from '@/strings'
import { ToastProvider } from '../kit/Toast'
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

const due = (
  checkin: CheckinFields,
  goalStart: CheckinState['goalStart'] = null,
): CheckinState => ({
  latest: null,
  due: true,
  unit: 'kg',
  outcome: { kind: 'ready', checkin },
  goalStart,
  latestGoalStart: null,
})

// A saved check-in, shown as Plan's cards until the next is due.
const shown = (
  checkin: CheckinFields,
  goalStart: CheckinState['goalStart'] = null,
): CheckinState => ({
  latest: checkin,
  due: false,
  unit: 'kg',
  outcome: null,
  goalStart,
  latestGoalStart: goalStart,
})

const setup = (state: CheckinState) => {
  const onSave = vi.fn(async () => {})
  render(<CheckinView state={state} locale="en-GB" onSave={onSave} />)
  return { onSave, user: userEvent.setup() }
}

describe('CheckinView', () => {
  it('shows the estimate, how it changed and was made, and the targets', () => {
    setup(shown(updated))
    expect(screen.getByText(text.perDay('2,400 kcal'))).toBeInTheDocument()
    expect(screen.getByText(text.down('100 kcal', '2,500 kcal'))).toBeInTheDocument()
    expect(
      screen.getByText(text.adaptive('24', '28', text.trendDown('1.2 kg'))),
    ).toBeInTheDocument()
    expect(screen.getByText('1,850 kcal')).toBeInTheDocument()
    expect(screen.getByText('147.6 g')).toBeInTheDocument()
  })

  it('puts the targets in their own card and how the estimate was made behind a disclosure', () => {
    setup(shown(updated))
    const targets = screen.getByRole('region', { name: text.targets })
    expect(targets).toHaveTextContent('1,850 kcal')
    expect(targets).toHaveTextContent('147.6 g')
    const how = screen.getByText(text.adaptive('24', '28', text.trendDown('1.2 kg')))
    const details = how.closest('details')
    expect(details).not.toBeNull()
    expect(details?.open).toBe(false)
    expect(details?.querySelector('summary')).toHaveTextContent(text.howWorkedOut)
  })

  it('says a first estimate came from the formula', () => {
    setup(
      shown({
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
      shown({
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
    setup(shown(skipped))
    expect(screen.getByText(text.skipped('2'))).toBeInTheDocument()
    expect(screen.queryByText(text.estimate)).toBeNull()
    expect(screen.getByText('1,850 kcal')).toBeInTheDocument()
  })

  it('rounds a capped rate in pounds down, so it never reads above the cap', () => {
    setup({
      ...shown({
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

  it('points to what a blocked check-in needs', () => {
    setup({
      latest: null,
      due: true,
      unit: 'kg',
      outcome: { kind: 'blocked', reason: 'no_weigh_ins' },
      goalStart: null,
      latestGoalStart: null,
    })
    expect(screen.getByText(text.noWeighIns)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: text.goToWeight })).toHaveAttribute('href', '#/weight')
  })

  it('shows the last check-in and when the next is due, with nothing to save', () => {
    setup({
      latest: updated,
      due: false,
      unit: 'kg',
      outcome: null,
      goalStart: null,
      latestGoalStart: null,
    })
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
        state={shown(updated)}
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
        state={shown({ ...updated, kcalTarget: 1300 })}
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
        state={shown({ ...updated, kcalTarget: 1200, floorApplied: true })}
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
        state={shown(updated)}
        locale="en-GB"
        onSave={vi.fn()}
        calorieDays={{ days: 0, extraKcal: 0 }}
      />,
    )
    expect(screen.queryByRole('region', { name: text.week })).toBeNull()
  })
})

// Phase 18 (decision 0035): the trend is 82 kg.
describe('CheckinView goal', () => {
  const goalText = () => screen.getByRole('region', { name: text.goal })

  it('shows nothing without a target weight', () => {
    setup(shown(updated))
    expect(screen.queryByRole('region', { name: text.goal })).not.toBeInTheDocument()
  })

  // Hand-computed: 7 kg at 0.5 kg a week is 98 days from 21 November 2026, 27 February 2027.
  it('shows the goal, the rate, and the projected date', () => {
    setup(shown({ ...updated, goalMode: 'toward_goal', targetWeightKg: 75 }))
    expect(goalText()).toHaveTextContent(text.towardGoal('75 kg', '0.5 kg'))
    expect(goalText()).toHaveTextContent(text.projected('27 February 2027'))
  })

  // Phase 28 (decision 0055): hand-computed, 82 kg is 2 of the 9 kg from 84 to 75 kg, 22.2%.
  it('draws the line from where the goal began, with the trend marked, and says so', () => {
    setup(
      shown(
        { ...updated, goalMode: 'toward_goal', targetWeightKg: 75 },
        { date: '2026-10-31', trendWeightKg: 84 },
      ),
    )
    expect(goalText()).toHaveTextContent(text.started('84 kg', '31 October 2026'))
    const line = screen.getByText(text.lineStart('84 kg')).closest('[aria-hidden="true"]')
    expect(line).toHaveTextContent(text.lineGoal('75 kg'))
    expect(line).toHaveTextContent(text.lineTrend('82 kg'))
    const marker = screen.getByText(text.lineTrend('82 kg'))
    expect(Number.parseFloat(marker.style.left)).toBeCloseTo(22.22, 1)
  })

  it('draws no line toward a goal without a start', () => {
    setup(shown({ ...updated, goalMode: 'toward_goal', targetWeightKg: 75 }))
    expect(screen.queryByText(text.lineStart('82 kg'))).toBeNull()
    expect(goalText()).not.toHaveTextContent('Started from')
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
      <CheckinView state={shown(returning)} locale="en-GB" onSave={vi.fn()} />,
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
    setup(shown(inside))
    // Hand-computed: the band around 81 kg is 79.78 to 82.22 kg, shown with one decimal.
    expect(goalText()).toHaveTextContent(text.maintaining('82 kg', '79.8 kg', '82.2 kg'))
    expect(goalText()).not.toHaveTextContent('Projected')
    // The line shows the band's ends and the trend inside it, and no start.
    const line = screen.getByText(text.lineTrend('82 kg')).closest('[aria-hidden="true"]')
    expect(line).toHaveTextContent('79.8 kg')
    expect(line).toHaveTextContent('82.2 kg')
    expect(line).not.toHaveTextContent('Start')
  })

  it('says when the goal is reached', () => {
    setup(
      shown({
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
      shown({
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
    setup(shown({ ...skipped, goalMode: 'toward_goal', targetWeightKg: 75 }))
    expect(screen.queryByRole('region', { name: text.goal })).not.toBeInTheDocument()
  })
})

// Phase 35, PR 2: the header's Plan is the one title, and each part is a card with its own
// level-2 heading.
describe('Plan overview', () => {
  const blocked = (reason: 'no_weigh_ins' | 'profile_incomplete'): CheckinState => ({
    latest: null,
    due: true,
    unit: 'kg',
    outcome: { kind: 'blocked', reason },
    goalStart: null,
    latestGoalStart: null,
  })
  const goal: CheckinFields = { ...updated, goalMode: 'toward_goal', targetWeightKg: 75 }
  const start = { date: '2026-10-03', trendWeightKg: 86 }
  // The regions in order, each a card named by its own heading.
  const cards = () =>
    screen.getAllByRole('region').map((region) => {
      expect(region).toHaveClass('bg-surface')
      const heading = within(region).getByRole('heading', { level: 2 })
      expect(region).toHaveAccessibleName(heading.textContent ?? '')
      return heading.textContent
    })

  it('has no heading of its own above the cards', () => {
    setup({
      latest: updated,
      due: false,
      unit: 'kg',
      outcome: null,
      goalStart: null,
      latestGoalStart: null,
    })
    expect(screen.queryByRole('heading', { name: 'Weekly check-in' })).toBeNull()
  })

  it('shows the dates, then the targets, estimate, and goal as cards when not due', () => {
    setup({
      latest: goal,
      due: false,
      unit: 'kg',
      outcome: null,
      goalStart: start,
      latestGoalStart: start,
    })
    expect(cards()).toEqual([text.targets, text.estimate, text.goal])
    const estimate = screen.getByRole('region', { name: text.estimate })
    expect(estimate).toHaveTextContent(text.perDay('2,400 kcal'))
    expect(within(estimate).getByText(text.howWorkedOut)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: text.goal })).toHaveTextContent(
      text.towardGoal('75 kg', '0.5 kg'),
    )
    // The dates come first, before any card.
    const last = screen.getByText(text.last('21 November 2026'))
    const targets = screen.getByRole('region', { name: text.targets })
    expect(last.compareDocumentPosition(targets) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText(text.next('28 November 2026'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.save })).toBeNull()
  })

  // Phase 35, PR 3: the ready card starts the guided check-in, and the latest check-in's cards
  // hold until it's saved.
  it('puts a ready card with Start first while due, then the latest check-in’s cards', () => {
    setup({
      latest: goal,
      due: true,
      unit: 'kg',
      outcome: { kind: 'ready', checkin: { ...updated, date: '2026-11-28', kcalTarget: 1700 } },
      goalStart: null,
      latestGoalStart: start,
    })
    expect(cards()).toEqual([text.readyTitle, text.targets, text.estimate, text.goal])
    const ready = screen.getByRole('region', { name: text.readyTitle })
    expect(ready).toHaveTextContent(text.readyBody)
    expect(within(ready).getByRole('button', { name: text.guided.start })).toBeInTheDocument()
    // The latest's targets and date, with no next date while one is due.
    expect(screen.getByRole('region', { name: text.targets })).toHaveTextContent('1,850 kcal')
    expect(screen.getByText(text.last('21 November 2026'))).toBeInTheDocument()
    expect(screen.queryByText(/^Next check-in/)).toBeNull()
    expect(screen.getByRole('region', { name: text.goal })).toHaveTextContent(
      text.started('86 kg', '3 October 2026'),
    )
    expect(screen.queryByRole('button', { name: text.save })).toBeNull()
  })

  it('shows only the ready card before the first check-in', () => {
    setup(due(updated))
    expect(cards()).toEqual([text.readyTitle])
  })

  it.each([
    ['no_weigh_ins', text.noWeighIns, text.goToWeight, '#/weight'],
    ['profile_incomplete', text.profileIncomplete, text.goToProfile, '#/settings/profile'],
  ] as const)(
    'says what a check-in blocked by %s needs, in one card',
    (reason, says, link, href) => {
      setup(blocked(reason))
      expect(cards()).toEqual([text.blockedTitle])
      const card = screen.getByRole('region', { name: text.blockedTitle })
      expect(card).toHaveTextContent(says)
      expect(within(card).getByRole('link', { name: link })).toHaveAttribute('href', href)
      expect(screen.queryByRole('button', { name: text.save })).toBeNull()
    },
  )

  // Phase 37: until the first check-in, the setup covers both.
  it.each(['no_weigh_ins', 'profile_incomplete'] as const)(
    'points a check-in blocked by %s to the setup while it’s needed',
    (reason) => {
      render(
        <CheckinView
          state={blocked(reason)}
          locale="en-GB"
          onSave={vi.fn(async () => {})}
          setupNeeded
        />,
      )
      const card = screen.getByRole('region', { name: text.blockedTitle })
      expect(within(card).getByRole('link', { name: strings.setup.continue })).toHaveAttribute(
        'href',
        '#/setup',
      )
      expect(within(card).getAllByRole('link')).toHaveLength(1)
    },
  )

  it('says why a skipped week keeps its targets, with no estimate or goal card', () => {
    setup(shown({ ...skipped, goalMode: 'toward_goal', targetWeightKg: 75 }, start))
    expect(cards()).toEqual([text.targets])
    const note = screen.getByText(text.skipped('2'))
    expect(note).toHaveClass('bg-surface')
    const targets = screen.getByRole('region', { name: text.targets })
    expect(note.compareDocumentPosition(targets) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the targets by day as a card of their own', () => {
    render(
      <CheckinView
        state={shown(updated)}
        locale="en-GB"
        onSave={vi.fn(async () => {})}
        calorieDays={{ days: 0b0100000, extraKcal: 200 }}
      />,
    )
    expect(cards()).toEqual([text.targets, text.estimate, text.week])
  })
})
