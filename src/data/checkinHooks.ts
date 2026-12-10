import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'

import { type CalorieDays, type DayTargets, dayTargets, type WeekPlan } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import type { DayProgress } from '@/domain/progress'

import {
  type CheckinState,
  checkinDue,
  checkinState,
  type GoalBasis,
  goalBasis,
  progressDays,
  saveCheckin,
  type Week,
  weekPlan,
  weekSummary,
} from './checkins'
import { useData } from './DataProvider'
import { profileSettings, readProfile } from './profile'

// Whether a check-in is due, and the one to save. Undefined while loading. Recomputed as the
// log, weigh-ins, or profile change.
export const useCheckinState = (today: string): CheckinState | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(() => checkinState(ctx.db, userId, today), [ctx.db, userId, today])
}

// Whether a check-in is due, for the Plan tab's badge (decision 0083), without running the
// check-in itself. Undefined while loading; a save clears it. The shell reads it above every
// screen's error boundary, so a failed read hides the badge rather than throw; Plan's own
// read shows the error with a retry.
export const useCheckinDue = (today: string): boolean | undefined => {
  const { ctx } = useData()
  return useLiveQuery(() => checkinDue(ctx.db, today).catch(() => false), [ctx.db, today])
}

// A save asks sync to run a few seconds later, as other writes do.
export const useSaveCheckin = (): ((fields: CheckinFields) => Promise<void>) => {
  const { ctx, userId, engine } = useData()
  return useCallback(
    async (fields) => {
      await saveCheckin(ctx.db, ctx.clock, userId, fields)
      engine.request('write')
    },
    [ctx, userId, engine],
  )
}

// What each day's targets are worked out from; null before the first check-in, undefined
// while loading. Recomputed as check-ins or the profile change.
export const useWeekPlan = (): WeekPlan | null | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(() => weekPlan(ctx.db, userId), [ctx.db, userId])
}

// The profile's higher-calorie days, none when not set; undefined while loading.
export const useCalorieDays = (): CalorieDays | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(
    async () =>
      profileSettings(await readProfile(ctx.db, userId)).calorieDays ?? { days: 0, extraKcal: 0 },
    [ctx.db, userId],
  )
}

// A day's targets: those of the check-in in effect that day (decision 0036), with its weekday's kcal
// (decision 0033); null before the first check-in, undefined while loading.
export const useTargets = (date: string): DayTargets | null | undefined => {
  const { ctx, userId } = useData()
  const plan = useLiveQuery(() => weekPlan(ctx.db, userId, date), [ctx.db, userId, date])
  return plan ? dayTargets(plan, date) : plan
}

// What the profile form previews a goal from (decision 0035); undefined while loading.
export const useGoalBasis = (today: string): GoalBasis | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(() => goalBasis(ctx.db, userId, today), [ctx.db, userId, today])
}

// The day's week for the log's strip (decision 0036); undefined while loading.
export const useWeekSummary = (date: string): Week | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(() => weekSummary(ctx.db, userId, date), [ctx.db, userId, date])
}

// Every day from first to last for the progress views (phase 20); undefined while loading.
export const useProgressDays = (first: string, last: string): DayProgress[] | undefined => {
  const { ctx, userId } = useData()
  return useLiveQuery(
    () => progressDays(ctx.db, userId, first, last),
    [ctx.db, userId, first, last],
  )
}
