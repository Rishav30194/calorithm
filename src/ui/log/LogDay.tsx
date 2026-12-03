import { type FormEvent, useEffect, useId, useState } from 'react'

import type { WeekDay } from '@/data/checkins'
import type { LoggedEntry } from '@/data/log'
import type { DayView } from '@/data/logHooks'
import type { TargetView } from '@/data/storage'
import { addDays, EARLIEST_DAY, isDay } from '@/domain/dates'
import { formatAmount } from '@/domain/format'
import { type Meal, meals, missingCarbsOrFat } from '@/domain/nutrition'
import { strings } from '@/strings'

import { macroText } from '../macros'
import { routeHref } from '../routes'
import { SelectionBar } from './SelectionBar'
import { type ShownTargets, TargetProgress } from './TargetProgress'
import { WeekStrip } from './WeekStrip'

type Props = {
  date: string
  today: string
  day: DayView
  // The targets of the check-in in effect that day (decision 0036), with this weekday's kcal
  // (decision 0033), shown on today only; null before the first, undefined while loading.
  targets?: ShownTargets | null | undefined
  // The day's week for the strip; undefined while loading.
  week?: readonly WeekDay[] | undefined
  locale: string
  onAdd: (meal: Meal) => void
  onCopy: (meal: Meal) => void
  // Copies a whole day into this one; no button when left out.
  onCopyDay?: () => void
  onOpenEntry: (entry: LoggedEntry) => void
  onSetComplete: (complete: boolean) => Promise<void>
  // Eaten or left on the target bars, and its change; eaten without a toggle when left out.
  targetView?: { view: TargetView; onChange: (view: TargetView) => void }
  // Phase 17: entries selected to copy, move, or remove; no Select action when left out.
  selection?: Selection
  // Told when the day field opens or closes, so a swipe can't move the day under it.
  onPickingChange?: (picking: boolean) => void
}

export type Selection = {
  // Null while not selecting.
  ids: ReadonlySet<string> | null
  onStart: () => void
  onDone: () => void
  onToggle: (id: string) => void
  onCopy: () => void
  onMove: () => void
  onRemove: () => Promise<boolean>
  onMakeRecipe: () => void
}

// An entry's name, and its servings and nutrients, as both the button and the checkbox show it.
const EntryText = ({ entry, locale }: { entry: LoggedEntry; locale: string }) => (
  <>
    <span className="font-medium">{entry.name}</span>
    <span className="text-caption text-muted">
      {strings.log.entryDetail(
        strings.log.servings(formatAmount(entry.servings, locale), entry.servings === 1),
        macroText(entry, locale),
      )}
    </span>
  </>
)

export const dayTitle = (date: string, today: string, locale: string): string => {
  if (date === today) return strings.log.today
  if (date === addDays(today, -1)) return strings.log.yesterday
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(
    new Date(year, month - 1, day),
  )
}

export const dayHref = (date: string, today: string) =>
  routeHref({ tab: 'log', screen: 'log', date: date === today ? null : date })

