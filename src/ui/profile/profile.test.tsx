import { render as renderBare, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { GoalBasis } from '@/data/checkins'
import type { SaveProfileResult } from '@/data/profile'
import type { WeekPlan } from '@/domain/calorieDays'
import type { ProfileSettings } from '@/domain/profile'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'
import { ToastProvider } from '../kit/Toast'
import { Shell } from '../Shell'
import { GoalForm } from './GoalForm'
import { HigherDaysForm } from './HigherDaysForm'
import { ProfileForm } from './ProfileForm'

// Toasts need the provider the shell puts around every screen.
const render = (ui: ReactElement) => renderBare(ui, { wrapper: ToastProvider })

const text = strings.profile
const today = '2026-11-21'

const defaults: ProfileSettings = {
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

const noBasis: GoalBasis = { maintenanceKcal: null, trendWeightKg: null, floorKcal: 1200 }
const basis: GoalBasis = { maintenanceKcal: 2500, trendWeightKg: 80, floorKcal: 1200 }

const plan: WeekPlan = {
  kcalTarget: 2000,
  proteinTargetG: 150,
  floorKcal: 1200,
  calorieDays: { days: 0, extraKcal: 0 },
}

type Options = {
  settings?: ProfileSettings
  unit?: WeightUnit
  result?: SaveProfileResult
  plan?: WeekPlan | null
  basis?: GoalBasis
}

const saver = (result: SaveProfileResult) => vi.fn(async () => result)

const setupProfile = ({
  settings = defaults,
  unit = 'kg',
  result = { ok: true },
}: Options = {}) => {
  const onSave = saver(result)
  render(
    <ProfileForm settings={settings} unit={unit} today={today} locale="en-GB" onSave={onSave} />,
  )
  return { onSave, user: userEvent.setup() }
}

const setupGoal = ({
  settings = defaults,
  unit = 'kg',
  result = { ok: true },
  plan = null,
  basis = noBasis,
}: Options = {}) => {
  const onSave = saver(result)
  render(
    <GoalForm
      settings={settings}
      unit={unit}
      today={today}
      locale="en-GB"
      plan={plan}
      basis={basis}
      onSave={onSave}
    />,
  )
  return { onSave, user: userEvent.setup() }
}

const setupDays = ({
  settings = defaults,
  unit = 'kg',
  result = { ok: true },
  plan = null,
}: Options = {}) => {
  const onSave = saver(result)
  render(
    <HigherDaysForm
      settings={settings}
      unit={unit}
      today={today}
      locale="en-GB"
      plan={plan}
      onSave={onSave}
    />,
  )
  return { onSave, user: userEvent.setup() }
}

const save = () => screen.getByRole('button', { name: text.save })

describe('ProfileForm', () => {
  it('saves its fields in stored units, and only those', async () => {
    const { onSave, user } = setupProfile()
    await user.type(screen.getByLabelText(text.heightCm), '172.5')
    await user.type(screen.getByLabelText(text.birthDate), '1990-04-12')
    await user.click(screen.getByLabelText(text.female))
    await user.click(screen.getByLabelText(text.activityLevels.light))
    await user.click(save())

    expect(onSave).toHaveBeenCalledWith(
      { heightCm: 172.5, birthDate: '1990-04-12', sex: 'female', activityLevel: 'light' },
      today,
    )
    expect(await screen.findByRole('status')).toHaveTextContent(text.saved)
  })

  it('shows stored settings, with height in feet and inches for imperial', () => {
    setupProfile({
      settings: { ...defaults, heightCm: 177.8, sex: 'male', activityLevel: 'active' },
      unit: 'lb',
    })
    expect(screen.getByLabelText(text.feet)).toHaveValue('5')
    expect(screen.getByLabelText(text.inches)).toHaveValue('10')
    expect(screen.getByLabelText(text.male)).toBeChecked()
    expect(screen.getByLabelText(text.activityLevels.active)).toBeChecked()
    expect(screen.queryByLabelText(text.heightCm)).toBeNull()
    expect(screen.queryByLabelText(text.calorieFloor)).toBeNull()
  })

  it('names a field the database would refuse, and saves nothing', async () => {
    const { onSave, user } = setupProfile()
    await user.type(screen.getByLabelText(text.heightCm), '300')
    await user.click(save())

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.heightCm)).toHaveAccessibleDescription(text.errors.heightCm)
  })

  it('saves only the fields changed since it opened or last saved', async () => {
    const { onSave, user } = setupProfile({
      settings: { ...defaults, heightCm: 180, activityLevel: 'light' },
    })
    await user.clear(screen.getByLabelText(text.heightCm))
    await user.type(screen.getByLabelText(text.heightCm), '181')
    await user.click(save())
    expect(onSave).toHaveBeenLastCalledWith({ heightCm: 181 }, today)

    await screen.findByText(text.saved)
    await user.click(screen.getByLabelText(text.activityLevels.active))
    await user.click(save())
    expect(onSave).toHaveBeenLastCalledWith({ activityLevel: 'active' }, today)
  })

  it('marks both height fields invalid in imperial, with one message', async () => {
    const { user } = setupProfile({ unit: 'lb' })
    await user.type(screen.getByLabelText(text.feet), '5')
    await user.type(screen.getByLabelText(text.inches), '12')
    await user.click(save())

    for (const label of [text.feet, text.inches]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(text.errors.heightImperial)
    }
    expect(screen.getAllByText(text.errors.heightImperial)).toHaveLength(1)
  })

  it('keeps Save off while a save runs, even after another edit', async () => {
    let finish: (result: SaveProfileResult) => void = () => {}
    const onSave = vi.fn(
      () =>
        new Promise<SaveProfileResult>((resolve) => {
          finish = resolve
        }),
    )
    render(
      <ProfileForm settings={defaults} unit="kg" today={today} locale="en-GB" onSave={onSave} />,
    )
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(text.heightCm), '180')
    await user.click(save())
    await user.click(screen.getByLabelText(text.female))
    expect(save()).toBeDisabled()

    finish({ ok: true })
    await screen.findByText(text.saved)
    expect(save()).toBeEnabled()
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('says why a save was refused while offline', async () => {
    const { user } = setupProfile({ result: { ok: false, reason: 'offline' } })
    await user.type(screen.getByLabelText(text.heightCm), '180')
    await user.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent(text.offline)
  })
})

// Phase 37: the setup's profile step saves with Next and moves on, and needs every field.
describe('ProfileForm in the setup', () => {
  const setupStep = ({
    settings = defaults,
    result = { ok: true },
  }: {
    settings?: ProfileSettings
    result?: SaveProfileResult
  } = {}) => {
    const onSave = saver(result)
    const onDone = vi.fn()
    render(
      <ProfileForm
        settings={settings}
        unit="kg"
        today={today}
        locale="en-GB"
        onSave={onSave}
        next={{ label: strings.setup.next, onDone }}
      />,
    )
    return { onSave, onDone, user: userEvent.setup() }
  }
  const next = () => screen.getByRole('button', { name: strings.setup.next })
  const complete: ProfileSettings = {
    ...defaults,
    heightCm: 180,
    birthDate: '1990-04-12',
    sex: 'male',
    activityLevel: 'moderate',
  }

  it('saves with Next, then moves on without a toast', async () => {
    const { onSave, onDone, user } = setupStep()
    expect(screen.queryByRole('button', { name: text.save })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(text.heightCm), '172.5')
    await user.type(screen.getByLabelText(text.birthDate), '1990-04-12')
    await user.click(screen.getByLabelText(text.female))
    await user.click(screen.getByLabelText(text.activityLevels.light))
    await user.click(next())

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce())
    expect(onSave).toHaveBeenCalledWith(
      { heightCm: 172.5, birthDate: '1990-04-12', sex: 'female', activityLevel: 'light' },
      today,
    )
    expect(screen.queryByText(text.saved)).not.toBeInTheDocument()
  })

  it('names every missing field, and neither saves nor moves on', async () => {
    const { onSave, onDone, user } = setupStep()
    await user.type(screen.getByLabelText(text.heightCm), '180')
    await user.click(next())

    expect(screen.getByLabelText(text.heightCm)).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(text.birthDate)).toHaveAccessibleDescription(text.errors.birthDate)
    // Sex and activity share the message.
    expect(screen.getAllByText(text.errors.sex)).toHaveLength(2)
    expect(onSave).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('moves on without saving when a complete profile is unchanged', async () => {
    const { onSave, onDone, user } = setupStep({ settings: complete })
    await user.click(next())
    expect(onDone).toHaveBeenCalledOnce()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('stays on the step offline, and says why', async () => {
    const { onDone, user } = setupStep({
      settings: { ...complete, heightCm: null },
      result: { ok: false, reason: 'offline' },
    })
    await user.type(screen.getByLabelText(text.heightCm), '180')
    await user.click(next())
    expect(await screen.findByRole('alert')).toHaveTextContent(text.offline)
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('GoalForm', () => {
  it('saves the goal, protein, and floor, and nothing else', async () => {
    const { onSave, user } = setupGoal({
      settings: { ...defaults, heightCm: 180, calorieDays: { days: 96, extraKcal: 300 } },
    })
    await user.click(screen.getByRole('radio', { name: text.lose }))
    await user.type(screen.getByLabelText(text.goalAmount('kg')), '0.4')
    await user.type(screen.getByLabelText(text.goalWeight('kg')), '70')
    await user.selectOptions(screen.getByLabelText(text.protein), '2')
    await user.clear(screen.getByLabelText(text.calorieFloor))
    await user.type(screen.getByLabelText(text.calorieFloor), '1400')
    await user.click(save())

    expect(onSave).toHaveBeenCalledWith(
      { goalRateKgPerWeek: -0.4, targetWeightKg: 70, proteinGPerKg: 2, calorieFloorKcal: 1400 },
      today,
    )
  })

  // Phase 36: the goal is a segmented control with its legend and hint in view, and a short
  // visible word in each segment that its spoken name contains.
  it('chooses the goal from a segmented control', () => {
    setupGoal({ settings: defaults })
    const group = screen.getByRole('group', { name: text.goal })
    expect(group).toHaveAccessibleDescription(text.goalHint)
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((radio) => radio.closest('label')?.textContent)).toEqual([
      `${text.goalShort.lose}${text.lose}`,
      `${text.goalShort.maintain}${text.maintain}`,
      `${text.goalShort.gain}${text.gain}`,
    ])
    for (const radio of radios) expect(radio.closest('label')).toHaveClass('rounded-segment')
    for (const direction of ['lose', 'maintain', 'gain'] as const) {
      expect(text[direction]).toContain(text.goalShort[direction])
    }
  })

  it('hides the amount while keeping the weight', async () => {
    const { user } = setupGoal({ settings: { ...defaults, goalRateKgPerWeek: 0.25 } })
    expect(screen.getByLabelText(text.goalAmount('kg'))).toHaveValue('0.25')
    await user.click(screen.getByRole('radio', { name: text.maintain }))
    expect(screen.queryByLabelText(text.goalAmount('kg'))).toBeNull()
  })

  it('names each field the database would refuse, and saves nothing', async () => {
    const { onSave, user } = setupGoal()
    await user.click(screen.getByRole('radio', { name: text.gain }))
    await user.clear(screen.getByLabelText(text.calorieFloor))
    await user.type(screen.getByLabelText(text.calorieFloor), '800')
    await user.click(save())

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.goalAmount('kg'))).toHaveAccessibleDescription(
      text.errors.goalRate.kg,
    )
    expect(screen.getByLabelText(text.calorieFloor)).toHaveAccessibleDescription(
      `${text.calorieFloorHint} ${text.errors.calorieFloor}`,
    )
  })

  it('refuses a higher floor that leaves the saved extra too large', async () => {
    const saved = { ...defaults, calorieDays: { days: 96, extraKcal: 1500 } }
    const { onSave, user } = setupGoal({ settings: saved, plan })
    const floor = screen.getByLabelText(text.calorieFloor)
    await user.clear(floor)
    // At 1600, five days with 400 above the floor give 2000: 1000 for each of two days.
    await user.type(floor, '1600')
    await user.click(save())

    expect(onSave).not.toHaveBeenCalled()
    expect(floor).toHaveAccessibleDescription(
      `${text.calorieFloorHint} ${text.errors.calorieFloorDays('1,000 kcal')}`,
    )

    // At 1300, 3500 above the floor allows 1750 a day, so 1500 fits.
    await user.clear(floor)
    await user.type(floor, '1300')
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ calorieFloorKcal: 1300 }, today)
  })

  // A check-in can lower the target under a saved extra; lowering the floor then only helps.
  it('accepts a lower floor even while the saved extra is over its limit', async () => {
    const saved = {
      ...defaults,
      calorieFloorKcal: 1500,
      // At a 1,500 floor, five days with 500 above it allow 1,250 for each of two days.
      calorieDays: { days: 96, extraKcal: 1300 },
    }
    const { onSave, user } = setupGoal({ settings: saved, plan: { ...plan, floorKcal: 1500 } })
    const floor = screen.getByLabelText(text.calorieFloor)
    await user.clear(floor)
    await user.type(floor, '1400')
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ calorieFloorKcal: 1400 }, today)
  })

  it('says when a new floor leaves no room for any higher-calorie day', async () => {
    const saved = { ...defaults, calorieDays: { days: 96, extraKcal: 100 } }
    const { user } = setupGoal({ settings: saved, plan })
    const floor = screen.getByLabelText(text.calorieFloor)
    await user.clear(floor)
    await user.type(floor, '2000')
    await user.click(save())
    expect(floor).toHaveAccessibleDescription(
      `${text.calorieFloorHint} ${text.errors.calorieFloorDaysNone}`,
    )
  })
})

