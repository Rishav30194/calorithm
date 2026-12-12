import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { LocalDb } from './db'
import { createFood, recipeDetail } from './foods'
import { entriesOn, logFood, removeEntry } from './log'
import { logQuickAdd } from './logPlate'
import {
  copyableCount,
  copyDayTo,
  copyEntriesTo,
  copyMealTo,
  moveEntriesTo,
  recipeFromEntries,
  removeEntries,
} from './logSelection'
import { closeAll, manualClock, openDb, userId } from './sync/testing/fixtures'
import type { LogEntryRow } from './tables'

let db: LocalDb
let time: ReturnType<typeof manualClock>

beforeEach(() => {
  db = openDb('calorithm-test-log-selection')
  time = manualClock()
})

afterEach(closeAll)

const addOats = () =>
  createFood(db, time.clock, userId, {
    name: 'Oats',
    servingSize: 40,
    servingUnit: 'g',
    kcal: 150,
    proteinG: 5,
    carbsG: 20,
    fatG: 3,
  })

describe('entries past the database’s limits', () => {
  const addRice = () =>
    createFood(db, time.clock, userId, {
      name: 'Rice',
      servingSize: 100,
      servingUnit: 'g',
      kcal: 130,
      proteinG: 2.7,
      carbsG: 80,
      fatG: 0.3,
    })

  // An entry stored before the check can never sync, so a copy of it would fail the same way.
  it('copies a meal without an entry stored past them before the check', async () => {
    const food = await addRice()
    await logFood(db, time.clock, userId, { date: '2026-11-20', meal: 'lunch', food, servings: 1 })
    const stored = await logFood(db, time.clock, userId, {
      date: '2026-11-20',
      meal: 'lunch',
      food,
      servings: 2,
    })
    const pastLimits: LogEntryRow = { ...stored, servings: 200, carbs_g: 16_000 }
    await db.rows('log_entries').put(pastLimits)

    const copies = await copyMealTo(db, time.clock, userId, {
      from: { date: '2026-11-20', meal: 'lunch' },
      to: { date: '2026-11-21', meal: 'lunch' },
    })

    expect(copies).toHaveLength(1)
    expect(await entriesOn(db, '2026-11-21')).toMatchObject([{ servings: 1, carbsG: 80 }])
  })
})

describe('copying and changing what isn’t there', () => {
  it('skips rows the app can’t show, so the preview count matches what’s copied', async () => {
    const food = await addOats()
    await logFood(db, time.clock, userId, { date: '2026-11-19', meal: 'lunch', food, servings: 1 })
    const bad = await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'lunch',
      food,
      servings: 1,
    })
    // A meal from a newer version; since phase 16 a row without a food is shown, so it isn't
    // this case any more.
    await db.table('log_entries').update(bad.id, { meal: 'brunch' })

    const copies = await copyMealTo(db, time.clock, userId, {
      from: { date: '2026-11-19', meal: 'lunch' },
      to: { date: '2026-11-20', meal: 'lunch' },
    })

    expect(copies).toHaveLength(1)
  })
})

describe('copyMealTo', () => {
  it('keeps the meal’s order in the copies', async () => {
    const food = await addOats()
    for (const servings of [1, 2, 3, 4]) {
      await logFood(db, time.clock, userId, {
        date: '2026-11-19',
        meal: 'breakfast',
        food,
        servings,
      })
      time.advance(1_000)
    }

    await copyMealTo(db, time.clock, userId, {
      from: { date: '2026-11-19', meal: 'breakfast' },
      to: { date: '2026-11-20', meal: 'breakfast' },
    })

    expect((await entriesOn(db, '2026-11-20')).map((e) => e.servings)).toEqual([1, 2, 3, 4])
  })

  it('adds copies with new ids and the values they had', async () => {
    const food = await addOats()
    const original = await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'breakfast',
      food,
      servings: 2,
    })
    await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'dinner',
      food,
      servings: 1,
    })

    const copies = await copyMealTo(db, time.clock, userId, {
      from: { date: '2026-11-19', meal: 'breakfast' },
      to: { date: '2026-11-20', meal: 'breakfast' },
    })

    expect(copies).toHaveLength(1)
    expect(copies[0]?.id).not.toBe(original.id)
    expect(await entriesOn(db, '2026-11-20')).toEqual([
      expect.objectContaining({ meal: 'breakfast', servings: 2, kcal: 300, proteinG: 10 }),
    ])
  })
})

