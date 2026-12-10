import fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { type CheckinFields, runCheckin } from '@/domain/checkin'
import { addDays } from '@/domain/dates'
import { activityLevels, type DayIntake } from '@/domain/maintenance'
import type { WeighIn } from '@/domain/trend'

import {
  checkinDue,
  checkinRow,
  checkinState,
  fieldsFromRow,
  goalBasis,
  latestCheckin,
  progressDays,
  saveCheckin,
  weekPlan,
  weekSummary,
} from './checkins'
import { checkinId } from './dayId'
import type { LocalDb } from './db'
import { logFood, removeEntry, setDayComplete } from './log'
import { saveProfileSettings } from './profile'
import type { SyncContext } from './sync/push'
import { FakeRemote } from './sync/testing/fakeRemote'
import { closeAll, manualClock, openDb, userId } from './sync/testing/fixtures'
import { checkinsSpec, type FoodRow, profileSpec } from './tables'
import { removeWeighIn, setWeighIn } from './weights'

let db: LocalDb
let time: ReturnType<typeof manualClock>

beforeEach(() => {
  db = openDb('calorithm-test-checkins')
  time = manualClock()
})

afterEach(closeAll)

const today = '2026-11-21'

const fields: CheckinFields = {
  date: today,
  status: 'updated',
  skipReason: null,
  method: 'adaptive',
  previousMaintenanceKcal: 2500,
  rawMaintenanceKcal: 2400,
  maintenanceKcal: 2450,
  kcalTarget: 1900,
  proteinTargetG: 147.6,
  trendWeightKg: 82,
  trendChangeKg: -1.2,
  windowDays: 28,
  completeDaysInWindow: 24,
  averageIntakeKcal: 2120,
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

const food: FoodRow = {
  id: 'f0000000-0000-4000-8000-000000000001',
  user_id: userId,
  name: 'Oats',
  serving_size: 40,
  serving_unit: 'g',
  kcal: 1100,
  protein_g: 5,
  carbs_g: null,
  fat_g: null,
  catalog_id: null,
  barcode: null,
  archived_at: null,
  updated_at: '',
  client_updated_at: '',
  deleted_at: null,
  schema_version: 1,
}

describe('checkinRow and fieldsFromRow', () => {
  it('map the fields to the stored row and back', async () => {
    const row = await checkinRow(userId, fields)
    expect(row).toMatchObject({
      id: await checkinId(userId, today),
      user_id: userId,
      date: today,
      maintenance_kcal: 2450,
      kcal_target: 1900,
      trend_change_kg: -1.2,
      floor_applied: false,
    })
    expect(fieldsFromRow(row)).toEqual(fields)
  })

  // Phase 18 (decision 0035).
  it('keep the goal mode and its target weight', async () => {
    const returning: CheckinFields = {
      ...fields,
      goalMode: 'returning',
      targetWeightKg: 79,
      goalRateRequestedKgPerWeek: -0.2,
      goalRateAppliedKgPerWeek: -0.2,
    }
    const row = await checkinRow(userId, returning)
    expect(row).toMatchObject({ goal_mode: 'returning', target_weight_kg: 79 })
    expect(checkinsSpec.parse(row)).not.toBeNull()
    expect(fieldsFromRow(row)).toEqual(returning)
  })

  it('refuse a rate that doesn’t match the goal mode', async () => {
    const maintaining: CheckinFields = { ...fields, goalMode: 'maintaining', targetWeightKg: 82 }
    expect(checkinsSpec.parse(await checkinRow(userId, maintaining))).toBeNull()
    const away: CheckinFields = { ...fields, goalMode: 'toward_goal', targetWeightKg: 85 }
    expect(checkinsSpec.parse(await checkinRow(userId, away))).toBeNull()
  })

  it('give rows the checkins table accepts, for any check-in the calculation makes', async () => {
    const weighInsArb = fc
      .array(
        fc.record({
          offset: fc.integer({ min: 0, max: 60 }),
          kg: fc.integer({ min: 2000, max: 40000 }).map((h) => h / 100),
        }),
        { minLength: 1, maxLength: 20 },
      )
      .map((items): WeighIn[] =>
        items.map(({ offset, kg }) => ({ date: addDays(today, -offset), kg })),
      )
    const daysArb = fc
      .array(fc.record({ kcal: fc.integer({ min: 0, max: 8000 }), complete: fc.boolean() }), {
        minLength: 35,
        maxLength: 35,
      })
      .map((items): DayIntake[] =>
        items.map((item, i) => ({ date: addDays(today, i - 35), ...item })),
      )
    await fc.assert(
      fc.asyncProperty(
        weighInsArb,
        daysArb,
        fc.integer({ min: -200, max: 200 }),
        fc.option(fc.integer({ min: 2000, max: 40000 }).map((h) => h / 100)),
        fc.constantFrom(...activityLevels),
        fc.boolean(),
        async (weighIns, days, rateHundredths, targetWeightKg, activityLevel, withPrevious) => {
          const run = (previous: Parameters<typeof runCheckin>[0]['previous']) =>
            runCheckin({
              today,
              weighIns,
              days,
              previous,
              body: { heightCm: 170, birthDate: '1990-01-01', sex: 'female', activityLevel },
              settings: {
                goalRateKgPerWeek: rateHundredths / 100,
                targetWeightKg,
                proteinGPerKg: 1.8,
                calorieFloorKcal: 1200,
              },
            })
          const first = run(null)
          if (first.kind !== 'ready') return
          const outcome = withPrevious ? run({ ...first.checkin, date: addDays(today, -7) }) : first
          if (outcome.kind !== 'ready') return
          const row = await checkinRow(userId, outcome.checkin)
          expect(checkinsSpec.parse(row)).not.toBeNull()
        },
      ),
      { numRuns: 200 },
    )
  })
})

describe('saveCheckin and latestCheckin', () => {
  it('reads back a stored goal mode', async () => {
    const reached: CheckinFields = {
      ...fields,
      date: '2026-11-28',
      goalMode: 'goal_reached',
      targetWeightKg: 82,
      goalRateRequestedKgPerWeek: 0,
      goalRateAppliedKgPerWeek: 0,
    }
    await saveCheckin(db, time.clock, userId, reached)
    expect(await latestCheckin(db)).toEqual(reached)
  })

  it('stores the check-in through the outbox and reads back the latest', async () => {
    expect(await latestCheckin(db)).toBeNull()
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14' })
    await saveCheckin(db, time.clock, userId, fields)

    expect(await latestCheckin(db)).toEqual(fields)
    expect(await db.outbox.where('table').equals('checkins').count()).toBe(2)
  })
})

// Phase 35 (decision 0083): the Plan tab's badge reads only the latest check-in's date.
describe('checkinDue', () => {
  // As a finished pull of the checkins table leaves it.
  const pulled = () =>
    db.sync_state.put({ table: 'checkins', cursor: null, lastPullAt: 1, unreadable: [] })

  beforeEach(pulled)

  it('isn’t due until this device has pulled check-ins once', async () => {
    await db.sync_state.clear()
    expect(await checkinDue(db, today)).toBe(false)
    await db.sync_state.put({ table: 'checkins', cursor: null, lastPullAt: null, unreadable: [] })
    expect(await checkinDue(db, today)).toBe(false)
    await pulled()
    expect(await checkinDue(db, today)).toBe(true)
  })

  it('is due before the first check-in, and a save clears it', async () => {
    expect(await checkinDue(db, today)).toBe(true)
    await saveCheckin(db, time.clock, userId, fields)
    expect(await checkinDue(db, today)).toBe(false)
  })

  it('is due again a week after the latest check-in', async () => {
    await saveCheckin(db, time.clock, userId, fields)
    expect(await checkinDue(db, addDays(today, 6))).toBe(false)
    expect(await checkinDue(db, addDays(today, 7))).toBe(true)
  })

  it('agrees with the check-in screen, even when the check-in can’t run', async () => {
    // No weigh-ins and no profile: the check-in is blocked but still due.
    const state = await checkinState(db, userId, today)
    expect(state.outcome).toEqual({ kind: 'blocked', reason: 'no_weigh_ins' })
    expect(await checkinDue(db, today)).toBe(state.due)
  })
})

// Phase 19: what each day's targets are worked out from (decision 0033).
describe('weekPlan', () => {
  const ctx = (): SyncContext => ({
    db,
    remote: new FakeRemote(userId),
    tables: [profileSpec],
    clock: time.clock,
    random: () => 0,
  })

  it('is null before the first check-in', async () => {
    expect(await weekPlan(db, userId)).toBeNull()
  })

  it('takes the latest check-in’s targets and floor, and no days when none are set', async () => {
    await saveCheckin(db, time.clock, userId, fields)

    expect(await weekPlan(db, userId)).toEqual({
      kcalTarget: 1900,
      proteinTargetG: 147.6,
      floorKcal: 1200,
      calorieDays: { days: 0, extraKcal: 0 },
    })
  })

  // Phase 17 (decision 0036): a day's bars use the check-in in effect that day, like its ring.
  it('takes the check-in in effect on a given day, not a later one', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14', kcalTarget: 2000 })
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-28', kcalTarget: 1800 })

    expect(await weekPlan(db, userId, today)).toMatchObject({ kcalTarget: 2000 })
    expect(await weekPlan(db, userId)).toMatchObject({ kcalTarget: 1800 })
    expect(await weekPlan(db, userId, '2026-11-13')).toBeNull()
  })

  // The same floor the profile form checks against, so the two never disagree.
  it('uses the higher of the check-in’s floor and the profile’s', async () => {
    await saveCheckin(db, time.clock, userId, fields)
    await saveProfileSettings(ctx(), userId, { calorieFloorKcal: 1500 }, today)

    expect(await weekPlan(db, userId)).toMatchObject({ floorKcal: 1500 })
  })

  it('takes the profile’s higher-calorie days', async () => {
    await saveCheckin(db, time.clock, userId, fields)
    await saveProfileSettings(ctx(), userId, { calorieDays: { days: 96, extraKcal: 300 } }, today)

    expect(await weekPlan(db, userId)).toMatchObject({
      calorieDays: { days: 96, extraKcal: 300 },
    })
  })
})

