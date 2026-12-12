import { useState } from 'react'

import { useTargets, useWeekSummary } from '@/data/checkinHooks'
import { useFoods, useRecipes } from '@/data/foodHooks'
import type { LoggedEntry } from '@/data/log'
import {
  useBarcodeLookup,
  useCatalog,
  useDay,
  useDayEntryCount,
  useLogActions,
  useMealCount,
  useQuickPicks,
  useTargetView,
} from '@/data/logHooks'
import type { Units } from '@/data/profile'
import { useUnits } from '@/data/profileHooks'
import { useSetupStatus } from '@/data/setupHooks'
import { addDays, EARLIEST_DAY, isDay } from '@/domain/dates'
import { formatCount } from '@/domain/format'
import { type Meal, meals } from '@/domain/nutrition'
import { strings } from '@/strings'

import { Skeleton } from '../kit/Skeleton'
import { useToast } from '../kit/Toast'
import { routeHref } from '../routes'
import { ScreenErrorBoundary } from '../ScreenErrorBoundary'
import { useToday } from '../useToday'
import { type Budget, budgetWithout } from './AmountFields'
import { CopyDayDialog } from './CopyDayDialog'
import { CopyDialog } from './CopyDialog'
import { EntryDialog } from './EntryDialog'
import { dayHref, LogDay } from './LogDay'
import { LogPicker } from './LogPicker'
import { RecipeDialog } from './RecipeDialog'
import { ToDialog } from './ToDialog'
import { useSwipe } from './useSwipe'

type Dialog =
  | { kind: 'none' }
  | { kind: 'add'; meal: Meal; opener: HTMLElement }
  | { kind: 'copy'; meal: Meal }
  | { kind: 'entry'; entry: LoggedEntry }
  | { kind: 'to'; action: 'copy' | 'move' }
  | { kind: 'recipe' }
  | { kind: 'copyDay' }

const Picker = ({
  date,
  meal: opened,
  opener,
  budget,
  locale,
  units,
  onClose,
}: {
  date: string
  meal: Meal
  opener: HTMLElement
  budget: Budget | null
  locale: string
  // Read by the day, so the profile is known before the picker opens.
  units: Units
  onClose: () => void
}) => {
  // The meal opened from, until the title's menu switches it (phase 33).
  const [meal, setMeal] = useState(opened)
  // Recent and most used are relative to the day being logged, not the device's date.
  const picks = useQuickPicks(date)
  const foods = useFoods()
  const recipes = useRecipes()
  const actions = useLogActions()
  // The built-in list loads on the first search, not when the picker opens.
  const [searched, setSearched] = useState(false)
  const builtIn = useCatalog(searched)
  const lookUp = useBarcodeLookup()
  return (
    <LogPicker
      meal={meal}
      onMealChange={setMeal}
      opener={opener}
      budget={budget}
      picks={picks}
      foods={foods}
      recipes={recipes}
      builtIn={builtIn.state}
      onRetryBuiltIn={builtIn.retry}
      locale={locale}
      units={units}
      onPick={(source, servings) => actions.log({ date, meal }, source, servings)}
      onPickBuiltIn={(item, servings) => actions.logCatalog({ date, meal }, item, servings)}
      onLogPlate={(items) => actions.logPlate({ date, meal }, items)}
      onQuickAdd={(input) => actions.quickAdd({ date, meal }, input)}
      onSearch={() => setSearched(true)}
      onLookup={lookUp}
      onLogScanned={(foodId) => actions.logScanned({ date, meal }, foodId)}
      onLogNew={(input) => actions.logNew({ date, meal }, input)}
      onClose={onClose}
    />
  )
}

// Copying a meal or a day reports how many entries it copied; 0 means the source was emptied
// meanwhile, which the dialog explains itself, so only a real copy gets a toast.
const useCopiedToast = (locale: string) => {
  const toast = useToast()
  return async (write: Promise<number>) => {
    const count = await write
    if (count > 0) toast.show(strings.log.done.copied(formatCount(count, locale), count === 1))
    return count
  }
}

const Copy = ({
  date,
  into,
  locale,
  onClose,
}: {
  date: string
  into: Meal
  locale: string
  onClose: () => void
}) => {
  const actions = useLogActions()
  const counted = useCopiedToast(locale)
  const [fromDate, setFromDate] = useState(addDays(date, -1))
  const [fromMeal, setFromMeal] = useState<Meal>(into)
  // A cleared or half-typed date counts nothing rather than querying an invalid day.
  const valid = isDay(fromDate)
  const count = useMealCount(valid ? fromDate : date, fromMeal)
  return (
    <CopyDialog
      into={into}
      date={fromDate}
      meal={fromMeal}
      onDateChange={setFromDate}
      onMealChange={setFromMeal}
      count={valid ? count : 0}
      problem={
        valid && fromDate > date
          ? strings.log.copy.future
          : fromDate === date && fromMeal === into
            ? strings.log.copy.sameMeal
            : null
      }
      locale={locale}
      onCopy={(from) => counted(actions.copyMeal(from, { date, meal: into }))}
      onClose={onClose}
    />
  )
}

const CopyDay = ({
  date,
  locale,
  onClose,
}: {
  date: string
  locale: string
  onClose: () => void
}) => {
  const actions = useLogActions()
  const counted = useCopiedToast(locale)
  const [from, setFrom] = useState(addDays(date, -1))
  // A cleared or half-typed date counts nothing rather than querying an invalid day.
  const valid = isDay(from) && from >= EARLIEST_DAY
  const count = useDayEntryCount(valid ? from : date)
  return (
    <CopyDayDialog
      from={from}
      into={date}
      onFromChange={setFrom}
      count={valid ? count : 0}
      problem={
        !valid
          ? strings.log.copyDayInvalid
          : from > date
            ? strings.log.copy.future
            : from === date
              ? strings.log.copyDaySame
              : null
      }
      locale={locale}
      onCopy={() => counted(actions.copyDay(from, date))}
      onClose={onClose}
    />
  )
}