// Phase 19 (decision 0033).
describe('HigherDaysForm', () => {
  it('previews the week and saves the chosen days and extra, and nothing else', async () => {
    const { onSave, user } = setupDays({ settings: { ...defaults, heightCm: 180 }, plan })
    await user.click(screen.getByRole('switch', { name: 'Saturday' }))
    await user.click(screen.getByRole('switch', { name: 'Sunday' }))
    await user.type(screen.getByLabelText(text.higherExtra), '400')

    const week = screen.getByRole('region', { name: text.week })
    expect(week).toHaveTextContent('Mon1,840 kcal')
    expect(week).toHaveTextContent('Sat2,400 kcal')

    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ calorieDays: { days: 96, extraKcal: 400 } }, today)
  })

  it('refuses more extra than the calorie floor allows, and says how much it can be', async () => {
    const { onSave, user } = setupDays({ plan })
    await user.click(screen.getByRole('switch', { name: 'Saturday' }))
    await user.click(screen.getByRole('switch', { name: 'Sunday' }))
    const extra = screen.getByLabelText(text.higherExtra)
    // Five days with 800 kcal above the floor give 4000, shared by two days.
    await user.type(extra, '2001')
    await user.click(save())

    expect(onSave).not.toHaveBeenCalled()
    expect(extra).toHaveAccessibleDescription(text.errors.calorieDaysMax('2,000 kcal'))
  })

  it('drops the limit from the message once the extra is refused for another reason', async () => {
    const { user } = setupDays({ plan })
    await user.click(screen.getByRole('switch', { name: 'Saturday' }))
    const extra = screen.getByLabelText(text.higherExtra)
    // Six days with 800 kcal above the floor give 4,800 to the one day.
    await user.type(extra, '5000')
    await user.click(save())
    expect(extra).toHaveAccessibleDescription(text.errors.calorieDaysMax('4,800 kcal'))

    await user.clear(extra)
    await user.type(extra, '1.5')
    await user.click(save())
    expect(extra).toHaveAccessibleDescription(text.errors.calorieDays)
  })

  it('says how much the floor allows while the extra is typed', async () => {
    const { user } = setupDays({ plan })
    await user.click(screen.getByRole('switch', { name: 'Saturday' }))
    await user.click(screen.getByRole('switch', { name: 'Sunday' }))
    await user.type(screen.getByLabelText(text.higherExtra), '3000')

    expect(screen.getByRole('region', { name: text.week })).toHaveTextContent(
      text.errors.calorieDaysMax('2,000 kcal'),
    )
  })

  it('keeps the seventh day from being picked', async () => {
    const { user } = setupDays({ plan })
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) {
      await user.click(screen.getByRole('switch', { name: day }))
    }
    expect(screen.getByRole('switch', { name: 'Sunday' })).toBeDisabled()
  })

  it('says the week shows after the first check-in', async () => {
    const { user } = setupDays()
    await user.click(screen.getByRole('switch', { name: 'Saturday' }))
    expect(screen.getByRole('region', { name: text.week })).toHaveTextContent(text.weekLater)
  })
})