// Phase 18 (decision 0035).
describe('saveCheckin at a reached goal', () => {
  const ctx = (): SyncContext => ({
    db,
    remote: new FakeRemote(userId),
    tables: [profileSpec],
    clock: time.clock,
    random: () => 0,
  })
  const reached: CheckinFields = {
    ...fields,
    goalMode: 'goal_reached',
    targetWeightKg: 82,
    goalRateRequestedKgPerWeek: 0,
    goalRateAppliedKgPerWeek: 0,
  }

  it('switches the profile to keeping the goal weight, in the same save', async () => {
    await saveProfileSettings(
      ctx(),
      userId,
      { goalRateKgPerWeek: -0.5, targetWeightKg: 82, calorieFloorKcal: 1300 },
      today,
    )
    await saveCheckin(db, time.clock, userId, reached)

    expect(profileSpec.parse(await db.rows('profile').get(userId))).toMatchObject({
      goal_rate_kg_per_week: 0,
      target_weight_kg: 82,
      calorie_floor_kcal: 1300,
    })
    expect(await db.outbox.where('table').equals('profile').count()).toBe(1)
  })

  it('leaves a goal changed since the check-in was planned alone', async () => {
    await saveProfileSettings(ctx(), userId, { goalRateKgPerWeek: -0.5, targetWeightKg: 70 }, today)
    await saveCheckin(db, time.clock, userId, reached)

    expect(profileSpec.parse(await db.rows('profile').get(userId))).toMatchObject({
      goal_rate_kg_per_week: -0.5,
      target_weight_kg: 70,
    })
  })

  it('leaves the profile alone for a skipped week or any other mode', async () => {
    await saveProfileSettings(ctx(), userId, { goalRateKgPerWeek: -0.5, targetWeightKg: 75 }, today)
    await saveCheckin(db, time.clock, userId, {
      ...reached,
      status: 'skipped',
      skipReason: 'too_few_complete_days',
      method: null,
      previousMaintenanceKcal: 2450,
      rawMaintenanceKcal: null,
      trendChangeKg: null,
      windowDays: null,
      completeDaysInWindow: null,
      averageIntakeKcal: null,
    })
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-28',
      goalMode: 'toward_goal',
      targetWeightKg: 75,
    })

    expect(profileSpec.parse(await db.rows('profile').get(userId))).toMatchObject({
      goal_rate_kg_per_week: -0.5,
      target_weight_kg: 75,
    })
  })
})