describe('carbs and fat (decision 0025)', () => {
  const at = { date: '2026-11-20', meal: 'breakfast' } as const

  it('keeps them through Copy from…', async () => {
    const food = await addOats()
    await logFood(db, time.clock, userId, { ...at, food, servings: 2 })

    const [copy] = await copyMealTo(db, time.clock, userId, {
      from: at,
      to: { date: '2026-11-21', meal: 'lunch' },
    })

    expect(copy).toMatchObject({ carbs_g: 40, fat_g: 6, carbs_g_per_serving: 20 })
  })
})

describe('the serving an entry was logged with (phase 14)', () => {
  const at = { date: '2026-11-22', meal: 'lunch' } as const
  const chicken = {
    name: 'Chicken breast',
    servingSize: 100,
    servingUnit: 'g',
    kcal: 165,
    proteinG: 31,
    carbsG: 0,
    fatG: 3.6,
  }

  it('carries the serving over when a meal is copied', async () => {
    const food = await createFood(db, time.clock, userId, chicken)
    await logFood(db, time.clock, userId, { ...at, food, servings: 1.5 })

    const [copy] = await copyMealTo(db, time.clock, userId, {
      from: at,
      to: { date: '2026-11-23', meal: 'dinner' },
    })
    expect(copy).toMatchObject({ serving_size: 100, serving_unit: 'g', servings: 1.5 })
  })
})

// Phase 17: entries selected on the log.
describe('selected entries', () => {
  const logThree = async () => {
    const food = await addOats()
    const rows = []
    for (const [meal, servings] of [
      ['lunch', 3],
      ['breakfast', 1],
      ['breakfast', 2],
    ] as const) {
      rows.push(await logFood(db, time.clock, userId, { date: '2026-11-19', meal, food, servings }))
      time.advance(1_000)
    }
    return rows
  }

  it('moves three entries to tomorrow’s dinner, keeping values and order, in one transaction', async () => {
    const [lunch, first, second] = await logThree()
    if (!lunch || !first || !second) throw new Error('missing rows')
    const before = await db.outbox.count()
    await logFood(db, time.clock, userId, {
      date: '2026-11-20',
      meal: 'dinner',
      food: await addOats(),
      servings: 5,
    })
    time.advance(1_000)

    const result = await moveEntriesTo(db, time.clock, [second.id, lunch.id, first.id], {
      date: '2026-11-20',
      meal: 'dinner',
    })

    expect(result).toEqual({ ok: true, count: 3 })
    expect(await entriesOn(db, '2026-11-19')).toEqual([])
    const dinner = await entriesOn(db, '2026-11-20')
    // After what was there, in the order shown: breakfast before lunch, each as logged.
    expect(dinner.map((e) => [e.id, e.servings, e.kcal])).toEqual([
      [expect.any(String), 5, 750],
      [first.id, 1, 150],
      [second.id, 2, 300],
      [lunch.id, 3, 450],
    ])
    expect(dinner.every((e) => e.meal === 'dinner')).toBe(true)
    // The new food and entry add two; each move replaces its row's queued change.
    expect(await db.outbox.count()).toBe(before + 2)
  })

  it('writes nothing when one of the entries is gone', async () => {
    const [lunch] = await logThree()
    if (!lunch) throw new Error('missing rows')
    await removeEntry(db, time.clock, lunch.id)
    const before = await db.outbox.toArray()

    expect(
      await moveEntriesTo(db, time.clock, [lunch.id], { date: '2026-11-20', meal: 'dinner' }),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(await db.outbox.toArray()).toEqual(before)
  })

  it('copies entries with new ids and their values, leaving the originals', async () => {
    const [lunch, first] = await logThree()
    if (!lunch || !first) throw new Error('missing rows')

    expect(
      await copyEntriesTo(db, time.clock, userId, [lunch.id, first.id], {
        date: '2026-11-21',
        meal: 'snacks',
      }),
    ).toEqual({ ok: true, count: 2 })

    expect(await entriesOn(db, '2026-11-19')).toHaveLength(3)
    const copies = await entriesOn(db, '2026-11-21')
    expect(copies.map((e) => [e.meal, e.servings])).toEqual([
      ['snacks', 1],
      ['snacks', 3],
    ])
    expect(copies.map((e) => e.id)).not.toContain(lunch.id)
  })

  it('removes entries together', async () => {
    const [lunch, first, second] = await logThree()
    if (!lunch || !first || !second) throw new Error('missing rows')

    expect(await removeEntries(db, time.clock, [lunch.id, second.id])).toEqual({
      ok: true,
      count: 2,
    })
    expect((await entriesOn(db, '2026-11-19')).map((e) => e.id)).toEqual([first.id])
  })
})

// Phase 17: a recipe from selected food entries, and copying a whole day.
describe('recipeFromEntries', () => {
  it('makes a recipe of the foods at their logged servings, the same food added up', async () => {
    const oats = await addOats()
    const milk = await createFood(db, time.clock, userId, {
      name: 'Milk',
      servingSize: 100,
      servingUnit: 'ml',
      kcal: 60,
      proteinG: 3.2,
      carbsG: 5,
      fatG: 3,
    })
    const at = { date: '2026-11-19', meal: 'breakfast' } as const
    const a = await logFood(db, time.clock, userId, { ...at, food: oats, servings: 1.5 })
    const b = await logFood(db, time.clock, userId, { ...at, food: milk, servings: 2 })
    const c = await logFood(db, time.clock, userId, { ...at, food: oats, servings: 0.5 })

    const result = await recipeFromEntries(db, time.clock, userId, [a.id, b.id, c.id], {
      name: 'Morning oats',
      servings: 1,
    })
    if (!result.ok) throw new Error(result.reason)
    const recipe = await recipeDetail(db, result.recipeId)
    expect(recipe).toMatchObject({ name: 'Morning oats', servings: 1 })
    // recipeDetail orders the items itself.
    const items = recipe?.items.map((item) => [item.foodId, item.servings])
    expect(items).toHaveLength(2)
    expect(items).toEqual(
      expect.arrayContaining([
        [oats.id, 2],
        [milk.id, 2],
      ]),
    )
    // The entries stay as they were.
    expect(await entriesOn(db, '2026-11-19')).toHaveLength(3)
  })

  it('refuses a recipe or quick-add entry, writing nothing', async () => {
    const oats = await addOats()
    const at = { date: '2026-11-19', meal: 'lunch' } as const
    const food = await logFood(db, time.clock, userId, { ...at, food: oats, servings: 1 })
    const quick = await logQuickAdd(db, time.clock, userId, at, {
      name: 'Thali',
      kcal: 850,
      proteinG: 30,
      carbsG: null,
      fatG: null,
    })
    const before = await db.outbox.count()

    expect(
      await recipeFromEntries(db, time.clock, userId, [food.id, quick.id], {
        name: 'Lunch',
        servings: 1,
      }),
    ).toEqual({ ok: false, reason: 'not_food' })
    expect(await db.outbox.count()).toBe(before)
  })
})

describe('recipeFromEntries with a deleted food', () => {
  it('names the deleted food as the reason, writing nothing', async () => {
    const oats = await addOats()
    const entry = await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'lunch',
      food: oats,
      servings: 1,
    })
    await db.rows('foods').update(oats.id, { deleted_at: '2026-11-20T10:00:00.000Z' })
    const before = await db.outbox.count()

    expect(
      await recipeFromEntries(db, time.clock, userId, [entry.id], { name: 'Lunch', servings: 1 }),
    ).toEqual({ ok: false, reason: 'food_gone' })
    expect(await db.outbox.count()).toBe(before)
  })
})

