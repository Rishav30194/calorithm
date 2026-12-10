import { kcalTargetOn, type WeekPlan } from '@/domain/calorieDays'
import {
  type CheckinFields,
  type CheckinOutcome,
  isCheckinDue,
  runCheckin,
  toPrevious,
} from '@/domain/checkin'
import { addDays, daysBetween } from '@/domain/dates'
import { type GoalStart, goalModes, goalStart } from '@/domain/goal'
import type { DayIntake } from '@/domain/maintenance'
import { roundTo, sumNutrients } from '@/domain/nutrition'
import type { DayProgress } from '@/domain/progress'
import { trend } from '@/domain/trend'
import { checkinInEffect, weekDays } from '@/domain/week'
import type { WeightUnit } from '@/domain/weight'

import { checkinId } from './dayId'
import type { LocalDb } from './db'
import { entriesBetween } from './log'
import { profileSettings, readProfile } from './profile'
import { type Clock, visibleRows, writeRow } from './repository'
import { type CheckinRow, checkinsSpec, daysSpec, profileSpec, weightsSpec } from './tables'
import { weighIns } from './weights'

// The adaptive window reads at most 28 days before yesterday, and the week check 7.
const INTAKE_DAYS = 35

export const checkinRow = async (userId: string, fields: CheckinFields): Promise<CheckinRow> => ({
  id: await checkinId(userId, fields.date),
  user_id: userId,
  date: fields.date,
  status: fields.status,
  skip_reason: fields.skipReason,
  method: fields.method,
  previous_maintenance_kcal: fields.previousMaintenanceKcal,
  raw_maintenance_kcal: fields.rawMaintenanceKcal,
  maintenance_kcal: fields.maintenanceKcal,
  kcal_target: fields.kcalTarget,
  protein_target_g: fields.proteinTargetG,
  trend_weight_kg: fields.trendWeightKg,
  trend_change_kg: fields.trendChangeKg,
  window_days: fields.windowDays,
  complete_days_in_window: fields.completeDaysInWindow,
  average_intake_kcal: fields.averageIntakeKcal,
  complete_days_in_week: fields.completeDaysInWeek,
  goal_rate_requested_kg_per_week: fields.goalRateRequestedKgPerWeek,
  goal_rate_applied_kg_per_week: fields.goalRateAppliedKgPerWeek,
  protein_g_per_kg: fields.proteinGPerKg,
  calorie_floor_kcal: fields.calorieFloorKcal,
  floor_applied: fields.floorApplied,
  rate_capped: fields.rateCapped,
  goal_mode: fields.goalMode,
  target_weight_kg: fields.targetWeightKg,
  updated_at: '',
  client_updated_at: '',
  deleted_at: null,
  schema_version: checkinsSpec.schemaVersion,
})

const isStatus = (value: string): value is CheckinFields['status'] =>
  value === 'updated' || value === 'skipped'

const isMethod = (value: string | null): value is CheckinFields['method'] =>
  value === null || value === 'formula' || value === 'adaptive'

const isSkipReason = (value: string | null): value is CheckinFields['skipReason'] =>
  value === null || value === 'too_few_complete_days'

const isGoalMode = (value: string | null): value is CheckinFields['goalMode'] =>
  value === null || (goalModes as readonly string[]).includes(value)

// Null for a row whose status, method, or reason this version doesn't know. checkinsSpec
// already refuses those, so only a row that skipped the spec could reach this.
export const fieldsFromRow = (row: CheckinRow): CheckinFields | null => {
  const { status, method, skip_reason: skipReason, goal_mode: goalMode } = row
  if (
    !isStatus(status) ||
    !isMethod(method) ||
    !isSkipReason(skipReason) ||
    !isGoalMode(goalMode)
  ) {
    return null
  }
  return {
    date: row.date,
    status,
    skipReason,
    method,
    previousMaintenanceKcal: row.previous_maintenance_kcal,
    rawMaintenanceKcal: row.raw_maintenance_kcal,
    maintenanceKcal: row.maintenance_kcal,
    kcalTarget: row.kcal_target,
    proteinTargetG: row.protein_target_g,
    trendWeightKg: row.trend_weight_kg,
    trendChangeKg: row.trend_change_kg,
    windowDays: row.window_days,
    completeDaysInWindow: row.complete_days_in_window,
    averageIntakeKcal: row.average_intake_kcal,
    completeDaysInWeek: row.complete_days_in_week,
    goalRateRequestedKgPerWeek: row.goal_rate_requested_kg_per_week,
    goalRateAppliedKgPerWeek: row.goal_rate_applied_kg_per_week,
    proteinGPerKg: row.protein_g_per_kg,
    calorieFloorKcal: row.calorie_floor_kcal,
    floorApplied: row.floor_applied,
    rateCapped: row.rate_capped,
    goalMode,
    targetWeightKg: row.target_weight_kg,
  }
}

// The newest check-in this version can read; an unreadable row never hides older ones.
const readableCheckins = async (db: LocalDb): Promise<CheckinFields[]> =>
  (await visibleRows(db, checkinsSpec)).flatMap((row) => {
    const fields = fieldsFromRow(row)
    return fields ? [fields] : []
  })