describe('goalBasis', () => {
  it('is empty with no check-in and no weigh-ins', async () => {
    expect(await goalBasis(db, userId, today)).toEqual({
      maintenanceKcal: null,
      trendWeightKg: null,
      floorKcal: 1200,
    })
  })

  // The next check-in uses the profile's floor, so the preview does too.
  it('takes the profile’s floor, not an older check-in’s', async () => {
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      calorieFloorKcal: 1500,
      kcalTarget: 1900,
    })
    expect(await goalBasis(db, userId, today)).toMatchObject({ floorKcal: 1200 })
  })

  it('takes the latest estimate and floor, and today’s trend weight in hundredths', async () => {
    await saveCheckin(db, time.clock, userId, fields)
    await setWeighIn(db, time.clock, userId, { date: '2026-11-01', kg: 80 })
    await setWeighIn(db, time.clock, userId, { date: today, kg: 81.37 })

    // Hand-computed: 80 + 0.1 × (81.37 − 80) = 80.137, so 80.14 kg.
    expect(await goalBasis(db, userId, today)).toEqual({
      maintenanceKcal: 2450,
      trendWeightKg: 80.14,
      floorKcal: 1200,
    })
  })
})

// Phase 17 (decision 0036): 2026-11-21 is a Saturday, in the week from Monday 2026-11-16.
describe('weekSummary', () => {
  const ctx = (): SyncContext => ({
    db,
    remote: new FakeRemote(userId),
    tables: [profileSpec],
    clock: time.clock,
    random: () => 0,
  })

  it('gives each day of the week its kcal, and no target before the first check-in', async () => {
    await logFood(db, time.clock, userId, { date: '2026-11-17', meal: 'lunch', food, servings: 2 })
    const { days: week } = await weekSummary(db, userId, today)
    expect(week.map((day) => day.date)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ])
    expect(week[1]).toEqual({ date: '2026-11-17', kcal: 2200, targetKcal: null, logged: true })
    expect(week.every((day) => day.targetKcal === null)).toBe(true)
  })

  // Phase 32: the strip keeps room for rings in every week once there's a check-in, so it
  // doesn't change height on the way back past the first one; before any, it has none.
  it('has room for rings once any check-in exists, even in a week before it', async () => {
    expect((await weekSummary(db, userId, today)).rings).toBe(false)
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-12-01', kcalTarget: 2000 })
    const { days: week, rings } = await weekSummary(db, userId, today)
    expect(week.every((day) => day.targetKcal === null)).toBe(true)
    expect(rings).toBe(true)
  })

  // Phase 32: the strip's dot, on the habit calendars' rule (decision 0037): a day with an
  // entry, even of 0 kcal, or a day marked complete with none.
  it('marks a day logged by an entry of any kcal, or by being marked complete', async () => {
    await logFood(db, time.clock, userId, {
      date: '2026-11-16',
      meal: 'lunch',
      food: { ...food, kcal: 0, protein_g: 0 },
      servings: 1,
    })
    await setDayComplete(db, time.clock, userId, '2026-11-18', true)
    const { days: week } = await weekSummary(db, userId, today)
    expect(week.map((day) => day.logged)).toEqual([true, false, true, false, false, false, false])
    expect(week[0]?.kcal).toBe(0)
  })

  it('measures each day against the check-in in effect that day', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14', kcalTarget: 2000 })
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-19', kcalTarget: 1900 })
    const { days: week } = await weekSummary(db, userId, today)
    expect(week.map((day) => day.targetKcal)).toEqual([2000, 2000, 2000, 1900, 1900, 1900, 1900])
  })

  // Hand-computed: Saturday and Sunday get 350 more; the other five give 140 each.
  it('splits each target by the profile’s higher-calorie days', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14', kcalTarget: 2000 })
    await saveProfileSettings(ctx(), userId, { calorieDays: { days: 96, extraKcal: 350 } }, today)
    const { days: week } = await weekSummary(db, userId, today)
    expect(week.map((day) => day.targetKcal)).toEqual([1860, 1860, 1860, 1860, 1860, 2350, 2350])
  })
})

