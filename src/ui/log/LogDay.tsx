import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react'

import type { Week } from '@/data/checkins'
import type { LoggedEntry } from '@/data/log'
import type { DayView } from '@/data/logHooks'
import type { Units } from '@/data/profile'
import type { TargetView } from '@/data/storage'
import { addDays, EARLIEST_DAY, isDay } from '@/domain/dates'
import { formatKcal, formatProtein } from '@/domain/format'
import { type Meal, meals, missingCarbsOrFat } from '@/domain/nutrition'
import { strings } from '@/strings'

import { Button, ButtonLink } from '../kit/Button'
import { Card, CardHeader } from '../kit/Card'
import { IconButton, IconLink } from '../kit/IconButton'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '../kit/icons'
import { Menu, MenuButton, MenuLink } from '../kit/Menu'
import { HeaderAction } from '../kit/ScreenHeader'
import { Sheet } from '../kit/Sheet'
import { SwitchRow } from '../kit/SwitchRow'
import { routeHref } from '../routes'
import { amountText } from './amount'
import { DaySummary, type ShownTargets } from './DaySummary'
import { SelectionBar } from './SelectionBar'
import { WeekStrip } from './WeekStrip'

type Props = {
  date: string
  today: string
  day: DayView
  // The targets of the check-in in effect that day (decision 0036), with this weekday's kcal
  // (decision 0033), shown on today only; null before the first, undefined while loading.
  targets?: ShownTargets | null | undefined
  // The day's week for the strip; undefined while loading.
  week?: Week | undefined
  locale: string
  // Weighed amounts show in g and ml, or oz and fl oz, as the entry dialog starts them.
  units: Units
  // opener: the meal's +, which gets focus back when the picker closes.
  onAdd: (meal: Meal, opener: HTMLElement) => void
  onCopy: (meal: Meal) => void
  // Copies a whole day into this one; no button when left out.
  onCopyDay?: () => void
  onOpenEntry: (entry: LoggedEntry) => void
  onSetComplete: (complete: boolean) => Promise<void>
  // Eaten or left on the target bars, and its change; eaten without a toggle when left out.
  targetView?: { view: TargetView; onChange: (view: TargetView) => void }
  // Phase 17: entries selected to copy, move, or remove; no Select action when left out.
  selection?: Selection
  // Told when the fallback day sheet opens or closes, so a swipe can't move the day under it.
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

// An entry's name, amount, and kcal on one line and its protein under them, as both the
// button and the checkbox show it; carbs and fat are in the entry dialog. The hidden commas
// keep the parts apart when read as one name.
const EntryText = ({
  entry,
  units,
  locale,
}: {
  entry: LoggedEntry
  units: Units
  locale: string
}) => (
  <>
    <span className="flex w-full items-baseline gap-3">
      <span className="min-w-0 flex-1">
        <span className="font-medium">{entry.name}</span>
        <span className="sr-only">{strings.log.partSeparator}</span>{' '}
        <span className="whitespace-nowrap text-caption text-muted">
          {amountText(entry.servings, entry.serving, units, locale)}
        </span>
      </span>
      <span className="sr-only">{strings.log.partSeparator}</span>{' '}
      <span className="shrink-0 whitespace-nowrap">{formatKcal(entry.kcal, locale)}</span>
    </span>
    <span className="sr-only">{strings.log.partSeparator}</span>{' '}
    <span className="text-caption text-muted">
      {strings.log.proteinOnly(formatProtein(entry.proteinG, locale))}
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

// The day's name with its chevron after the last word, so the chevron never wraps onto a line
// of its own.
const DayTitleText = ({ title }: { title: string }) => {
  const cut = title.lastIndexOf(' ') + 1
  return (
    <>
      {title.slice(0, cut)}
      <span className="whitespace-nowrap">
        {title.slice(cut)}
        <span className="ml-1 inline-block align-middle text-muted">
          <ChevronDownIcon />
        </span>
      </span>
    </>
  )
}

export const dayHref = (date: string, today: string) =>
  routeHref({ tab: 'log', screen: 'log', date: date === today ? null : date })

// Loads a picked day, unless it's empty, before the log's first day, or the day shown.
const goTo = (day: string, shown: string, today: string) => {
  if (!isDay(day) || day < EARLIEST_DAY || day === shown) return
  window.location.assign(dayHref(day, today))
}

export const LogDay = ({
  date,
  today,
  day,
  targets,
  week,
  locale,
  units,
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
  const dayFieldId = useId()
  // The fallback sheet, where the browser has no date picker to open (decision 0074).
  const [picking, setPickingState] = useState(false)
  const setPicking = (open: boolean) => {
    setPickingState(open)
    onPickingChange?.(open)
  }
  const pickerRef = useRef<HTMLInputElement>(null)
  // The title, which gets focus back when the sheet closes.
  const [opener, setOpener] = useState<HTMLElement | null>(null)
  // The browser's change, not React's onChange: React's runs on every input event, and a
  // picker's value changes as its wheels turn or its arrows move, before a day is picked.
  useEffect(() => {
    const input = pickerRef.current
    if (!input) return
    const onPick = () => goTo(input.value, date, today)
    input.addEventListener('change', onPick)
    return () => input.removeEventListener('change', onPick)
  }, [date, today])
  const openPicker = (event: MouseEvent<HTMLButtonElement>) => {
    const input = pickerRef.current
    // Typed as always there, but older browsers lack it, and it throws where it isn't allowed.
    if (input && typeof input.showPicker === 'function') {
      // Starts on the day shown, whatever an earlier visit to the picker left.
      input.value = date
      try {
        input.showPicker()
        return
      } catch {
        // Falls through to the sheet.
      }
    }
    setOpener(event.currentTarget)
    setPicked(date)
    setPicking(true)
  }
  const [picked, setPicked] = useState(date)
  const pickedValid = isDay(picked) && picked >= EARLIEST_DAY
  const goToPicked = (event: FormEvent) => {
    event.preventDefault()
    if (!pickedValid) return
    setPicking(false)
    goTo(picked, date, today)
  }
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  // Shows the choice at once; the stored value catches up after the local write, and a change
  // synced from another device replaces it.
  const [complete, setCompleteShown] = useState(day.complete)
  useEffect(() => setCompleteShown(day.complete), [day.complete])
  // Each meal's +, which gets focus back when the picker closes, also when it was opened from
  // an empty meal's add row: the row goes once the meal has food.
  const addButtons = useRef<Partial<Record<Meal, HTMLButtonElement | null>>>({})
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
    // Tighter than other screens, so today's summary and a first meal of three fit at 360 by
    // 780 pixels (phase 25).
    <div className="flex flex-col gap-3">
      <HeaderAction>
        <div className="flex items-center gap-1">
          {date !== today && (
            <ButtonLink href={dayHref(today, today)} pill compact tone="accent">
              {text.today}
            </ButtonLink>
          )}
          <Menu label={text.dayMenu}>
            {selection && selection.ids === null && allEntries.length > 0 && (
              <MenuButton onClick={selection.onStart}>{text.select}</MenuButton>
            )}
            {onCopyDay && !selecting && <MenuButton onClick={onCopyDay}>{text.copyDay}</MenuButton>}
            <MenuLink href={routeHref({ tab: 'log', screen: 'foods' })}>
              {strings.logLinks.foods}
            </MenuLink>
            <MenuLink href={routeHref({ tab: 'log', screen: 'recipes' })}>
              {strings.logLinks.recipes}
            </MenuLink>
          </Menu>
        </div>
      </HeaderAction>

      <div className="flex flex-col gap-1">
        {/* At very large text the day's name drops to body size (decision 0061) and takes a
            row of its own above the chevrons, since "Wednesday," is wider than the room
            between them; a word wider still breaks rather than run under a chevron. */}
        <div className="@container flex flex-wrap items-center justify-between gap-2">
          {date > EARLIEST_DAY ? (
            <IconLink href={dayHref(addDays(date, -1), today)} label={text.previousDay}>
              <ChevronLeftIcon />
            </IconLink>
          ) : (
            // Keeps the title centred where there's no earlier day to go to.
            <span aria-hidden="true" className="size-11 shrink-0" />
          )}
          <h2 className="relative min-w-0 flex-1 text-center text-heading font-semibold wrap-break-word @max-[12rem]:order-first @max-[12rem]:basis-full @max-[12rem]:text-body">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={openPicker}
              className="min-h-11 max-w-full rounded-control px-2 @max-[12rem]:px-0"
            >
              <DayTitleText title={dayTitle(date, today, locale)} />
              <span className="sr-only">{text.pickDayName}</span>
            </button>
            {/* The browser's own date picker opens from here, under the title; the button is
                what people and screen readers use. */}
            <input
              ref={pickerRef}
              type="date"
              aria-hidden="true"
              tabIndex={-1}
              min={EARLIEST_DAY}
              defaultValue={date}
              className="pointer-events-none absolute bottom-0 left-1/2 size-px opacity-0"
            />
          </h2>
          <IconLink href={dayHref(addDays(date, 1), today)} label={text.nextDay}>
            <ChevronRightIcon />
          </IconLink>
        </div>

        {picking && (
          <Sheet
            title={text.pickDay}
            closeLabel={text.closePicker}
            onClose={() => setPicking(false)}
            opener={opener}
          >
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
              <Button type="submit" disabled={!pickedValid} variant="primary">
                {text.show}
              </Button>
            </form>
          </Sheet>
        )}

        {week && (
          <WeekStrip
            days={week.days}
            rings={week.rings}
            date={date}
            today={today}
            locale={locale}
            hrefFor={(day) => dayHref(day, today)}
          />
        )}
      </div>

      <div className="flex flex-col gap-2">
        {/* Bars measure the day still being eaten; past days with a target show in the week
            strip's rings. */}
        <DaySummary
          total={day.total}
          {...(date === today && { targets })}
          empty={allEntries.length === 0}
          partial={missingCarbsOrFat(allEntries)}
          locale={locale}
          {...(targetView && { view: targetView.view, onViewChange: targetView.onChange })}
        />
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
      </div>

      {meals.map((meal) => {
        const name = text.meals[meal]
        const entries = day.byMeal[meal]
        const totals = day.mealTotals[meal]
        return (
          <Card key={meal} as="section" label={name} className="flex flex-col gap-1">
            <CardHeader
              title={name}
              level={3}
              {...(entries.length > 0 && {
                detail: text.kcalAndProtein(
                  formatKcal(totals.kcal, locale),
                  formatProtein(totals.proteinG, locale),
                ),
              })}
              actions={
                !selecting && (
                  <>
                    {/* The + leads, in the accent tint; the … beside it stays neutral
                        (decision 0076). */}
                    <Menu label={text.mealMenu(name)} tone="neutral">
                      <MenuButton label={text.copyFromLabel(name)} onClick={() => onCopy(meal)}>
                        {text.copyFrom}
                      </MenuButton>
                    </Menu>
                    <IconButton
                      ref={(button) => {
                        addButtons.current[meal] = button
                      }}
                      label={text.addTo(name)}
                      look="tonal"
                      onClick={(event) => onAdd(meal, event.currentTarget)}
                    >
                      <PlusIcon />
                    </IconButton>
                  </>
                )
              }
            />
            {entries.length === 0 && !selecting && (
              // One tap from an empty meal to its picker, where the + alone was easy to miss.
              // The divider spans the card's content like a meal's list; the button reaches 8
              // pixels past it each side, so its text lines up with the entries'.
              <div className="flex flex-col border-t border-divider pt-1">
                <Button
                  variant="quiet"
                  tone="accent"
                  aria-label={text.addFoodTo(name)}
                  onClick={(event) => onAdd(meal, addButtons.current[meal] ?? event.currentTarget)}
                  className="-mx-2 justify-start gap-2"
                >
                  <PlusIcon />
                  {text.addFood}
                </Button>
              </div>
            )}
            {entries.length > 0 && (
              <ul className="flex flex-col divide-y divide-divider border-t border-divider">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    {selecting ? (
                      <label className="flex min-h-12 w-full items-center gap-3 py-1.5">
                        <input
                          type="checkbox"
                          checked={selecting.has(entry.id)}
                          onChange={() => selection?.onToggle(entry.id)}
                          className="size-5 shrink-0 accent-accent"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <EntryText entry={entry} units={units} locale={locale} />
                        </span>
                      </label>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="flex min-h-12 w-full flex-col items-start justify-center py-1.5 text-left"
                      >
                        <EntryText entry={entry} units={units} locale={locale} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      })}

      <Card className="flex flex-col gap-1">
        <SwitchRow
          title={text.complete}
          detail={text.completeHint}
          checked={complete}
          disabled={saving}
          onChange={(value) => void setComplete(value)}
        />
        {failed && (
          <p role="alert" className="text-danger">
            {text.completeFailed}
          </p>
        )}
      </Card>
    </div>
  )
}