describe('copyableCount', () => {
  it('counts the entries a copy writes, leaving out one stored past the limits', async () => {
    const oats = await addOats()
    await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'lunch',
      food: oats,
      servings: 1,
    })
    const big = await logFood(db, time.clock, userId, {
      date: '2026-11-19',
      meal: 'dinner',
      food: oats,
      servings: 1,
    })
    // Stored before the log checked the limits.
    await db.table('log_entries').update(big.id, { servings: 5000 })

    expect(await copyableCount(db, '2026-11-19')).toBe(1)
    expect(await copyableCount(db, '2026-11-19', 'dinner')).toBe(0)
    expect(await copyDayTo(db, time.clock, userId, { from: '2026-11-19', to: '2026-11-25' })).toBe(
      1,
    )
  })
})

describe('copyDayTo', () => {
  it('copies each meal into the same meal on the other day, in order', async () => {
    const oats = await addOats()
    const from = '2026-11-19'
    for (const [meal, servings] of [
      ['breakfast', 1],
      ['dinner', 2],
      ['breakfast', 3],
      ['snacks', 4],
    ] as const) {
      await logFood(db, time.clock, userId, { date: from, meal, food: oats, servings })
      time.advance(1_000)
    }

    expect(await copyDayTo(db, time.clock, userId, { from, to: '2026-11-25' })).toBe(4)

    const copies = await entriesOn(db, '2026-11-25')
    const inMeal = (meal: string) =>
      copies.filter((entry) => entry.meal === meal).map((entry) => entry.servings)
    expect(inMeal('breakfast')).toEqual([1, 3])
    expect(inMeal('lunch')).toEqual([])
    expect(inMeal('dinner')).toEqual([2])
    expect(inMeal('snacks')).toEqual([4])
    expect(await entriesOn(db, from)).toHaveLength(4)
  })
})