export const LogDay = ({
  date,
  today,
  day,
  targets,
  week,
  locale,
  onAdd,
  onCopy,
  onCopyDay,
  onOpenEntry,
  onSetComplete,
  onPickingChange,
  targetView,
  selection,
}: Props) => {
  const text = strings.log
  const completeId = useId()
  const dayFieldId = useId()
  const [picking, setPickingState] = useState(false)
  const setPicking = (open: boolean) => {
    setPickingState(open)
    onPickingChange?.(open)
  }
  const [picked, setPicked] = useState(date)
  const pickedValid = isDay(picked) && picked >= EARLIEST_DAY
  const goToPicked = (event: FormEvent) => {
    event.preventDefault()
    if (!pickedValid) return
    setPicking(false)
    window.location.assign(dayHref(picked, today))
  }
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  // Shows the choice at once; the stored value catches up after the local write, and a change
  // synced from another device replaces it.
  const [complete, setCompleteShown] = useState(day.complete)
  useEffect(() => setCompleteShown(day.complete), [day.complete])
  const allEntries = meals.flatMap((meal) => day.byMeal[meal])
  const selecting = selection?.ids ?? null

  const setComplete = async (value: boolean) => {
    setCompleteShown(value)
    setSaving(true)
    setFailed(false)
    try {
      await onSetComplete(value)
    } catch {
      setCompleteShown(day.complete)
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        {date > EARLIEST_DAY ? (
          <a
            href={dayHref(addDays(date, -1), today)}
            className="inline-flex min-h-11 items-center rounded-control border border-control px-3 font-medium"
          >
            {text.previousDay}
          </a>
        ) : (
          // Keeps the title centred where there's no earlier day to go to.
          <span aria-hidden="true" className="invisible px-3">
            {text.previousDay}
          </span>
        )}
        <h2 className="text-center text-heading font-semibold">
          <button
            type="button"
            aria-expanded={picking}
            onClick={() => setPicking(!picking)}
            className="min-h-11 rounded-control px-2 underline decoration-dotted underline-offset-4"
          >
            {dayTitle(date, today, locale)}
            <span className="sr-only">{text.pickDayName}</span>
          </button>
        </h2>
        <a
          href={dayHref(addDays(date, 1), today)}
          className="inline-flex min-h-11 items-center rounded-control border border-control px-3 font-medium"
        >
          {text.nextDay}
        </a>
      </div>

      {picking && (
        <form onSubmit={goToPicked} className="flex items-end gap-2">
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor={dayFieldId} className="font-medium">
              {text.dayField}
            </label>
            <input
              id={dayFieldId}
              type="date"
              min={EARLIEST_DAY}
              value={picked}
              onChange={(event) => setPicked(event.target.value)}
              className="min-h-11 rounded-control border border-control bg-bg px-3 text-body"
            />
          </div>
          <button
            type="submit"
            disabled={!pickedValid}
            className="min-h-11 rounded-control bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
          >
            {text.show}
          </button>
        </form>
      )}

      {week && (
        <WeekStrip
          days={week}
          date={date}
          today={today}
          locale={locale}
          hrefFor={(day) => dayHref(day, today)}
        />
      )}

      <div className="flex flex-col gap-2">
        <p className="rounded-card bg-surface p-3">
          <span className="text-muted">{text.dayTotal} </span>
          <span className="font-semibold">
            {macroText(day.total, locale, allEntries.length === 0)}
          </span>
        </p>
        {missingCarbsOrFat(allEntries) && (
          <p className="text-caption text-muted">{text.missingCarbsOrFat}</p>
        )}
        {selection && selection.ids === null && allEntries.length > 0 && (
          <button
            type="button"
            onClick={selection.onStart}
            className="min-h-11 self-end rounded-control border border-control px-4 font-medium"
          >
            {text.select}
          </button>
        )}
        {selection?.ids && (
          <SelectionBar
            count={selection.ids.size}
            locale={locale}
            onCopy={selection.onCopy}
            onMove={selection.onMove}
            onRemove={selection.onRemove}
            onDone={selection.onDone}
            allFoods={allEntries.every(
              (entry) => !selection.ids?.has(entry.id) || entry.source?.kind === 'food',
            )}
            onMakeRecipe={selection.onMakeRecipe}
          />
        )}
        {/* Bars measure the day still being eaten; past days show in the week strip's rings. */}
        {date === today && targets !== undefined && (
          <TargetProgress
            total={day.total}
            targets={targets}
            locale={locale}
            {...(targetView && { view: targetView.view, onViewChange: targetView.onChange })}
          />
        )}
      </div>

      {meals.map((meal) => {
        const name = text.meals[meal]
        const entries = day.byMeal[meal]
        return (
          <section key={meal} aria-label={name} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-heading font-semibold">{name}</h3>
              <span className="text-caption text-muted">
                {macroText(day.mealTotals[meal], locale, entries.length === 0)}
              </span>
            </div>
            {entries.length === 0 ? (
              <p className="text-muted">{text.emptyMeal}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-divider border-y border-divider">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    {selecting ? (
                      <label className="flex min-h-14 w-full items-center gap-3 py-2">
                        <input
                          type="checkbox"
                          checked={selecting.has(entry.id)}
                          onChange={() => selection?.onToggle(entry.id)}
                          className="size-5 shrink-0 accent-accent"
                        />
                        <span className="flex flex-col">
                          <EntryText entry={entry} locale={locale} />
                        </span>
                      </label>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="flex min-h-14 w-full flex-col items-start justify-center py-2 text-left"
                      >
                        <EntryText entry={entry} locale={locale} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!selecting && (
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label={text.addTo(name)}
                  onClick={() => onAdd(meal)}
                  className="min-h-11 rounded-control bg-accent px-4 font-semibold text-accent-text"
                >
                  {text.add}
                </button>
                <button
                  type="button"
                  aria-label={text.copyFromLabel(name)}
                  onClick={() => onCopy(meal)}
                  className="min-h-11 rounded-control border border-control px-4 font-medium"
                >
                  {text.copyFrom}
                </button>
              </div>
            )}
          </section>
        )
      })}

      {onCopyDay && !selecting && (
        <button
          type="button"
          onClick={onCopyDay}
          className="min-h-11 self-start rounded-control border border-control px-4 font-medium"
        >
          {text.copyDay}
        </button>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={completeId} className="flex min-h-11 items-center gap-3 font-medium">
          <input
            id={completeId}
            type="checkbox"
            checked={complete}
            disabled={saving}
            onChange={(event) => void setComplete(event.target.checked)}
            className="size-5 accent-accent"
          />
          {text.complete}
        </label>
        <p className="text-caption text-muted">{text.completeHint}</p>
        {failed && (
          <p role="alert" className="text-danger">
            {text.completeFailed}
          </p>
        )}
      </div>
    </div>
  )
}
