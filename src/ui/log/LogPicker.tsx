import { useRef, useState } from 'react'
import type { BarcodeLookup } from '@/data/barcodeLookup'
import type { CatalogFood } from '@/data/catalog/search'
import { searchCatalog } from '@/data/catalog/search'
import type { CatalogCopy, FoodInput, FoodView, RecipeView } from '@/data/foods'
import type { QuickPicks } from '@/data/log'
import type { CatalogState, PlateOutcome } from '@/data/logHooks'
import type { PlateItem, QuickAdd } from '@/data/logPlate'
import type { Units } from '@/data/profile'
import { formatKcal, formatProtein } from '@/domain/format'
import { entryFits } from '@/domain/limits'
import {
  ingredientServings,
  type Meal,
  meals,
  type Nutrients,
  type QuickPick,
  type Source,
  scaleNutrients,
  sourceKey,
} from '@/domain/nutrition'
import { type Portion, weightPerServing } from '@/domain/portion'
import { strings } from '@/strings'

import { Button, ButtonLink, TileButton } from '../kit/Button'
import { EmptyState } from '../kit/EmptyState'
import { IconButton } from '../kit/IconButton'
import { ClipboardPasteIcon, KeyboardIcon, PlusIcon, ScanBarcodeIcon, ZapIcon } from '../kit/icons'
import { ListRow } from '../kit/ListRow'
import { MenuButton } from '../kit/Menu'
import { SearchField } from '../kit/SearchField'
import { Sheet } from '../kit/Sheet'
import { Skeleton } from '../kit/Skeleton'
import { routeHref } from '../routes'
import type { Budget } from './AmountFields'
import { AmountStep } from './AmountStep'
import { amountText } from './amount'
import { BarcodePanel } from './BarcodePanel'
import { LabelPanel } from './LabelPanel'
import { DiscardPrompt, PlateBar, PlateView } from './Plate'
import {
  noNutrients,
  type PlateEntry,
  type Row,
  servingsOf,
  type Weighed,
  weighedOf,
} from './pickerRows'
import { QuickAddPanel } from './QuickAddPanel'
import { SourcesNote } from './SourcesNote'

type Props = {
  meal: Meal
  // From the title's menu: the sheet stays open and its search, plate, and panel stay as they
  // are (phase 33, decision 0079).
  onMealChange: (meal: Meal) => void
  // The meal's + that opened the picker, which gets focus back when it closes.
  opener?: HTMLElement | undefined
  // Today's targets and what's eaten, for the amount step's preview; null on other days.
  budget?: Budget | null | undefined
  picks: QuickPicks | undefined
  foods: FoodView[] | undefined
  recipes: RecipeView[] | undefined
  // The built-in food list (decision 0027); undefined until the first search asks for it.
  builtIn: CatalogState | undefined
  locale: string
  units: Units
  onPick: (source: Source, servings: number) => Promise<boolean>
  onPickBuiltIn: (item: CatalogFood, servings: number) => Promise<boolean>
  onSearch: () => void
  onRetryBuiltIn: () => void
  onLookup: (code: string) => Promise<BarcodeLookup>
  onLogScanned: (foodId: string) => Promise<boolean>
  onLogNew: (input: FoodInput | CatalogCopy) => Promise<boolean>
  // Logs the plate's items in one go (phase 15).
  onLogPlate: (items: PlateItem[]) => Promise<PlateOutcome>
  // Logs a meal by its numbers (phase 16).
  onQuickAdd: (input: QuickAdd) => Promise<boolean>
  onClose: () => void
}

const PickList = ({
  title,
  rows,
  onPick,
  onAdd,
}: {
  title: string
  rows: Row[]
  onPick: (row: Row) => void
  onAdd: (row: Row) => void
}) =>
  rows.length === 0 ? null : (
    <section className="flex flex-col">
      <h3 className="text-caption font-semibold text-muted">{title}</h3>
      <ul className="flex flex-col divide-y divide-divider">
        {rows.map((row) => (
          <ListRow
            key={row.key}
            title={row.name}
            detail={row.detail}
            onClick={() => onPick(row)}
            trailing={
              <IconButton label={strings.log.plate.add(row.name)} onClick={() => onAdd(row)}>
                <PlusIcon />
              </IconButton>
            }
          />
        ))}
      </ul>
    </section>
  )