// Phase 20: the progress views' days.
describe('progressDays', () => {
  it('gives every day in the range, marking only days with entries or marked complete', async () => {
    await logFood(db, time.clock, userId, { date: '2026-11-17', meal: 'lunch', food, servings: 2 })
    await setDayComplete(db, time.clock, userId, '2026-11-18', true)
    const days = await progressDays(db, userId, '2026-11-16', '2026-11-19')
    expect(days).toEqual([
      {
        date: '2026-11-16',
        logged: false,
        kcal: 0,
        proteinG: 0,
        targetKcal: null,
        targetProteinG: null,
        maintenanceKcal: null,
        complete: false,
        weighedIn: false,
      },
      {
        date: '2026-11-17',
        logged: true,
        kcal: 2200,
        proteinG: 10,
        targetKcal: null,
        targetProteinG: null,
        maintenanceKcal: null,
        complete: false,
        weighedIn: false,
      },
      {
        date: '2026-11-18',
        logged: true,
        kcal: 0,
        proteinG: 0,
        targetKcal: null,
        targetProteinG: null,
        maintenanceKcal: null,
        complete: true,
        weighedIn: false,
      },
      {
        date: '2026-11-19',
        logged: false,
        kcal: 0,
        proteinG: 0,
        targetKcal: null,
        targetProteinG: null,
        maintenanceKcal: null,
        complete: false,
        weighedIn: false,
      },
    ])
  })

  it('takes each day’s targets from the check-in in effect that day', async () => {
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-14',
      kcalTarget: 2000,
      proteinTargetG: 140,
    })
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-19',
      kcalTarget: 1900,
      proteinTargetG: 150.5,
    })
    const days = await progressDays(db, userId, '2026-11-13', '2026-11-20')
    expect(days.map((day) => day.targetKcal)).toEqual([
      null,
      2000,
      2000,
      2000,
      2000,
      2000,
      1900,
      1900,
    ])
    expect(days.map((day) => day.targetProteinG)).toEqual([
      null,
      140,
      140,
      140,
      140,
      140,
      150.5,
      150.5,
    ])
  })

  it('takes each day’s maintenance estimate from the check-in in effect that day', async () => {
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-14',
      maintenanceKcal: 2600,
    })
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-16',
      maintenanceKcal: 2550,
    })
    const days = await progressDays(db, userId, '2026-11-13', '2026-11-16')
    expect(days.map((day) => day.maintenanceKcal)).toEqual([null, 2600, 2600, 2550])
  })

  it('marks the days with a weigh-in, leaving out a removed one', async () => {
    await setWeighIn(db, time.clock, userId, { date: '2026-11-16', kg: 80 })
    await setWeighIn(db, time.clock, userId, { date: '2026-11-18', kg: 80.4 })
    await removeWeighIn(db, time.clock, userId, '2026-11-18')
    await setWeighIn(db, time.clock, userId, { date: '2026-11-20', kg: 80.2 })
    const days = await progressDays(db, userId, '2026-11-16', '2026-11-19')
    expect(days.map((day) => day.weighedIn)).toEqual([true, false, false, false])
  })

  it('leaves out a removed entry and a day unmarked again', async () => {
    const entry = await logFood(db, time.clock, userId, {
      date: '2026-11-17',
      meal: 'lunch',
      food,
      servings: 1,
    })
    await removeEntry(db, time.clock, entry.id)
    await setDayComplete(db, time.clock, userId, '2026-11-18', true)
    await setDayComplete(db, time.clock, userId, '2026-11-18', false)
    const days = await progressDays(db, userId, '2026-11-17', '2026-11-18')
    expect(days.map(({ logged, kcal, proteinG }) => ({ logged, kcal, proteinG }))).toEqual([
      { logged: false, kcal: 0, proteinG: 0 },
      { logged: false, kcal: 0, proteinG: 0 },
    ])
  })
})