// Phase 18 (decision 0035).
describe('GoalForm goal weight', () => {
  it('needs a goal weight to lose, and refuses one above the trend', async () => {
    const { onSave, user } = setupGoal({ basis })
    await user.click(screen.getByRole('radio', { name: text.lose }))
    await user.type(screen.getByLabelText(text.goalAmount('kg')), '0.5')
    await user.click(save())
    expect(screen.getByLabelText(text.goalWeight('kg'))).toHaveAccessibleDescription(
      text.errors.targetWeight.kg,
    )

    await user.type(screen.getByLabelText(text.goalWeight('kg')), '85')
    await user.click(save())
    expect(screen.getByLabelText(text.goalWeight('kg'))).toHaveAccessibleDescription(
      text.errors.targetWeightBelow('80 kg'),
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  // Hand-computed: 2,500 − 0.5 × 1,100 = 1,950 kcal; 5 kg at 0.5 kg a week is 70 days from
  // 21 November 2026, 30 January 2027; at 0.25 kg a week, 140 days, 10 April 2027.
  it('shows the daily kcal and the projected date as the goal changes', async () => {
    const { onSave, user } = setupGoal({ basis })
    await user.click(screen.getByRole('radio', { name: text.lose }))
    await user.type(screen.getByLabelText(text.goalAmount('kg')), '0.5')
    await user.type(screen.getByLabelText(text.goalWeight('kg')), '75')
    const outlook = screen.getByRole('region', { name: text.goalPreview })
    expect(outlook).toHaveTextContent(text.previewKcal('1,950 kcal'))
    expect(outlook).toHaveTextContent(text.previewDate('75 kg', '30 January 2027'))

    await user.clear(screen.getByLabelText(text.goalAmount('kg')))
    await user.type(screen.getByLabelText(text.goalAmount('kg')), '0.25')
    expect(outlook).toHaveTextContent(text.previewDate('75 kg', '10 April 2027'))

    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ goalRateKgPerWeek: -0.25, targetWeightKg: 75 }, today)
  })

  // Hand-computed: the band around 80 kg is 78.8 to 81.2 kg.
  it('starts keeping a weight at the trend weight, with no projected date', async () => {
    const { onSave, user } = setupGoal({
      settings: { ...defaults, goalRateKgPerWeek: -0.5, targetWeightKg: 75 },
      basis,
    })
    await user.click(screen.getByRole('radio', { name: text.maintain }))
    expect(screen.getByLabelText(text.keepWeight('kg'))).toHaveValue('80')
    const outlook = screen.getByRole('region', { name: text.goalPreview })
    expect(outlook).toHaveTextContent(text.previewKcal('2,500 kcal'))
    expect(outlook).toHaveTextContent(text.previewBand('78.8 kg', '81.2 kg'))
    expect(outlook).not.toHaveTextContent('Projected')

    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ goalRateKgPerWeek: 0, targetWeightKg: 80 }, today)
  })

  it('fills in the trend weight for keeping a weight saved without one', async () => {
    const { onSave, user } = setupGoal({ basis })
    expect(screen.getByLabelText(text.keepWeight('kg'))).toHaveValue('80')
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ goalRateKgPerWeek: 0, targetWeightKg: 80 }, today)
  })

  it('brings back the saved goal weight after trying another direction', async () => {
    const { user } = setupGoal({
      settings: { ...defaults, goalRateKgPerWeek: -0.5, targetWeightKg: 75 },
      basis,
    })
    await user.click(screen.getByRole('radio', { name: text.maintain }))
    await user.click(screen.getByRole('radio', { name: text.lose }))
    expect(screen.getByLabelText(text.goalWeight('kg'))).toHaveValue('75')
  })

  // Hand-computed: 80.14 kg shows as 176.7 lb, which would read back as 80.15 kg.
  it('saves an untouched trend weight exactly, in pounds', async () => {
    const { onSave, user } = setupGoal({
      settings: { ...defaults, goalRateKgPerWeek: -0.5, targetWeightKg: 75 },
      unit: 'lb',
      basis: { ...basis, trendWeightKg: 80.14 },
    })
    await user.click(screen.getByRole('radio', { name: text.maintain }))
    expect(screen.getByLabelText(text.keepWeight('lb'))).toHaveValue('176.7')
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ goalRateKgPerWeek: 0, targetWeightKg: 80.14 }, today)
  })

  // Hand-computed: 2,500 − 0.8 × 1,100 = 1,620, under a typed floor of 1,700.
  it('previews with a floor typed in the form', async () => {
    const { user } = setupGoal({
      settings: { ...defaults, goalRateKgPerWeek: -0.8, targetWeightKg: 75 },
      basis,
    })
    const outlook = screen.getByRole('region', { name: text.goalPreview })
    expect(outlook).toHaveTextContent(text.previewKcal('1,620 kcal'))
    await user.clear(screen.getByLabelText(text.calorieFloor))
    await user.type(screen.getByLabelText(text.calorieFloor), '1700')
    expect(outlook).toHaveTextContent(text.previewKcal('1,700 kcal'))
  })

  it('says what the preview needs', async () => {
    const { user } = setupGoal({ basis })
    await user.click(screen.getByRole('radio', { name: text.lose }))
    expect(screen.getByRole('region', { name: text.goalPreview })).toHaveTextContent(
      text.previewIncomplete,
    )
  })

  it('says the preview comes after the first check-in', () => {
    setupGoal()
    expect(screen.getByRole('region', { name: text.goalPreview })).toHaveTextContent(
      text.previewLater,
    )
  })
})