const newest = (checkins: readonly CheckinFields[]): CheckinFields | null =>
  [...checkins].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null

export const latestCheckin = async (db: LocalDb): Promise<CheckinFields | null> =>
  newest(await readableCheckins(db))

// Whether a check-in is due, from the latest one's date alone, as checkinState works it out.
// Not until this device has pulled check-ins once: before that, an empty table on a new device
// doesn't mean there are none (decision 0083).
export const checkinDue = async (db: LocalDb, today: string): Promise<boolean> => {
  const pulled = await db.sync_state.get(checkinsSpec.name)
  if (pulled?.lastPullAt == null) return false
  return isCheckinDue((await latestCheckin(db))?.date ?? null, today)
}

const checkinOn = async (db: LocalDb, day: string): Promise<CheckinFields | null> =>
  checkinInEffect(await readableCheckins(db), day)

// What each day's targets are worked out from (decision 0033): a check-in's targets, the
// higher of its floor and the profile's, and the profile's higher-calorie days. The check-in is
// the latest, or with a day the one in effect that day (decision 0036), so a day's bars agree
// with its ring in the week strip. Null before the first check-in.
export const weekPlan = async (
  db: LocalDb,
  userId: string,
  day?: string,
): Promise<WeekPlan | null> => {
  const [latest, profile] = await Promise.all([
    day === undefined ? latestCheckin(db) : checkinOn(db, day),
    readProfile(db, userId),
  ])
  if (!latest) return null
  const settings = profileSettings(profile)
  return {
    kcalTarget: latest.kcalTarget,
    proteinTargetG: latest.proteinTargetG,
    floorKcal: Math.max(latest.calorieFloorKcal, settings.calorieFloorKcal),
    calorieDays: settings.calorieDays ?? { days: 0, extraKcal: 0 },
  }
}

// Stored when the user saves the check-in screen. A second save the same day, from any device,
// writes the same row.
export const saveCheckin = async (
  db: LocalDb,
  clock: Clock,
  userId: string,
  fields: CheckinFields,
): Promise<void> => {
  const row = await checkinRow(userId, fields)
  const target = fields.targetWeightKg
  const reached = fields.status === 'updated' && fields.goalMode === 'goal_reached'
  if (!reached || target === null) {
    await writeRow(db, checkinsSpec, row, clock)
    return
  }
  // A reached goal switches the profile to keeping that weight (decision 0035), in the same
  // transaction, so the next check-in can't head for the goal again.
  await db.transaction('rw', [db.rows('checkins'), db.rows('profile'), db.outbox], async () => {
    await writeRow(db, checkinsSpec, row, clock)
    const profile = await readProfile(db, userId)
    // Only while the profile still holds the goal this check-in planned from, so a goal changed
    // since is kept.
    if (profile && profile.target_weight_kg === target && profile.goal_rate_kg_per_week !== 0) {
      await writeRow(
        db,
        profileSpec,
        { ...profile, goal_rate_kg_per_week: 0, target_weight_kg: target },
        clock,
      )
    }
  })
}

export type GoalBasis = {
  // The latest check-in's estimate; null before the first.
  maintenanceKcal: number | null
  // Today's trend weight, rounded as stored; null before the first weigh-in.
  trendWeightKg: number | null
  floorKcal: number
}

// What the profile form previews a goal from: the latest estimate, today's trend, and the
// profile's floor, which the next check-in uses.
export const goalBasis = async (db: LocalDb, userId: string, today: string): Promise<GoalBasis> => {
  const [latest, profile, weights] = await Promise.all([
    latestCheckin(db),
    readProfile(db, userId),
    weighIns(db),
  ])
  const trendKg = trend(weights, today, today)[0]?.trendKg
  return {
    maintenanceKcal: latest?.maintenanceKcal ?? null,
    trendWeightKg: trendKg === undefined ? null : roundTo(trendKg, 2),
    floorKcal: profileSettings(profile).calorieFloorKcal,
  }
}

// Whether each stored day in the range is marked complete.
const completeFlags = async (
  db: LocalDb,
  first: string,
  last: string,
): Promise<Map<string, boolean>> => {
  const complete = new Map<string, boolean>()
  for (const raw of await db
    .rows('days')
    .where('date')
    .between(first, last, true, true)
    .toArray()) {
    const day = daysSpec.parse(raw)
    if (day && day.deleted_at === null) complete.set(day.date, day.complete)
  }
  return complete
}

// The days between first and last with a weigh-in.
const weighInDays = async (db: LocalDb, first: string, last: string): Promise<Set<string>> => {
  const dates = new Set<string>()
  for (const raw of await db
    .rows('weights')
    .where('date')
    .between(first, last, true, true)
    .toArray()) {
    const row = weightsSpec.parse(raw)
    if (row && row.deleted_at === null) dates.add(row.date)
  }
  return dates
}

