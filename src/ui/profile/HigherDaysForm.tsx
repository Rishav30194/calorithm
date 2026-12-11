import { useState } from 'react'

import {
  higherDayCount,
  MAX_HIGHER_DAYS,
  maxExtraKcal,
  type WeekPlan,
  weekTargets,
} from '@/domain/calorieDays'
import { formatKcal } from '@/domain/format'
import type { ProfileSettings } from '@/domain/profile'
import { strings } from '@/strings'

import { weekdayNames } from '../dates'
import { ChipGroup } from '../kit/ChipGroup'
import { TextField } from '../kit/TextField'
import { WeekTargets } from '../WeekTargets'
import { SectionActions, type SectionProps, useSectionForm } from './useSectionForm'

type Props = SectionProps & {
  // The latest check-in's targets and the setting, for the week preview and the extra's
  // limit; null before the first check-in.
  plan: WeekPlan | null
}

// The Higher-calorie days section (decision 0033). The calorie floor is set in Goal and
// targets, so its saved value sets the limit here.
export const HigherDaysForm = ({ plan, ...props }: Props) => {
  const text = strings.profile
  const { settings, locale } = props
  const { values, set, errors, status, submit } = useSectionForm({
    ...props,
    section: 'higherDays',
  })
  // Set when the extra is more than the calorie floor allows at the latest target.
  const [daysLimit, setDaysLimit] = useState<number | null>(null)

  // The floor the targets use: the plan's (the higher of the check-in's and the saved
  // profile's), or the saved profile's before the first check-in.
  const floor = plan?.floorKcal ?? settings.calorieFloorKcal
  // The most extra the floor allows at the latest target, or null before the first check-in.
  const allowedExtra = (): number | null =>
    plan === null ? null : maxExtraKcal(plan.kcalTarget, floor, higherDayCount(values.higherDays))

  const checkExtra = ({ calorieDays }: Partial<ProfileSettings>) => {
    const allowed = allowedExtra()
    if (!calorieDays || allowed === null || calorieDays.extraKcal <= allowed) return null
    setDaysLimit(allowed)
    return { calorieDays: true as const }
  }

  const toggleDay = (weekday: number) => set('higherDays', values.higherDays ^ (1 << weekday))

  const extra = Number(values.higherExtra)
  const typedExtra = values.higherDays !== 0 && Number.isInteger(extra) && extra > 0
  const preview =
    plan !== null && typedExtra
      ? weekTargets(plan.kcalTarget, floor, { days: values.higherDays, extraKcal: extra })
      : null
  // While typing, before any save: the preview shows the trimmed week, so say why.
  const previewLimit = preview?.trimmed ? allowedExtra() : null
  const daysError = errors.calorieDays
    ? daysLimit === null
      ? text.errors.calorieDays
      : daysLimit === 0
        ? text.errors.calorieDaysNone
        : text.errors.calorieDaysMax(formatKcal(daysLimit, locale))
    : undefined
  const chosen = higherDayCount(values.higherDays)
  const names = weekdayNames(locale)
  const shortNames = weekdayNames(locale, 'short')
  const letters = weekdayNames(locale, 'narrow')

  return (
    <form
      onSubmit={(event) => {
        // Set again by the check, so a refusal for another reason doesn't name a stale limit.
        setDaysLimit(null)
        void submit(event, { check: checkExtra })
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <ChipGroup
        legend={text.higherDays}
        hint={text.higherDaysHint}
        chips={names.map((name, weekday) => {
          const checked = (values.higherDays & (1 << weekday)) !== 0
          return {
            name,
            short: shortNames[weekday] ?? name,
            letter: letters[weekday] ?? name,
            checked,
            // At least one day must give, so the seventh can't be picked.
            disabled: !checked && chosen >= MAX_HIGHER_DAYS,
          }
        })}
        onToggle={toggleDay}
      />
      {values.higherDays !== 0 && (
        <>
          <TextField
            label={text.higherExtra}
            value={values.higherExtra}
            onChange={(value) => set('higherExtra', value)}
            inputMode="numeric"
            error={daysError}
          />
          <section aria-label={text.week} className="flex flex-col gap-1">
            <h2 className="font-medium">{text.week}</h2>
            {plan === null ? (
              <p className="text-caption text-muted">{text.weekLater}</p>
            ) : (
              preview && (
                <>
                  <WeekTargets kcal={preview.kcal} locale={locale} />
                  {previewLimit !== null && (
                    <p className="text-caption text-muted">
                      {previewLimit === 0
                        ? text.errors.calorieDaysNone
                        : text.errors.calorieDaysMax(formatKcal(previewLimit, locale))}
                    </p>
                  )}
                </>
              )
            )}
          </section>
        </>
      )}

      <SectionActions status={status} />
    </form>
  )
}