// Phase 27: a section with unsaved changes asks before you leave it (decision 0051).
describe('leaving a settings section', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false
    }
  })
  beforeEach(() => {
    window.location.hash = '#/settings/goal'
  })

  const signOut = {
    state: { step: 'idle' as const },
    start: vi.fn(async () => {}),
    confirm: vi.fn(),
    cancel: vi.fn(),
    unsentFile: vi.fn(() => ({ name: 'unsent.json', contents: '{}' })),
    deleteAccount: vi.fn(async () => ({ ok: true as const })),
  }
  const renderSection = () => {
    const onSave = saver({ ok: true })
    renderBare(
      <Shell
        email="seed.user@calorithm.test"
        signOut={signOut}
        weightScreen={<p>Weight screen</p>}
        settings={() => (
          <GoalForm
            settings={defaults}
            unit="kg"
            today={today}
            locale="en-GB"
            plan={null}
            basis={basis}
            onSave={onSave}
          />
        )}
      />,
    )
    return userEvent.setup()
  }
  const weightTab = () => screen.getByRole('link', { name: strings.tabs.weight })
  const dialog = () => screen.queryByRole('dialog', { name: strings.leave.title })

  // The weight to keep is filled in from the trend, which isn't a change of the user's.
  it('goes without asking when nothing was changed', async () => {
    const user = renderSection()
    expect(screen.getByLabelText(text.keepWeight('kg'))).toHaveValue('80')
    await user.click(weightTab())
    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('asks when a field changed, and again after a save and another change', async () => {
    const user = renderSection()
    await user.click(screen.getByRole('radio', { name: text.lose }))
    await user.click(weightTab())
    expect(dialog()).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: strings.leave.stay }))

    await user.click(screen.getByRole('radio', { name: text.maintain }))
    await user.click(save())
    await screen.findByText(text.saved)
    await user.selectOptions(screen.getByLabelText(text.protein), '2')
    await user.click(weightTab())
    await waitFor(() => expect(dialog()).toBeInTheDocument())
  })

  it('goes without asking once the changes are saved', async () => {
    const user = renderSection()
    await user.selectOptions(screen.getByLabelText(text.protein), '2')
    await user.click(save())
    await screen.findByText(text.saved)
    await user.click(weightTab())
    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })
})
