import { useId, useMemo, useRef, useState } from 'react'

import type { SetWeighInResult } from '@/data/weights'
import { addDays } from '@/domain/dates'
import { formatWeight } from '@/domain/format'
import { trend, trendChange, type WeighIn } from '@/domain/trend'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { rangeStart, rangeStats, type WeightRange, weightRanges } from '@/domain/weightRange'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { Card, CardHeader } from '../kit/Card'
import { EmptyState } from '../kit/EmptyState'
import { IconButton } from '../kit/IconButton'
import { ChevronRightIcon, PlusIcon } from '../kit/icons'
import { HeaderAction } from '../kit/ScreenHeader'
import { SegmentedControl } from '../kit/SegmentedControl'
import { Stat } from '../kit/Stat'
import { formatDay } from './days'
import { EditWeighIn } from './EditWeighIn'
import { formatMonth, groupByMonth, type MonthGroup, monthOf } from './months'
import { WeighInForm } from './WeighInForm'
import { WeightChart } from './WeightChart'

// The trend at the top needs a weigh-in in the 90 days ending today; one carried from months
// ago isn't current. The average and chart follow the chosen range; the weigh-ins list covers
// the whole history, by month.
export const RECENT_DAYS = 90
// The range shown first, the length of the earlier fixed window.
const DEFAULT_RANGE: WeightRange = '3m'

type Props = {
  today: string
  unit: WeightUnit
  locale: string
  // Oldest first.
  weighIns: readonly WeighIn[]
  onSave: (weighIn: WeighIn) => Promise<SetWeighInResult>
  onRemove: (date: string) => Promise<void>
}

type ChangeWords = {
  steady: string
  down: (amount: string) => string
  up: (amount: string) => string
}

const changeText = (kg: number, unit: WeightUnit, locale: string, words: ChangeWords): string => {
  // Compared as shown, so a change that rounds to 0.0 reads as no change.
  const shown = Math.round(fromKg(Math.abs(kg), unit) * 10) / 10
  if (shown === 0) return words.steady
  const amount = formatWeight(Math.abs(kg), unit, locale)
  return kg < 0 ? words.down(amount) : words.up(amount)
}

const RangePicker = ({
  range,
  onChange,
}: {
  range: WeightRange
  onChange: (range: WeightRange) => void
}) => (
  <SegmentedControl
    legend={strings.weight.range}
    name="weight-range"
    options={weightRanges.map((option) => ({
      value: option,
      label: (
        <>
          <span aria-hidden="true">{strings.weight.ranges[option].short}</span>
          <span className="sr-only">{strings.weight.ranges[option].long}</span>
        </>
      ),
    }))}
    value={range}
    onChange={onChange}
    // Two rows of three below 17.25rem, at large text, and three rows of two below 10rem
    // (decision 0062).
    layout="grid grid-cols-6 @max-[17.25rem]:grid-cols-3 @max-[10rem]:grid-cols-2"
  />
)

