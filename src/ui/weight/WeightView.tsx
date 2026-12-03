import { useMemo, useState } from 'react'

import type { SetWeighInResult } from '@/data/weights'
import { addDays } from '@/domain/dates'
import { formatWeight } from '@/domain/format'
import { trend, trendChange, type WeighIn } from '@/domain/trend'
import { fromKg, type WeightUnit } from '@/domain/weight'
import { rangeStart, rangeStats, type WeightRange, weightRanges } from '@/domain/weightRange'
import { strings } from '@/strings'

import { formatDay } from './days'
import { EditWeighIn } from './EditWeighIn'
import { WeighInForm } from './WeighInForm'
import { WeightChart } from './WeightChart'

// The trend at the top needs a weigh-in in the 90 days ending today; one carried from months
// ago isn't current. The chart and table follow the chosen range.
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
  <fieldset className="grid grid-cols-6 gap-1">
    <legend className="sr-only">{strings.weight.range}</legend>
    {weightRanges.map((option) => (
      <label
        key={option}
        className={`flex min-h-11 cursor-pointer items-center justify-center rounded-control border text-caption font-medium has-focus-visible:outline-2 ${
          range === option
            ? 'border-accent bg-accent font-semibold text-accent-text'
            : 'border-control'
        }`}
      >
        <input
          type="radio"
          name="weight-range"
          value={option}
          checked={range === option}
          onChange={() => onChange(option)}
          className="sr-only"
        />
        <span aria-hidden="true">{strings.weight.ranges[option].short}</span>
        <span className="sr-only">{strings.weight.ranges[option].long}</span>
      </label>
    ))}
  </fieldset>
)

export const WeightView = ({ today, unit, locale, weighIns, onSave, onRemove }: Props) => {
  const text = strings.weight
  const [editing, setEditing] = useState<WeighIn | null>(null)
  const [range, setRange] = useState<WeightRange>(DEFAULT_RANGE)
  const recentFrom = addDays(today, -(RECENT_DAYS - 1))
  // The whole history, so a range's first days carry the trend from earlier weigh-ins.
  const all = useMemo(() => trend(weighIns, weighIns[0]?.date ?? today, today), [weighIns, today])
  const recent = useMemo(() => all.filter((point) => point.date >= recentFrom), [all, recentFrom])
  const from = rangeStart(range, today, weighIns[0]?.date ?? null)
  const points = useMemo(() => all.filter((point) => point.date >= from), [all, from])
  const stats = rangeStats(all, from, today)
  // A weigh-in saved for a day before the range would vanish from the table, so the range
  // widens to the shortest that shows it.
  const save = async (weighIn: WeighIn): Promise<SetWeighInResult> => {
    const result = await onSave(weighIn)
    if (result.ok && weighIn.date < from) {
      const first = weighIns[0]?.date ?? weighIn.date
      const earliest = weighIn.date < first ? weighIn.date : first
      setRange(
        weightRanges.find((option) => rangeStart(option, today, earliest) <= weighIn.date) ?? 'all',
      )
    }
    return result
  }
  const savedDays = useMemo(() => new Set(weighIns.map((weighIn) => weighIn.date)), [weighIns])
  const listed = points.filter((point) => point.weighInKg !== null).reverse()
  const latest = recent.some((point) => point.weighInKg !== null) ? recent.at(-1) : undefined
  const change = latest ? trendChange(recent, today, 7) : null

  return (
    <div className="flex flex-col gap-6">
      {latest ? (
        <div className="rounded-card bg-surface p-3">
          <p className="text-display font-semibold">
            {text.trend(formatWeight(latest.trendKg, unit, locale))}
          </p>
          {change !== null && (
            <p className="text-muted">{changeText(change, unit, locale, text)}</p>
          )}
        </div>
      ) : (
        <p className="text-muted">{weighIns.length === 0 ? text.empty : text.noneRecent}</p>
      )}

      <WeighInForm today={today} unit={unit} locale={locale} savedDays={savedDays} onSave={save} />

      {weighIns.length > 0 && (
        <div className="flex flex-col gap-3">
          <RangePicker range={range} onChange={setRange} />
          {stats.averageKg === null ? (
            <p className="text-muted">{text.noneInRange}</p>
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

      {listed.length > 0 && (
        <section className="flex flex-col gap-2">
          <table className="w-full text-left">
            <caption className="mb-2 text-left text-heading font-semibold">{text.history}</caption>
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
              {listed.map((point) => {
                const day = formatDay(point.date, locale)
                const kg = point.weighInKg ?? 0
                return (
                  <tr key={point.date} className="border-t border-divider">
                    <th scope="row" className="font-normal">
                      <button
                        type="button"
                        aria-label={text.edit(day)}
                        onClick={() => setEditing({ date: point.date, kg })}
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
        </section>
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