// Each day's logged kcal and whether it's marked complete, for the days before today.
const intakeDays = async (db: LocalDb, today: string): Promise<DayIntake[]> => {
  const first = addDays(today, -INTAKE_DAYS)
  const last = addDays(today, -1)
  const [entries, complete] = await Promise.all([
    entriesBetween(db, first, last),
    completeFlags(db, first, last),
  ])
  const dates = new Set([...complete.keys(), ...entries.map((entry) => entry.date)])
  return [...dates].sort().map((date) => ({
    date,
    kcal: sumNutrients(entries.filter((entry) => entry.date === date)).kcal,
    complete: complete.get(date) ?? false,
  }))
}

export type CheckinState = {
  latest: CheckinFields | null
  due: boolean
  unit: WeightUnit
  // The check-in to save, or why it can't run; null when none is due.
  outcome: CheckinOutcome | null
  // Where the shown check-in's goal weight began: the ready one's, or else the latest's.
  goalStart: GoalStart | null
  // Where the latest check-in's goal weight began, for Plan's cards while one is due (phase 35).
  latestGoalStart: GoalStart | null
}

export const checkinState = async (
  db: LocalDb,
  userId: string,
  today: string,
): Promise<CheckinState> => {
  const [checkins, profile] = await Promise.all([readableCheckins(db), readProfile(db, userId)])
  const latest = newest(checkins)
  const unit = profile?.units === 'imperial' ? 'lb' : 'kg'
  const due = isCheckinDue(latest?.date ?? null, today)
  const startOf = (shown: CheckinFields | null) => (shown ? goalStart(shown, checkins) : null)
  const latestGoalStart = startOf(latest)
  if (!due) return { latest, due, unit, outcome: null, goalStart: latestGoalStart, latestGoalStart }

  const settings = profileSettings(profile)
  const outcome = runCheckin({
    today,
    weighIns: await weighIns(db),
    days: await intakeDays(db, today),
    previous: latest ? toPrevious(latest) : null,
    body: {
      heightCm: settings.heightCm,
      birthDate: settings.birthDate,
      sex: settings.sex,
      activityLevel: settings.activityLevel,
    },
    settings: {
      goalRateKgPerWeek: settings.goalRateKgPerWeek,
      targetWeightKg: settings.targetWeightKg,
      proteinGPerKg: settings.proteinGPerKg,
      calorieFloorKcal: settings.calorieFloorKcal,
    },
  })
  return {
    latest,
    due,
    unit,
    outcome,
    goalStart: outcome.kind === 'ready' ? startOf(outcome.checkin) : latestGoalStart,
    latestGoalStart,
  }
}

// Every day from first to last: what was logged, and its targets and maintenance estimate from
// the check-in in effect that day, the kcal target split by the profile's higher-calorie days
// now (decision 0036).
export const progressDays = async (
  db: LocalDb,
  userId: string,
  first: string,
  last: string,
): Promise<DayProgress[]> => {
  const [entries, complete, checkins, profile, weighed] = await Promise.all([
    entriesBetween(db, first, last),
    completeFlags(db, first, last),
    readableCheckins(db),
    readProfile(db, userId),
    weighInDays(db, first, last),
  ])
  const settings = profileSettings(profile)
  const byDate = new Map<string, typeof entries>()
  for (const entry of entries) {
    const list = byDate.get(entry.date)
    if (list) list.push(entry)
    else byDate.set(entry.date, [entry])
  }
  return Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => {
    const date = addDays(first, i)
    const logged = byDate.get(date) ?? []
    const totals = sumNutrients(logged)
    const checkin = checkinInEffect(checkins, date)
    return {
      date,
      logged: logged.length > 0 || complete.get(date) === true,
      kcal: totals.kcal,
      proteinG: totals.proteinG,
      targetKcal:
        checkin === null
          ? null
          : kcalTargetOn(
              date,
              checkin.kcalTarget,
              Math.max(checkin.calorieFloorKcal, settings.calorieFloorKcal),
              settings.calorieDays ?? { days: 0, extraKcal: 0 },
            ),
      targetProteinG: checkin?.proteinTargetG ?? null,
      maintenanceKcal: checkin?.maintenanceKcal ?? null,
      complete: complete.get(date) === true,
      weighedIn: weighed.has(date),
    }
  })
}

// logged: an entry of any kcal, or marked complete, as on the habit calendars; the strip's dot.
export type WeekDay = { date: string; kcal: number; targetKcal: number | null; logged: boolean }

// rings: whether the strip keeps room for rings, which it does in every week once there's any
// check-in, so it doesn't change height on the way back past the first one (phase 32).
export type Week = { days: WeekDay[]; rings: boolean }

// Each day of the day's week, Monday to Sunday, for the log's strip.
export const weekSummary = async (db: LocalDb, userId: string, day: string): Promise<Week> => {
  const dates = weekDays(day)
  const [week, checkins] = await Promise.all([
    progressDays(db, userId, dates[0] ?? day, dates[6] ?? day),
    readableCheckins(db),
  ])
  return {
    days: week.map(({ date, kcal, targetKcal, logged }) => ({ date, kcal, targetKcal, logged })),
    rings: checkins.length > 0,
  }
}