// One month's weigh-ins: its heading opens or closes it, and a closed month draws no rows.
const Month = ({
  group,
  open,
  onToggle,
  unit,
  locale,
  onEdit,
}: {
  group: MonthGroup
  open: boolean
  onToggle: () => void
  unit: WeightUnit
  locale: string
  onEdit: (weighIn: WeighIn) => void
}) => {
  const text = strings.weight
  const id = useId()
  const name = formatMonth(group.month, locale)
  const count = group.points.length
  return (
    <li className="border-t border-divider">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center gap-2 text-left"
        >
          <span className={open ? 'rotate-90 text-muted' : 'text-muted'}>
            <ChevronRightIcon />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="font-medium">{name}</span>
            <span className="text-caption text-muted">
              {text.monthCount(new Intl.NumberFormat(locale).format(count), count === 1)}
            </span>
          </span>
        </button>
      </h3>
      {open && (
        <table id={id} aria-label={name} className="mb-2 w-full text-left">
          <thead className="text-caption text-muted">
            <tr>
              <th scope="col" className="py-1 font-medium">
                {text.date}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {text.weight(unit)}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {text.trendColumn}
              </th>
            </tr>
          </thead>
          <tbody>
            {group.points.map((point) => {
              const day = formatDay(point.date, locale)
              const kg = point.weighInKg ?? 0
              return (
                <tr key={point.date} className="border-t border-divider">
                  <th scope="row" className="font-normal">
                    <button
                      type="button"
                      aria-label={text.edit(day)}
                      onClick={() => onEdit({ date: point.date, kg })}
                      className="min-h-11 w-full text-left underline underline-offset-4"
                    >
                      {day}
                    </button>
                  </th>
                  <td className="text-right tabular-nums">{formatWeight(kg, unit, locale)}</td>
                  <td className="text-right tabular-nums text-muted">
                    {formatWeight(point.trendKg, unit, locale)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </li>
  )
}

export const WeightView = ({ today, unit, locale, weighIns, onSave, onRemove }: Props) => {
  const text = strings.weight
  const historyId = useId()
  const [editing, setEditing] = useState<WeighIn | null>(null)
  // The weigh-in sheet, with the button that opened it, which gets focus back; null when shut.
  const [weighingFrom, setWeighingFrom] = useState<{ opener: HTMLElement } | null>(null)
  const plus = useRef<HTMLButtonElement>(null)
  const [range, setRange] = useState<WeightRange>(DEFAULT_RANGE)
  // Months opened or closed by hand; any other month is open only if it's the latest.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map())
  const recentFrom = addDays(today, -(RECENT_DAYS - 1))
  // The whole history, so a range's first days carry the trend from earlier weigh-ins.
  const all = useMemo(() => trend(weighIns, weighIns[0]?.date ?? today, today), [weighIns, today])
  const recent = useMemo(() => all.filter((point) => point.date >= recentFrom), [all, recentFrom])
  const from = rangeStart(range, today, weighIns[0]?.date ?? null)
  const points = useMemo(() => all.filter((point) => point.date >= from), [all, from])
  const stats = rangeStats(all, from, today)
  const months = useMemo(() => groupByMonth(all), [all])
  const latestMonth = months[0]?.month
  const isOpen = (month: string): boolean => toggled.get(month) ?? month === latestMonth
  const setOpen = (month: string, open: boolean) =>
    setToggled((current) => new Map(current).set(month, open))
  // The range no longer moves to show a weigh-in saved before it (decision 0054); the list
  // covers the whole history, so the saved day's month opens instead.
  const save = async (weighIn: WeighIn): Promise<SetWeighInResult> => {
    const result = await onSave(weighIn)
    if (result.ok) setOpen(monthOf(weighIn.date), true)
    return result
  }
  const savedDays = useMemo(() => new Set(weighIns.map((weighIn) => weighIn.date)), [weighIns])
  const latest = recent.some((point) => point.weighInKg !== null) ? recent.at(-1) : undefined
  const change = latest ? trendChange(recent, today, 7) : null

  return (
    <div className="flex flex-col gap-6">
      <HeaderAction>
        <IconButton
          ref={plus}
          look="plain"
          label={text.add}
          onClick={(event) => setWeighingFrom({ opener: event.currentTarget })}
        >
          <PlusIcon />
        </IconButton>
      </HeaderAction>

      {/* Phase 34: the day's weigh-in starts from the first screen (decision 0081). */}
      {!savedDays.has(today) && (
        <Card>
          <CardHeader
            title={text.todayCard.title}
            level={2}
            detail={text.todayCard.detail}
            actions={
              <Button
                variant="primary"
                compact
                // A save takes the card away, so focus goes back to the header's + instead.
                onClick={(event) =>
                  setWeighingFrom({ opener: plus.current ?? event.currentTarget })
                }
              >
                {text.add}
              </Button>
            }
          />
        </Card>
      )}

      <Card className="flex flex-col gap-4">
        {latest ? (
          <Stat
            value={text.trend(formatWeight(latest.trendKg, unit, locale))}
            {...(change !== null && { detail: changeText(change, unit, locale, text) })}
          />
        ) : (
          <EmptyState message={weighIns.length === 0 ? text.empty : text.noneRecent} />
        )}
        {weighIns.length > 0 && (
          <div className="@container flex flex-col gap-3">
            <RangePicker range={range} onChange={setRange} />
            {stats.averageKg === null ? (
              <EmptyState message={text.noneInRange} />
            ) : (
              <p>
                <span className="font-semibold">
                  {text.rangeAverage(formatWeight(stats.averageKg, unit, locale))}
                </span>
                {stats.changeKg !== null && (
                  <span className="block text-muted">
                    {changeText(stats.changeKg, unit, locale, {
                      steady: text.rangeSteady,
                      down: text.rangeDown,
                      up: text.rangeUp,
                    })}
                  </span>
                )}
              </p>
            )}
            {stats.weighIns > 0 && (
              <WeightChart points={points} from={from} to={today} unit={unit} locale={locale} />
            )}
          </div>
        )}
      </Card>

      {months.length > 0 && (
        <section aria-labelledby={historyId} className="flex flex-col gap-2">
          <h2 id={historyId} className="text-heading font-semibold">
            {text.history}
          </h2>
          <ul className="border-b border-divider">
            {months.map((group) => (
              <Month
                key={group.month}
                group={group}
                open={isOpen(group.month)}
                onToggle={() => setOpen(group.month, !isOpen(group.month))}
                unit={unit}
                locale={locale}
                onEdit={setEditing}
              />
            ))}
          </ul>
        </section>
      )}

      {weighingFrom && (
        <WeighInForm
          today={today}
          unit={unit}
          locale={locale}
          savedDays={savedDays}
          onSave={save}
          onClose={() => setWeighingFrom(null)}
          opener={weighingFrom.opener}
        />
      )}

      {editing && (
        <EditWeighIn
          weighIn={editing}
          today={today}
          unit={unit}
          locale={locale}
          onSave={save}
          onRemove={onRemove}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
