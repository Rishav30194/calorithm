import { useEffect, useId, useRef, useState } from 'react'

import type { CalorieDays } from '@/domain/calorieDays'
import type { CheckinFields } from '@/domain/checkin'
import { formatKcal, formatWeight } from '@/domain/format'
import type { GoalStart } from '@/domain/goal'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { Sheet, SheetBack } from '../kit/Sheet'
import { Stat } from '../kit/Stat'
import {
  ChangeLabel,
  count,
  GoalProgress,
  howEstimated,
  TargetNumbers,
  WeekByDay,
  weekByDay,
  weightChange,
} from './parts'

type Step = 'week' | 'estimate' | 'targets' | 'save'

// A skipped week has no new estimate or targets: why, then the same targets to save.
export const stepsFor = (checkin: CheckinFields): readonly Step[] =>
  checkin.status === 'skipped' ? ['week', 'save'] : ['week', 'estimate', 'targets', 'save']

type Props = {
  // The check-in as it was when the sheet opened, so a sync while it's open changes nothing
  // the user is reading.
  checkin: CheckinFields
  unit: WeightUnit
  locale: string
  goalStart: GoalStart | null
  calorieDays?: CalorieDays | undefined
  opener: HTMLElement | null
  onSave: (checkin: CheckinFields) => Promise<void>
  onClose: () => void
  onSaved: () => void
}

const Row = ({ term, value, detail }: { term: string; value: string; detail?: string }) => (
  <div>
    <dt className="text-caption text-muted">{term}</dt>
    <dd className="font-semibold tabular-nums">{value}</dd>
    {detail !== undefined && <dd className="text-caption text-muted">{detail}</dd>}
  </div>
)

const changeText = (kg: number, unit: WeightUnit, locale: string): string => {
  const text = strings.checkin.guided
  return weightChange(kg, unit, locale, {
    down: text.changeDown,
    up: text.changeUp,
    flat: text.changeFlat,
  })
}

// The trend, how it moved, what was eaten, and how many days counted; a skipped week says why.
const YourWeek = ({ checkin, unit, locale }: Pick<Props, 'checkin' | 'unit' | 'locale'>) => {
  const text = strings.checkin
  const guided = text.guided
  const { trendChangeKg, windowDays, averageIntakeKcal, completeDaysInWindow } = checkin
  return (
    <>
      {checkin.status === 'skipped' && (
        <p>{text.skipped(count(checkin.completeDaysInWeek, locale))}</p>
      )}
      <dl className="flex flex-col gap-3">
        <Row term={guided.trendWeight} value={formatWeight(checkin.trendWeightKg, unit, locale)} />
        {trendChangeKg !== null && windowDays !== null && (
          <Row
            term={guided.trendChange(count(windowDays, locale))}
            value={changeText(trendChangeKg, unit, locale)}
          />
        )}
        {averageIntakeKcal !== null && completeDaysInWindow !== null && windowDays !== null && (
          <Row
            term={guided.averageIntake}
            value={text.perDay(formatKcal(averageIntakeKcal, locale))}
            detail={guided.intakeDays(
              count(completeDaysInWindow, locale),
              count(windowDays, locale),
            )}
          />
        )}
        <Row
          term={guided.completeDays}
          value={guided.completeOf(count(checkin.completeDaysInWeek, locale))}
        />
      </dl>
    </>
  )
}

// The guided check-in (decision 0084): one step at a time in a sheet, Back in its header and
// Next in its footer, ending in Save. Each step's heading takes focus so a screen reader reads
// where it is.
export const GuidedCheckin = ({
  checkin,
  unit,
  locale,
  goalStart,
  calorieDays,
  opener,
  onSave,
  onClose,
  onSaved,
}: Props) => {
  const text = strings.checkin
  const guided = text.guided
  const steps = stepsFor(checkin)
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle')
  const heading = useRef<HTMLHeadingElement>(null)
  const headingId = useId()
  const step = steps[index] ?? 'save'
  const last = index === steps.length - 1
  const week = weekByDay(checkin, calorieDays)

  // On opening and on each change of step only, so a tap doesn't pull a screen reader back to
  // the heading. It runs after the sheet's own effect has opened its dialog, so focus can land
  // inside it.
  const focused = useRef<number | null>(null)
  useEffect(() => {
    if (focused.current === index) return
    focused.current = index
    heading.current?.focus()
  })

  // A failed save's alert belongs to that try; leaving the step clears it.
  const goTo = (next: number) => {
    setStatus('idle')
    setIndex(next)
  }

  const save = async () => {
    setStatus('busy')
    try {
      await onSave(checkin)
      onSaved()
    } catch {
      setStatus('failed')
    }
  }

  // A save still running finishes first, so the sheet can't close under it.
  const close = () => {
    if (status !== 'busy') onClose()
  }

  const body = () => {
    switch (step) {
      case 'week':
        return <YourWeek checkin={checkin} unit={unit} locale={locale} />
      case 'estimate':
        return (
          <>
            <Stat value={text.perDay(formatKcal(checkin.maintenanceKcal, locale))} />
            <ChangeLabel checkin={checkin} locale={locale} />
            <p className="text-caption">{howEstimated(checkin, unit, locale)}</p>
          </>
        )
      case 'targets':
        return (
          <>
            <TargetNumbers checkin={checkin} unit={unit} locale={locale} />
            {week && <WeekByDay week={week} locale={locale} />}
            <GoalProgress checkin={checkin} unit={unit} locale={locale} goalStart={goalStart} />
          </>
        )
      case 'save':
        return (
          <>
            <TargetNumbers checkin={checkin} unit={unit} locale={locale} />
            {checkin.status === 'skipped' ? (
              <p>{guided.saveSkipped}</p>
            ) : (
              <dl>
                <Row
                  term={text.estimate}
                  value={text.perDay(formatKcal(checkin.maintenanceKcal, locale))}
                />
              </dl>
            )}
            {status === 'failed' && (
              <p role="alert" className="text-danger">
                {text.failed}
              </p>
            )}
          </>
        )
    }
  }

  const position = guided.step(count(index + 1, locale), count(steps.length, locale))
  return (
    <Sheet
      title={guided.title}
      closeLabel={guided.close}
      onClose={close}
      opener={opener}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2">
            <span className="sr-only">{position}</span>
            {steps.map((name, at) => (
              <span
                key={name}
                aria-hidden="true"
                data-step-dot={at === index ? 'current' : 'other'}
                className={`size-2 rounded-full ${at === index ? 'bg-text' : 'bg-track'}`}
              />
            ))}
          </p>
          {last ? (
            // Keys keep Save a new button, so a quick second tap on Next can't land on it.
            <Button
              key="save"
              variant="primary"
              onClick={() => void save()}
              disabled={status === 'busy'}
            >
              {status === 'busy' ? text.saving : text.save}
            </Button>
          ) : (
            <Button key="next" variant="primary" onClick={() => goTo(index + 1)}>
              {guided.next}
            </Button>
          )}
        </div>
      }
    >
      {index > 0 && status !== 'busy' && (
        <SheetBack label={guided.back} onBack={() => goTo(index - 1)} />
      )}
      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        <h3 ref={heading} id={headingId} tabIndex={-1} className="text-heading font-semibold">
          {guided.steps[step]}
        </h3>
        {body()}
      </section>
    </Sheet>
  )
}