// Opened from a meal's Add button: one more tap on any row logs it, so a saved food takes two
// taps from the log screen. A food measured by weight takes a third, to set the amount
// (decision 0031).
export const LogPicker = ({
  meal,
  onMealChange,
  opener,
  budget,
  picks,
  foods,
  recipes,
  builtIn,
  locale,
  units,
  onPick,
  onPickBuiltIn,
  onSearch,
  onRetryBuiltIn,
  onLookup,
  onLogScanned,
  onLogNew,
  onLogPlate,
  onQuickAdd,
  onClose,
}: Props) => {
  const text = strings.log.picker
  const [panel, setPanel] = useState<'scan' | 'enter' | 'label' | 'quick' | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  // The alert shown after a pick wasn't logged.
  const [problem, setProblem] = useState<string | null>(null)
  // The weighed food whose amount is being set, and the servings typed for it.
  const [amountFor, setAmountFor] = useState<(Row & { weighed: Weighed }) | null>(null)
  const [servings, setServings] = useState<number | null>(null)
  const [amountError, setAmountError] = useState<string | undefined>(undefined)
  // The plate (phase 15), the item whose amount is being changed, and whether closing waits
  // for a confirmation because the plate isn't empty.
  const [plate, setPlate] = useState<PlateEntry[]>([])
  const [editing, setEditing] = useState<PlateEntry | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  // The plate's own view, opened from its bar (phase 26).
  const [showPlate, setShowPlate] = useState(false)
  const nextPlateId = useRef(0)

  const foodById = new Map((foods ?? []).map((food) => [food.id, food]))
  const weighedFood = (source: Source): Weighed | null => {
    const food = source.kind === 'food' ? foodById.get(source.id) : undefined
    return food ? weighedOf(food.servingSize, food.servingUnit, food) : null
  }
  const portionOf = (source: Source): Portion | null => {
    const food = source.kind === 'food' ? foodById.get(source.id) : undefined
    return food ? weightPerServing(food.servingSize, food.servingUnit) : null
  }
  const recipeById = new Map((recipes ?? []).map((recipe) => [recipe.id, recipe]))
  const perServingOf = (source: Source): Nutrients | null =>
    (source.kind === 'food' ? foodById.get(source.id) : recipeById.get(source.id)?.perServing) ??
    null

  const servingOf = (source: Source) => {
    const food = source.kind === 'food' ? foodById.get(source.id) : undefined
    return food ? { size: food.servingSize, unit: food.servingUnit } : null
  }

  // The amount as the log words it, then its kcal and protein (phase 26).
  const detailOf = (
    servings: number,
    serving: Row['serving'],
    perServing: Nutrients | null,
    recipe: boolean,
  ) => {
    const scaled = perServing && scaleNutrients(perServing, servings)
    const detail = text.rowDetail(
      amountText(servings, serving, units, locale),
      scaled &&
        strings.log.kcalAndProtein(
          formatKcal(scaled.kcal, locale),
          formatProtein(scaled.proteinG, locale),
        ),
    )
    return recipe ? text.recipeDetail(detail) : detail
  }

  const quick = (prefix: string, list: QuickPick[] | undefined): Row[] =>
    (list ?? []).map((pick) => {
      const serving = servingOf(pick.source)
      const perServing = perServingOf(pick.source)
      const recipe = pick.source.kind === 'recipe'
      return {
        key: `${prefix}:${pick.source.kind}:${pick.source.id}`,
        pick: { source: pick.source, servings: pick.servings },
        name: pick.name,
        detail: detailOf(pick.servings, serving, perServing, recipe),
        serving,
        recipe,
        weighed: weighedFood(pick.source),
        portion: portionOf(pick.source),
        perServing,
      }
    })

  const foodRow = (food: FoodView, prefix: string): Row & { source: Source } => ({
    key: `${prefix}:food:${food.id}`,
    source: { kind: 'food' as const, id: food.id },
    pick: { source: { kind: 'food' as const, id: food.id }, servings: 1 },
    name: food.name,
    detail: detailOf(1, { size: food.servingSize, unit: food.servingUnit }, food, false),
    serving: { size: food.servingSize, unit: food.servingUnit },
    recipe: false,
    weighed: weighedOf(food.servingSize, food.servingUnit, food),
    portion: weightPerServing(food.servingSize, food.servingUnit),
    perServing: food,
  })

  const scoreOf = (source: Source) => picks?.scores.get(sourceKey(source)) ?? 0
  const needle = query.trim().toLocaleLowerCase()
  const saved: (Row & { source: Source })[] = [
    ...(foods ?? []).filter((food) => !food.archived).map((food) => foodRow(food, 'all')),
    ...(recipes ?? [])
      .filter((recipe) => !recipe.archived)
      .map((recipe) => ({
        key: `all:recipe:${recipe.id}`,
        source: { kind: 'recipe' as const, id: recipe.id },
        pick: { source: { kind: 'recipe' as const, id: recipe.id }, servings: 1 },
        name: recipe.name,
        detail: detailOf(1, null, recipe.perServing, true),
        serving: null,
        recipe: true,
        weighed: null,
        portion: null,
        perServing: recipe.perServing,
      })),
  ]
    .filter((row) => row.name.toLocaleLowerCase().includes(needle))
    // What you eat most comes first, then by name.
    .sort(
      (a, b) =>
        scoreOf(b.source) - scoreOf(a.source) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    )

  // Built-in items you've already copied show as your own food instead.
  const copied = new Set(
    (foods ?? []).flatMap((food) => (!food.archived && food.catalogId ? [food.catalogId] : [])),
  )
  const builtInRows: Row[] = Array.isArray(builtIn)
    ? searchCatalog(builtIn, needle, copied).map((item) => ({
        key: `builtin:${item.id}`,
        pick: { builtIn: item },
        name: item.name,
        detail: detailOf(1, { size: item.servingSize, unit: item.servingUnit }, item, false),
        serving: { size: item.servingSize, unit: item.servingUnit },
        recipe: false,
        weighed: weighedOf(item.servingSize, item.servingUnit, item),
        portion: weightPerServing(item.servingSize, item.servingUnit),
        perServing: item,
      }))
    : []

  const search = (value: string) => {
    setQuery(value)
    if (value.trim() !== '') onSearch()
  }

  const log = async (row: Row, amount: number) => {
    if (busy) return
    if (row.perServing && !entryFits(row.perServing, amount)) {
      setProblem(strings.log.amount.tooLarge)
      return
    }
    setBusy(true)
    setProblem(null)
    const ok = await ('builtIn' in row.pick
      ? onPickBuiltIn(row.pick.builtIn, amount)
      : onPick(row.pick.source, amount)
    ).catch(() => false)
    setBusy(false)
    if (ok) onClose()
    else setProblem(text.failed)
  }

  // While the plate is being logged it can't change, so nothing added meanwhile is lost.
  const addToPlate = (row: Row) => {
    if (busy) return
    nextPlateId.current += 1
    const entry = { id: nextPlateId.current, row, servings: servingsOf(row) }
    setPlate((current) => [...current, entry])
    setProblem(null)
    setConfirmClose(false)
  }

  const removeFromPlate = (id: number) => {
    if (busy) return
    const rest = plate.filter((entry) => entry.id !== id)
    setPlate(rest)
    setProblem(null)
    // An empty plate has no view of its own and nothing to throw away.
    if (rest.length === 0) {
      setShowPlate(false)
      setConfirmClose(false)
    }
  }

  const editAmount = (entry: PlateEntry) => {
    if (busy) return
    setEditing(entry)
    setServings(entry.servings)
    setAmountError(undefined)
  }

  const saveAmount = () => {
    if (!editing) return
    if (servings === null) {
      setAmountError(strings.log.amount.error)
      return
    }
    const perServing = editing.row.perServing
    if (perServing && !entryFits(perServing, servings)) {
      setAmountError(strings.log.amount.tooLarge)
      return
    }
    setPlate((current) =>
      current.map((entry) => (entry.id === editing.id ? { ...entry, servings } : entry)),
    )
    setEditing(null)
  }

  // Swaps a recipe on the plate for its ingredients, each scaled to the servings typed, so one
  // meal's amounts can change without editing the recipe (phase 16).
  const splitRecipe = () => {
    if (!editing || !('source' in editing.row.pick)) return
    if (servings === null) {
      setAmountError(strings.log.amount.error)
      return
    }
    const recipe = recipeById.get(editing.row.pick.source.id)
    if (!recipe) return
    const amounts = ingredientServings(recipe.servings, servings, recipe.ingredients)
    const entries = recipe.ingredients.flatMap((ingredient, index): PlateEntry[] => {
      const food = foodById.get(ingredient.foodId)
      if (!food) return []
      nextPlateId.current += 1
      return [
        {
          id: nextPlateId.current,
          row: foodRow(food, 'ingredient'),
          servings: amounts[index] ?? ingredient.servings,
        },
      ]
    })
    // A recipe whose foods are all gone would leave nothing in its place, so it stays.
    if (entries.length === 0) {
      setAmountError(strings.log.plate.noIngredients)
      return
    }
    const tooLarge = entries.find(
      (entry) => entry.row.perServing && !entryFits(entry.row.perServing, entry.servings),
    )
    if (tooLarge) {
      setAmountError(strings.log.plate.tooLarge(tooLarge.row.name))
      return
    }
    setPlate((current) => current.flatMap((entry) => (entry.id === editing.id ? entries : [entry])))
    setEditing(null)
  }

  const logPlate = async () => {
    if (busy || plate.length === 0) return
    const tooLarge = plate.find(
      (entry) => entry.row.perServing && !entryFits(entry.row.perServing, entry.servings),
    )
    if (tooLarge) {
      setProblem(strings.log.plate.tooLarge(tooLarge.row.name))
      return
    }
    setBusy(true)
    setProblem(null)
    const items: PlateItem[] = plate.map(({ row, servings: amount }) =>
      'builtIn' in row.pick
        ? { kind: 'builtIn', item: row.pick.builtIn, servings: amount }
        : { kind: 'saved', source: row.pick.source, servings: amount },
    )
    const outcome = await onLogPlate(items).catch((): PlateOutcome => ({ kind: 'failed' }))
    setBusy(false)
    switch (outcome.kind) {
      case 'logged':
        onClose()
        return
      case 'too_large':
      case 'not_found': {
        const name = plate[outcome.index]?.row.name ?? ''
        setProblem(
          outcome.kind === 'too_large'
            ? strings.log.plate.tooLarge(name)
            : strings.log.plate.missing(name),
        )
        return
      }
      case 'failed':
        setProblem(text.failed)
        return
    }
  }

  // Closing would drop the plate, so it asks first. The question shows in the sheet's footer,
  // so it's in view from wherever the user is.
  const close = () => {
    if (plate.length === 0) {
      onClose()
      return
    }
    setConfirmClose(true)
  }

  // After a scan or a label logs a new food, the picker closes, unless a plate is waiting.
  const done = () => {
    if (plate.length > 0) setPanel(null)
    else onClose()
  }

  const pick = (row: Row) => {
    // While a plate is being built, a tap adds to it, so logging one food can't close the
    // picker and drop the plate.
    if (plate.length > 0) {
      addToPlate(row)
      return
    }
    if (!row.weighed) {
      void log(row, servingsOf(row))
      return
    }
    setAmountFor({ ...row, weighed: row.weighed })
    setServings(servingsOf(row))
    setAmountError(undefined)
    setProblem(null)
  }

  const changeServings = (value: number | null) => {
    setServings(value)
    if (value !== null) setAmountError(undefined)
  }

  const logAmount = () => {
    if (!amountFor) return
    if (servings === null) {
      setAmountError(strings.log.amount.error)
      return
    }
    if (!entryFits(amountFor.weighed.perServing, servings)) {
      setAmountError(strings.log.amount.tooLarge)
      return
    }
    void log(amountFor, servings)
  }

  // The question before dropping the plate, else the plate's bar. Neither while an amount on
  // the plate is being changed or a source panel is open: the bar's buttons would leave the
  // view and drop what's being typed there, and Log all would skip it.
  const footer = confirmClose ? (
    <DiscardPrompt onKeep={() => setConfirmClose(false)} onDiscard={onClose} />
  ) : plate.length > 0 && !editing && panel === null ? (
    <PlateBar
      plate={plate}
      locale={locale}
      busy={busy}
      onOpen={() => setShowPlate(true)}
      onLogAll={() => void logPlate()}
    />
  ) : undefined

  const problemAlert = problem && (
    <p role="alert" className="text-danger">
      {problem}
    </p>
  )

  const loading = foods === undefined || recipes === undefined
  const nothingSaved = !loading && saved.length === 0 && needle === ''

  return (
    <Sheet
      title={strings.log.addTo(strings.log.meals[meal])}
      titleMenu={{
        hint: text.changeMeal,
        choices: meals.map((choice) => (
          <MenuButton key={choice} current={choice === meal} onClick={() => onMealChange(choice)}>
            {strings.log.meals[choice]}
          </MenuButton>
        )),
      }}
      closeLabel={text.close}
      onClose={close}
      opener={opener}
      footer={footer}
      view={
        amountFor
          ? 'amount'
          : editing
            ? 'edit'
            : (panel ?? (showPlate && plate.length > 0 ? 'plate' : 'list'))
      }
    >
      {amountFor ? (
        // Keyed, so the amount fields never carry over between the two forms.
        <AmountStep
          key="amount"
          title={amountFor.name}
          backLabel={strings.log.label.back}
          onBack={() => {
            setAmountFor(null)
            setProblem(null)
            setAmountError(undefined)
          }}
          onSubmit={logAmount}
          submitLabel={strings.log.amount.log}
          busy={busy}
          notice={
            <>
              {'builtIn' in amountFor.pick && <SourcesNote linkAbout={plate.length === 0} />}
              {problemAlert}
            </>
          }
          fields={{
            portion: amountFor.weighed.portion,
            measured: true,
            budget,
            perServing: amountFor.weighed.perServing,
            initialServings: servingsOf(amountFor),
            locale,
            units,
            error: amountError,
            onChange: changeServings,
          }}
        />
      ) : editing ? (
        <AmountStep
          key="edit"
          title={editing.row.name}
          backLabel={strings.log.plate.back}
          onBack={() => setEditing(null)}
          onSubmit={saveAmount}
          submitLabel={strings.log.plate.update}
          extra={
            'source' in editing.row.pick &&
            editing.row.pick.source.kind === 'recipe' && (
              <Button onClick={splitRecipe}>{strings.log.plate.useIngredients}</Button>
            )
          }
          fields={{
            portion: editing.row.portion,
            measured: editing.row.weighed !== null,
            perServing: editing.row.perServing ?? editing.row.weighed?.perServing ?? noNutrients,
            initialServings: editing.servings,
            locale,
            units,
            error: amountError,
            onChange: changeServings,
          }}
        />
      ) : panel === 'quick' ? (
        <QuickAddPanel onLog={onQuickAdd} onBack={() => setPanel(null)} onDone={done} />
      ) : panel === 'label' ? (
        <LabelPanel
          barcode={null}
          locale={locale}
          onLogNew={onLogNew}
          onBack={() => setPanel(null)}
          onDone={done}
        />
      ) : panel !== null ? (
        <BarcodePanel
          start={panel}
          locale={locale}
          onLookup={onLookup}
          onLogSaved={onLogScanned}
          onLogNew={onLogNew}
          onBack={() => setPanel(null)}
          onDone={done}
        />
      ) : showPlate && plate.length > 0 ? (
        <PlateView
          plate={plate}
          locale={locale}
          alert={problemAlert}
          detailOf={(entry) =>
            detailOf(entry.servings, entry.row.serving, entry.row.perServing, entry.row.recipe)
          }
          onBack={() => setShowPlate(false)}
          onEdit={editAmount}
          onRemove={removeFromPlate}
        />
      ) : (
        <>
          <SearchField
            label={text.search}
            clearLabel={strings.clearSearch}
            value={query}
            onChange={search}
          />
          <div className="grid grid-cols-4 gap-2">
            <TileButton
              label={text.scan}
              caption={text.captions.scan}
              icon={<ScanBarcodeIcon />}
              onClick={() => setPanel('scan')}
            />
            <TileButton
              label={text.enter}
              caption={text.captions.enter}
              icon={<KeyboardIcon />}
              onClick={() => setPanel('enter')}
            />
            <TileButton
              label={text.label}
              caption={text.captions.label}
              icon={<ClipboardPasteIcon />}
              onClick={() => setPanel('label')}
            />
            <TileButton
              label={strings.log.quickAdd.open}
              caption={strings.log.quickAdd.open}
              icon={<ZapIcon />}
              onClick={() => setPanel('quick')}
            />
          </div>
          {problemAlert}
          {loading ? (
            <Skeleton layout="list" label={strings.loading} />
          ) : (
            <>
              {nothingSaved && <EmptyState message={text.empty} />}
              {needle === '' && (
                <>
                  <PickList
                    title={text.usual[meal]}
                    rows={quick('usual', picks?.byMeal[meal])}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                  <PickList
                    title={text.recent}
                    rows={quick('recent', picks?.recent)}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                  <PickList
                    title={text.mostUsed}
                    rows={quick('most', picks?.mostUsed)}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                </>
              )}
              {needle === '' ? (
                saved.length > 0 && (
                  <PickList title={text.all} rows={saved} onPick={pick} onAdd={addToPlate} />
                )
              ) : (
                // Search results in groups (phase 15): what you've logged, then the rest of
                // yours; built-in foods follow.
                <>
                  <PickList
                    title={text.loggedBefore}
                    rows={saved.filter((row) => scoreOf(row.source) > 0)}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                  <PickList
                    title={text.yours}
                    rows={saved.filter((row) => scoreOf(row.source) === 0)}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                </>
              )}
              {needle !== '' && (
                <section aria-label={text.builtIn} className="flex flex-col gap-1">
                  {builtIn === 'loading' && <Skeleton layout="list" label={text.builtInLoading} />}
                  {builtIn === 'failed' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-muted">{text.builtInFailed}</p>
                      <Button onClick={onRetryBuiltIn} compact>
                        {text.builtInRetry}
                      </Button>
                    </div>
                  )}
                  <PickList
                    title={text.builtIn}
                    rows={builtInRows}
                    onPick={pick}
                    onAdd={addToPlate}
                  />
                  {builtInRows.length > 0 && <SourcesNote linkAbout={plate.length === 0} />}
                </section>
              )}
              {needle !== '' &&
                saved.length === 0 &&
                builtInRows.length === 0 &&
                // Only once the list has loaded: not while loading, nor beside its error.
                Array.isArray(builtIn) && <EmptyState message={text.noMatch} />}
              {/* Foods live in Settings (decision 0078). Not while a plate waits: leaving
                  would drop it without the question closing asks. */}
              {plate.length === 0 && (
                <ButtonLink
                  href={routeHref({ tab: 'settings', screen: 'foods' })}
                  variant="quiet"
                  tone="accent"
                  // Its text lines up with the rows' above it.
                  className="-mx-2 self-start"
                >
                  {text.manageFoods}
                </ButtonLink>
              )}
            </>
          )}
        </>
      )}
    </Sheet>
  )
}
