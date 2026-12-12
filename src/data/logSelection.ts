import { entryFits, limits } from '@/domain/limits'
import { isMeal, type Meal, meals, roundServings } from '@/domain/nutrition'
import type { LocalDb } from './db'
import { createRecipe } from './foods'
import { liveRowsOn, newEntry, perServingOf, type Target, toEntry } from './log'
import { type Clock, softDelete, writeRow } from './repository'
import { foodsSpec, type LogEntryRow, logEntriesSpec } from './tables'

// Entries handled together: a meal or a day copied, and entries selected on the log (phase 17)
// copied, moved, removed, or made into a recipe.

// The rows a copy writes, which the copy previews count too: a meal this version doesn't know
// is never copied, while a quick add is. Nor is a row stored past the database's limits before
// the log checked them: it can never sync, and nor could a copy.
const copyableRowsOn = async (db: LocalDb, date: string, meal?: Meal): Promise<LogEntryRow[]> =>
  (await liveRowsOn(db, date)).filter(
    (row) =>
      (meal === undefined || row.meal === meal) &&
      toEntry(row) !== null &&
      entryFits(perServingOf(row), row.servings),
  )

// How many entries copying a day, or one meal of it, would write.
export const copyableCount = async (db: LocalDb, date: string, meal?: Meal): Promise<number> =>
  (await copyableRowsOn(db, date, meal)).length

// Copies one meal's entries, values as they were, to another day and meal in one transaction.
// Each copy is logged a millisecond after the one before, so the meal keeps its order.
export const copyMealTo = (
  db: LocalDb,
  clock: Clock,
  userId: string,
  { from, to }: { from: Target; to: Target },
): Promise<LogEntryRow[]> =>
  db.transaction('rw', db.rows('log_entries'), db.outbox, async () => {
    const sources = await copyableRowsOn(db, from.date, from.meal)
    const start = clock().getTime()
    const written: LogEntryRow[] = []
    for (const [index, row] of sources.entries()) {
      written.push(
        await newEntry(db, clock, userId, {
          ...to,
          foodId: row.food_id,
          recipeId: row.recipe_id,
          name: row.name,
          servings: row.servings,
          perServing: perServingOf(row),
          serving:
            row.serving_size !== null && row.serving_unit !== null
              ? { size: row.serving_size, unit: row.serving_unit }
              : null,
          loggedAt: new Date(start + index).toISOString(),
        }),
      )
    }
    return written
  })

export type SelectionResult = { ok: true; count: number } | { ok: false; reason: 'not_found' }

// The selected rows in the order the log shows them: by day, meal, then as logged. Null when
// any is gone, such as removed on another device since it was selected.
const selectedRows = async (db: LocalDb, ids: readonly string[]): Promise<LogEntryRow[] | null> => {
  const rows: LogEntryRow[] = []
  for (const raw of await db.rows('log_entries').bulkGet([...ids])) {
    const row = logEntriesSpec.parse(raw)
    if (!row || row.deleted_at !== null || !isMeal(row.meal)) return null
    rows.push(row)
  }
  const mealIndex = (meal: string) => meals.findIndex((known) => known === meal)
  return rows.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      mealIndex(a.meal) - mealIndex(b.meal) ||
      a.logged_at.localeCompare(b.logged_at) ||
      a.id.localeCompare(b.id),
  )
}

// Copies the selected entries, values as they were, to a day and meal in one transaction,
// after what's there and in the order shown. A row past the database's limits is left out,
// as copyMealTo leaves it.
export const copyEntriesTo = (
  db: LocalDb,
  clock: Clock,
  userId: string,
  ids: readonly string[],
  to: Target,
): Promise<SelectionResult> =>
  db.transaction('rw', db.rows('log_entries'), db.outbox, async () => {
    const rows = await selectedRows(db, ids)
    if (rows === null) return { ok: false, reason: 'not_found' } as const
    const start = clock().getTime()
    const copyable = rows.filter((row) => entryFits(perServingOf(row), row.servings))
    for (const [index, row] of copyable.entries()) {
      await newEntry(db, clock, userId, {
        ...to,
        foodId: row.food_id,
        recipeId: row.recipe_id,
        name: row.name,
        servings: row.servings,
        perServing: perServingOf(row),
        serving:
          row.serving_size !== null && row.serving_unit !== null
            ? { size: row.serving_size, unit: row.serving_unit }
            : null,
        loggedAt: new Date(start + index).toISOString(),
      })
    }
    return { ok: true, count: copyable.length } as const
  })