const Day = ({ date, today, locale }: { date: string; today: string; locale: string }) => {
  const day = useDay(date)
  const targets = useTargets(date)
  const setup = useSetupStatus()
  const week = useWeekSummary(date)
  const [targetView, setTargetView] = useTargetView()
  const actions = useLogActions()
  const toast = useToast()
  const units = useUnits()
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' })
  // The entries ticked while selecting; null while not selecting.
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null)
  const close = () => setDialog({ kind: 'none' })
  // A swipe moves a day, never while a dialog is open or entries are selected; the day links
  // do the same. The date picker is the browser's own, so its open state isn't tracked here.
  const go = (to: string) => window.location.assign(dayHref(to, today))
  const swipe = useSwipe(
    dialog.kind === 'none' && selected === null,
    () => go(addDays(date, 1)),
    () => {
      if (date > EARLIEST_DAY) go(addDays(date, -1))
    },
  )
  if (!day) return <Skeleton layout="screen" label={strings.loading} />
  // Today with targets: the amount previews what's left after it (phase 26).
  const budget = date === today && targets ? { eaten: day.total, targets } : null

  // Only the selected entries still on this day: one removed or moved away by a sync can't be
  // unticked, so it's left out of the count and of every action.
  const chosen = meals.flatMap((meal) =>
    day.byMeal[meal].filter((entry) => selected?.has(entry.id)),
  )
  const ids = chosen.map((entry) => entry.id)
  const firstMeal = chosen[0]?.meal ?? 'breakfast'
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  // Ends selecting and confirms with a toast once the write succeeds.
  const done = async (
    write: Promise<boolean>,
    message: (count: string, one: boolean) => string,
  ) => {
    const count = ids.length
    const ok = await write
    if (ok) {
      setSelected(null)
      toast.show(message(formatCount(count, locale), count === 1))
    }
    return ok
  }

  return (
    <div {...swipe} className="touch-pan-y touch-pinch-zoom">
      <LogDay
        date={date}
        today={today}
        day={day}
        targets={targets}
        week={week}
        locale={locale}
        setupNeeded={setup?.kind === 'needed'}
        units={units}
        onAdd={(meal, opener) => setDialog({ kind: 'add', meal, opener })}
        onCopy={(meal) => setDialog({ kind: 'copy', meal })}
        onCopyDay={() => setDialog({ kind: 'copyDay' })}
        onOpenEntry={(entry) => setDialog({ kind: 'entry', entry })}
        onSetComplete={(complete) => actions.setComplete(date, complete)}
        targetView={{ view: targetView, onChange: setTargetView }}
        selection={{
          ids: selected === null ? null : new Set(ids),
          onStart: () => setSelected(new Set()),
          onDone: () => setSelected(null),
          onToggle: toggle,
          onCopy: () => setDialog({ kind: 'to', action: 'copy' }),
          onMove: () => setDialog({ kind: 'to', action: 'move' }),
          onRemove: () => done(actions.removeEntries(ids), strings.log.done.removed),
          onMakeRecipe: () => setDialog({ kind: 'recipe' }),
        }}
      />
      {dialog.kind === 'add' && (
        <Picker
          date={date}
          meal={dialog.meal}
          opener={dialog.opener}
          budget={budget}
          locale={locale}
          units={units}
          onClose={close}
        />
      )}
      {dialog.kind === 'copy' && (
        <Copy date={date} into={dialog.meal} locale={locale} onClose={close} />
      )}
      {dialog.kind === 'to' && (
        <ToDialog
          action={dialog.action}
          count={ids.length}
          date={date}
          meal={firstMeal}
          from={chosen.map((entry) => ({ date: entry.date, meal: entry.meal }))}
          locale={locale}
          onSubmit={(to) =>
            dialog.action === 'copy'
              ? done(actions.copyEntries(ids, to), strings.log.done.copied)
              : done(actions.moveEntries(ids, to), strings.log.done.moved)
          }
          onClose={close}
        />
      )}
      {dialog.kind === 'recipe' && (
        <RecipeDialog
          onMake={(recipe) => actions.makeRecipe(ids, recipe)}
          onMade={(id) => {
            toast.show(strings.log.done.recipeMade)
            window.location.assign(routeHref({ tab: 'settings', screen: 'recipe', id }))
          }}
          onClose={close}
        />
      )}
      {dialog.kind === 'copyDay' && <CopyDay date={date} locale={locale} onClose={close} />}
      {dialog.kind === 'entry' && (
        <EntryDialog
          entry={dialog.entry}
          locale={locale}
          units={units}
          // The entry as it is now: a sync can change or remove it while the dialog is open.
          budget={budgetWithout(
            budget,
            meals.flatMap((meal) => day.byMeal[meal]).find((entry) => entry.id === dialog.entry.id),
          )}
          onSave={(servings) => actions.changeServings(dialog.entry.id, servings)}
          onRemove={async () => {
            await actions.remove(dialog.entry.id)
            toast.show(strings.log.done.removed(formatCount(1, locale), true))
          }}
          onClose={close}
        />
      )}
    </div>
  )
}

// Loaded on demand from the shell, like the food screens. A date of null is today.
export const LogScreen = ({ date, locale }: { date: string | null; locale: string }) => {
  const today = useToday()
  const shown = date ?? today
  return (
    <ScreenErrorBoundary key={shown}>
      <Day date={shown} today={today} locale={locale} />
    </ScreenErrorBoundary>
  )
}