describe('latestCheckin with an unreadable row', () => {
  it('skips a row this version can’t read, and returns the newest it can', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14' })
    const newer = await checkinRow(userId, fields)
    await db.table('checkins').put({ ...newer, status: 'paused' })

    expect(await latestCheckin(db)).toMatchObject({ date: '2026-11-14' })
  })
})

describe('checkinState', () => {
  const ctx = (): SyncContext => ({
    db,
    remote: new FakeRemote(userId),
    tables: [profileSpec],
    clock: time.clock,
    random: () => 0,
  })

  it('is due and ready on a first check-in, from the stored weigh-ins, log, and profile', async () => {
    await saveProfileSettings(
      ctx(),
      userId,
      {
        heightCm: 180,
        birthDate: '1996-06-01',
        sex: 'male',
        activityLevel: 'moderate',
        goalRateKgPerWeek: -0.5,
      },
      today,
    )
    await setWeighIn(db, time.clock, userId, { date: '2026-09-01', kg: 80 })
    for (let i = 1; i <= 28; i++) {
      const date = addDays(today, -i)
      await logFood(db, time.clock, userId, { date, meal: 'lunch', food, servings: 2 })
      await setDayComplete(db, time.clock, userId, date, true)
    }
    // An incomplete day with a huge intake changes nothing.
    await logFood(db, time.clock, userId, {
      date: addDays(today, -29),
      meal: 'lunch',
      food,
      servings: 9,
    })

    const state = await checkinState(db, userId, today)

    expect(state).toMatchObject({
      latest: null,
      due: true,
      unit: 'kg',
      outcome: {
        kind: 'ready',
        checkin: {
          method: 'adaptive',
          rawMaintenanceKcal: 2200,
          kcalTarget: 1650,
          completeDaysInWeek: 7,
        },
      },
    })
  })

  it('isn’t due within 7 days of the last check-in, and gives no outcome', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-16' })
    expect(await checkinState(db, userId, today)).toMatchObject({
      latest: { date: '2026-11-16' },
      due: false,
      outcome: null,
    })
  })

  it('passes the previous check-in on, so a short week is skipped', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-14' })
    await setWeighIn(db, time.clock, userId, { date: '2026-09-01', kg: 80 })
    expect(await checkinState(db, userId, today)).toMatchObject({
      due: true,
      outcome: {
        kind: 'ready',
        checkin: { status: 'skipped', kcalTarget: 1900, completeDaysInWeek: 0 },
      },
    })
  })

  it('gives where the latest check-in’s goal weight began', async () => {
    const goal = { ...fields, goalMode: 'toward_goal', targetWeightKg: 75 } as const
    await saveCheckin(db, time.clock, userId, { ...goal, date: '2026-10-31', targetWeightKg: 72 })
    await saveCheckin(db, time.clock, userId, { ...goal, date: '2026-11-07', trendWeightKg: 83.4 })
    await saveCheckin(db, time.clock, userId, { ...goal, date: '2026-11-16', trendWeightKg: 82.9 })
    expect(await checkinState(db, userId, today)).toMatchObject({
      due: false,
      goalStart: { date: '2026-11-07', trendWeightKg: 83.4 },
    })
  })

  it('gives where a ready check-in’s goal weight began, counting the saved ones', async () => {
    await saveProfileSettings(
      ctx(),
      userId,
      {
        heightCm: 180,
        birthDate: '1996-06-01',
        sex: 'male',
        activityLevel: 'moderate',
        goalRateKgPerWeek: -0.5,
        targetWeightKg: 75,
      },
      today,
    )
    await saveCheckin(db, time.clock, userId, {
      ...fields,
      date: '2026-11-14',
      goalMode: 'toward_goal',
      targetWeightKg: 75,
      trendWeightKg: 83.4,
    })
    await setWeighIn(db, time.clock, userId, { date: '2026-09-01', kg: 80 })
    expect(await checkinState(db, userId, today)).toMatchObject({
      outcome: { kind: 'ready', checkin: { targetWeightKg: 75 } },
      goalStart: { date: '2026-11-14', trendWeightKg: 83.4 },
    })
  })

  // Phase 35, PR 3: while due, Plan shows the latest check-in's cards under the ready card.
  it('gives where the latest check-in’s goal began too, while a changed goal is ready', async () => {
    await saveProfileSettings(
      ctx(),
      userId,
      {
        heightCm: 180,
        birthDate: '1996-06-01',
        sex: 'male',
        activityLevel: 'moderate',
        goalRateKgPerWeek: -0.5,
        targetWeightKg: 75,
      },
      today,
    )
    const old = { ...fields, goalMode: 'toward_goal', targetWeightKg: 72 } as const
    await saveCheckin(db, time.clock, userId, { ...old, date: '2026-11-07', trendWeightKg: 84 })
    await saveCheckin(db, time.clock, userId, { ...old, date: '2026-11-14', trendWeightKg: 83.4 })
    await setWeighIn(db, time.clock, userId, { date: '2026-09-01', kg: 80 })
    // Four complete days, so the week updates and takes the profile's new goal weight.
    for (let days = 1; days <= 4; days++) {
      await setDayComplete(db, time.clock, userId, addDays(today, -days), true)
    }
    const state = await checkinState(db, userId, today)
    expect(state).toMatchObject({
      outcome: { kind: 'ready', checkin: { targetWeightKg: 75 } },
      latestGoalStart: { date: '2026-11-07', trendWeightKg: 84 },
    })
    expect(state.goalStart).not.toEqual(state.latestGoalStart)
  })

  it('gives the same goal start for both when not due', async () => {
    const goal = { ...fields, goalMode: 'toward_goal', targetWeightKg: 75 } as const
    await saveCheckin(db, time.clock, userId, { ...goal, date: '2026-11-16' })
    const state = await checkinState(db, userId, today)
    expect(state.latestGoalStart).toEqual(state.goalStart)
    expect(state.latestGoalStart).toMatchObject({ date: '2026-11-16' })
  })

  it('gives no goal start without a goal weight', async () => {
    await saveCheckin(db, time.clock, userId, { ...fields, date: '2026-11-16' })
    expect(await checkinState(db, userId, today)).toMatchObject({ goalStart: null })
  })

  it('is blocked without a weigh-in', async () => {
    expect(await checkinState(db, userId, today)).toMatchObject({
      due: true,
      outcome: { kind: 'blocked', reason: 'no_weigh_ins' },
    })
  })
})