// Moves the selected entries to a day and meal in one transaction, values unchanged, after
// what's there and in the order shown. Nothing moves when any of them is gone.
export const moveEntriesTo = (
  db: LocalDb,
  clock: Clock,
  ids: readonly string[],
  to: Target,
): Promise<SelectionResult> =>
  db.transaction('rw', db.rows('log_entries'), db.outbox, async () => {
    const rows = await selectedRows(db, ids)
    if (rows === null) return { ok: false, reason: 'not_found' } as const
    const start = clock().getTime()
    for (const [index, row] of rows.entries()) {
      await writeRow(
        db,
        logEntriesSpec,
        { ...row, ...to, logged_at: new Date(start + index).toISOString() },
        clock,
      )
    }
    return { ok: true, count: rows.length } as const
  })

// Removes the selected entries in one transaction; nothing is removed when any is gone.
export const removeEntries = (
  db: LocalDb,
  clock: Clock,
  ids: readonly string[],
): Promise<SelectionResult> =>
  db.transaction('rw', db.rows('log_entries'), db.outbox, async () => {
    const rows = await selectedRows(db, ids)
    if (rows === null) return { ok: false, reason: 'not_found' } as const
    for (const row of rows) await softDelete(db, logEntriesSpec, row.id, clock)
    return { ok: true, count: rows.length } as const
  })

export type RecipeFromEntries =
  | { ok: true; recipeId: string }
  | { ok: false; reason: 'not_found' | 'not_food' | 'food_gone' | 'too_large' }

// A recipe of the selected food entries, each at its logged servings, the same food added up,
// in the order the log shows them. A recipe holds foods, not values, so it totals each food as
// it is now, which differs from the entry if the food was edited since it was logged. Recipe and quick-add entries can't be ingredients, so any
// among them refuses the whole recipe. The entries stay as they are.
export const recipeFromEntries = (
  db: LocalDb,
  clock: Clock,
  userId: string,
  ids: readonly string[],
  recipe: { name: string; servings: number },
): Promise<RecipeFromEntries> =>
  db.transaction(
    'rw',
    [
      db.rows('log_entries'),
      db.rows('foods'),
      db.rows('recipes'),
      db.rows('recipe_items'),
      db.outbox,
    ],
    async () => {
      const rows = await selectedRows(db, ids)
      if (rows === null) return { ok: false, reason: 'not_found' } as const
      const servings = new Map<string, number>()
      for (const row of rows) {
        if (row.food_id === null) return { ok: false, reason: 'not_food' } as const
        servings.set(row.food_id, roundServings((servings.get(row.food_id) ?? 0) + row.servings))
      }
      for (const foodId of servings.keys()) {
        const food = foodsSpec.parse(await db.rows('foods').get(foodId))
        if (!food || food.deleted_at !== null) return { ok: false, reason: 'food_gone' } as const
      }
      const items = [...servings].map(([foodId, amount]) => ({ foodId, servings: amount }))
      if (items.some((item) => item.servings > limits.servings)) {
        return { ok: false, reason: 'too_large' } as const
      }
      const created = await createRecipe(db, clock, userId, { ...recipe, items })
      return { ok: true, recipeId: created.id } as const
    },
  )

// Copies every meal of one day into the same meals of another, like copyMealTo for each, in
// one transaction. Resolves with how many entries were copied.
export const copyDayTo = (
  db: LocalDb,
  clock: Clock,
  userId: string,
  { from, to }: { from: string; to: string },
): Promise<number> =>
  db.transaction('rw', db.rows('log_entries'), db.outbox, async () => {
    let count = 0
    for (const meal of meals) {
      const copied = await copyMealTo(db, clock, userId, {
        from: { date: from, meal },
        to: { date: to, meal },
      })
      count += copied.length
    }
    return count
  })
