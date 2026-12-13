import { describe, expect, expectTypeOf, it } from 'vitest'

import type { Tables } from './database.types'
import {
  type CheckinRow,
  checkinsSpec,
  type DayRow,
  daysSpec,
  type FoodRow,
  foodsSpec,
  type LogEntryRow,
  logEntriesSpec,
  type ProfileRow,
  profileSpec,
  type RecipeItemRow,
  type RecipeRow,
  recipeItemsSpec,
  recipesSpec,
  syncedTables,
  type TableSpec,
  type WeightRow,
  weightsSpec,
} from './tables'

const profile: ProfileRow = {
  id: 'a0000000-0000-4000-8000-000000000001',
  user_id: 'a0000000-0000-4000-8000-000000000001',
  height_cm: 180,
  birth_date: null,
  sex: null,
  activity_level: null,
  units: 'metric',
  goal_rate_kg_per_week: 0,
  protein_g_per_kg: 1.8,
  calorie_floor_kcal: 1200,
  higher_kcal_days: 96,
  higher_kcal_extra: 400,
  target_weight_kg: null,
  updated_at: '2026-11-20T10:00:00.000001+00:00',
  client_updated_at: '2026-11-20T10:00:00.000Z',
  deleted_at: null,
  schema_version: 2,
}

const syncColumns = {
  user_id: 'a0000000-0000-4000-8000-000000000001',
  updated_at: '2026-11-20T10:00:00.000001+00:00',
  client_updated_at: '2026-11-20T10:00:00.000Z',
  deleted_at: null,
  schema_version: 1,
}

const food: FoodRow = {
  ...syncColumns,
  id: 'f0000000-0000-4000-8000-000000000001',
  name: 'Oats',
  serving_size: 40,
  serving_unit: 'g',
  kcal: 150,
  protein_g: 5,
  carbs_g: 27,
  fat_g: 2.5,
  catalog_id: null,
  barcode: null,
  archived_at: null,
}

const recipe: RecipeRow = {
  ...syncColumns,
  id: 'e0000000-0000-4000-8000-000000000001',
  name: 'Porridge',
  servings: 2,
  archived_at: null,
}

const recipeItem: RecipeItemRow = {
  ...syncColumns,
  id: 'c0000000-0000-4000-8000-000000000001',
  recipe_id: recipe.id,
  food_id: food.id,
  servings: 1.5,
}

const day: DayRow = {
  ...syncColumns,
  id: 'd0000000-0000-4000-8000-000000000001',
  date: '2026-11-20',
  complete: false,
}

const logEntry: LogEntryRow = {
  ...syncColumns,
  id: 'b0000000-0000-4000-8000-000000000001',
  date: '2026-11-20',
  meal: 'breakfast',
  food_id: food.id,
  recipe_id: null,
  servings: 1.5,
  name: 'Oats',
  kcal: 225,
  protein_g: 7.5,
  kcal_per_serving: 150,
  protein_g_per_serving: 5,
  carbs_g: 40.5,
  fat_g: 3.8,
  carbs_g_per_serving: 27,
  fat_g_per_serving: 2.5,
  logged_at: '2026-11-20T08:00:00.000Z',
  serving_size: null,
  serving_unit: null,
}

const weight: WeightRow = {
  ...syncColumns,
  id: '90000000-0000-4000-8000-000000000001',
  date: '2026-11-20',
  weight_kg: 82.4,
}

const checkin: CheckinRow = {
  ...syncColumns,
  id: '8c3ca5ea-8894-5508-a86e-24807ecfb92b',
  date: '2026-11-20',
  status: 'updated',
  skip_reason: null,
  method: 'adaptive',
  previous_maintenance_kcal: 2500,
  raw_maintenance_kcal: 2400,
  maintenance_kcal: 2450,
  kcal_target: 1900,
  protein_target_g: 147.6,
  trend_weight_kg: 82,
  trend_change_kg: -1.2,
  window_days: 28,
  complete_days_in_window: 24,
  average_intake_kcal: 2120,
  complete_days_in_week: 6,
  goal_rate_requested_kg_per_week: -0.5,
  goal_rate_applied_kg_per_week: -0.5,
  protein_g_per_kg: 1.8,
  calorie_floor_kcal: 1200,
  floor_applied: false,
  rate_capped: false,
  goal_mode: null,
  target_weight_kg: null,
}

const skipped: CheckinRow = {
  ...checkin,
  status: 'skipped',
  skip_reason: 'too_few_complete_days',
  method: null,
  maintenance_kcal: 2500,
  raw_maintenance_kcal: null,
  trend_change_kg: null,
  window_days: null,
  complete_days_in_window: null,
  average_intake_kcal: null,
}

describe('table specs', () => {
  it('parse to exactly the generated row types', () => {
    // Fails the type check if a migration changes a table without its schema following.
    expectTypeOf<ProfileRow>().toEqualTypeOf<Tables<'profile'>>()
    expectTypeOf<FoodRow>().toEqualTypeOf<Tables<'foods'>>()
    expectTypeOf<RecipeRow>().toEqualTypeOf<Tables<'recipes'>>()
    expectTypeOf<RecipeItemRow>().toEqualTypeOf<Tables<'recipe_items'>>()
    expectTypeOf<DayRow>().toEqualTypeOf<Tables<'days'>>()
    expectTypeOf<LogEntryRow>().toEqualTypeOf<Tables<'log_entries'>>()
    expectTypeOf<WeightRow>().toEqualTypeOf<Tables<'weights'>>()
    expectTypeOf<CheckinRow>().toEqualTypeOf<Tables<'checkins'>>()
  })

  const cases = [
    { spec: profileSpec, row: profile, column: 'units' },
    { spec: foodsSpec, row: food, column: 'kcal' },
    { spec: recipesSpec, row: recipe, column: 'servings' },
    { spec: recipeItemsSpec, row: recipeItem, column: 'food_id' },
    { spec: daysSpec, row: day, column: 'complete' },
    { spec: logEntriesSpec, row: logEntry, column: 'meal' },
    { spec: weightsSpec, row: weight, column: 'weight_kg' },
    { spec: checkinsSpec, row: checkin, column: 'kcal_target' },
  ] as const

  it.each(cases)('$spec.name accepts a valid row', ({ spec, row }) => {
    expect(spec.parse(row)).toEqual(row)
  })

  it.each(cases)('$spec.name rejects a row missing $column', ({ spec, row, column }) => {
    const missing: Record<string, unknown> = { ...row }
    delete missing[column]
    expect(spec.parse(missing)).toBeNull()
  })

  // Older outbox entries leave out the columns added after them. None for checkins: null is a
  // check-in without a goal mode, so push must always send the goal columns (decision 0035).
  it.each([
    {
      spec: profileSpec,
      version: 3,
      added: { 2: ['higher_kcal_days', 'higher_kcal_extra'], 3: ['target_weight_kg'] },
    },
    {
      spec: foodsSpec,
      version: 4,
      added: { 2: ['carbs_g', 'fat_g'], 3: ['catalog_id'], 4: ['barcode'] },
    },
    {
      spec: logEntriesSpec,
      version: 3,
      added: {
        2: ['carbs_g', 'fat_g', 'carbs_g_per_serving', 'fat_g_per_serving'],
        3: ['serving_size', 'serving_unit'],
      },
    },
    { spec: checkinsSpec, version: 2, added: undefined },
  ])(
    '$spec.name is version $version and names the columns each version added',
    ({ spec, version, added }) => {
      expect(spec.schemaVersion).toBe(version)
      expect(spec.addedColumns).toEqual(added)
    },
  )

  it('names the rows a recipe item or log entry references', () => {
    expect(recipeItemsSpec.parents?.(recipeItem)).toEqual([
      { table: 'recipes', id: recipe.id },
      { table: 'foods', id: food.id },
    ])
    expect(logEntriesSpec.parents?.(logEntry)).toEqual([{ table: 'foods', id: food.id }])
    expect(logEntriesSpec.parents?.({ ...logEntry, food_id: null, recipe_id: recipe.id })).toEqual([
      { table: 'recipes', id: recipe.id },
    ])
  })
})

type Case = { what: string; spec: TableSpec; row: unknown }

const without = (row: object, ...columns: string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(row).filter(([column]) => !columns.includes(column)))

// Rows from before a column existed read it as not set; other rows read back as they are.
const accepted: (Case & { expected: unknown })[] = [
  // Profile: higher-calorie days (phase 19) and goal weight (phase 18, decision 0035).
  {
    what: 'a row with a column the table lacks, dropping it',
    spec: profileSpec,
    row: { ...profile, extra: true },
    expected: profile,
  },
  {
    what: 'a row from before higher-calorie days',
    spec: profileSpec,
    row: without(profile, 'higher_kcal_days', 'higher_kcal_extra'),
    expected: { ...profile, higher_kcal_days: null, higher_kcal_extra: null },
  },
  {
    what: 'a row from before target weights',
    spec: profileSpec,
    row: without(profile, 'target_weight_kg'),
    expected: { ...profile, target_weight_kg: null },
  },
  ...[20, 75.25, 400, null].map((target_weight_kg) => ({
    what: `a target weight of ${target_weight_kg}`,
    spec: profileSpec,
    row: { ...profile, target_weight_kg },
    expected: { ...profile, target_weight_kg },
  })),
  // Foods and log entries: carbs and fat (decision 0025), catalog_id (decision 0027),
  // barcodes (phase 11), and the serving logged (phase 14).
  {
    what: 'a row from before carbs and fat',
    spec: foodsSpec,
    row: without(food, 'carbs_g', 'fat_g'),
    expected: { ...food, carbs_g: null, fat_g: null },
  },
  {
    what: 'a row from before catalog_id',
    spec: foodsSpec,
    row: without(food, 'catalog_id'),
    expected: { ...food, catalog_id: null },
  },
  {
    what: 'a built-in item id',
    spec: foodsSpec,
    row: { ...food, catalog_id: 'turmeric' },
    expected: { ...food, catalog_id: 'turmeric' },
  },
  {
    what: 'a row from before barcodes',
    spec: foodsSpec,
    row: without(food, 'barcode'),
    expected: { ...food, barcode: null },
  },
  ...['96385074', '6291041500213', '10012345678902'].map((barcode) => ({
    what: `the stored barcode ${barcode}`,
    spec: foodsSpec,
    row: { ...food, barcode },
    expected: { ...food, barcode },
  })),
  {
    what: 'a row from before carbs and fat',
    spec: logEntriesSpec,
    row: without(logEntry, 'carbs_g', 'fat_g', 'carbs_g_per_serving', 'fat_g_per_serving'),
    expected: {
      ...logEntry,
      carbs_g: null,
      fat_g: null,
      carbs_g_per_serving: null,
      fat_g_per_serving: null,
    },
  },
  // Like protein, a large logged total is left for the database to refuse.
  {
    what: '16,000 g of carbs',
    spec: logEntriesSpec,
    row: { ...logEntry, carbs_g: 16000 },
    expected: { ...logEntry, carbs_g: 16000 },
  },
  {
    what: 'a row from before servings',
    spec: logEntriesSpec,
    row: without(logEntry, 'serving_size', 'serving_unit'),
    expected: { ...logEntry, serving_size: null, serving_unit: null },
  },
  {
    what: 'a serving',
    spec: logEntriesSpec,
    row: { ...logEntry, serving_size: 100, serving_unit: 'g' },
    expected: { ...logEntry, serving_size: 100, serving_unit: 'g' },
  },
  // 12 emoji are 24 UTF-16 units but 12 characters, which the database accepts.
  {
    what: 'a serving unit of 12 emoji',
    spec: logEntriesSpec,
    row: { ...logEntry, serving_size: 100, serving_unit: '🍗'.repeat(12) },
    expected: { ...logEntry, serving_size: 100, serving_unit: '🍗'.repeat(12) },
  },
  // The database's first day and weight range.
  {
    what: 'the date 2000-01-01',
    spec: daysSpec,
    row: { ...day, date: '2000-01-01' },
    expected: { ...day, date: '2000-01-01' },
  },
  {
    what: 'the date 2000-01-01',
    spec: logEntriesSpec,
    row: { ...logEntry, date: '2000-01-01' },
    expected: { ...logEntry, date: '2000-01-01' },
  },
  {
    what: 'the date 2000-01-01',
    spec: weightsSpec,
    row: { ...weight, date: '2000-01-01' },
    expected: { ...weight, date: '2000-01-01' },
  },
  ...[20, 400, 82.35].map((weight_kg) => ({
    what: `a weight of ${weight_kg} kg`,
    spec: weightsSpec,
    row: { ...weight, weight_kg },
    expected: { ...weight, weight_kg },
  })),
  // Check-ins.
  { what: 'a skipped week', spec: checkinsSpec, row: skipped, expected: skipped },
  {
    what: 'a goal mode with its target weight',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'toward_goal', target_weight_kg: 75 },
    expected: { ...checkin, goal_mode: 'toward_goal', target_weight_kg: 75 },
  },
  {
    what: 'a row from before goal modes',
    spec: checkinsSpec,
    row: without(checkin, 'goal_mode', 'target_weight_kg'),
    expected: checkin,
  },
  {
    what: 'a first check-in by the formula, with no previous estimate',
    spec: checkinsSpec,
    row: {
      ...checkin,
      method: 'formula',
      previous_maintenance_kcal: null,
      raw_maintenance_kcal: 2600,
      maintenance_kcal: 2600,
      trend_change_kg: null,
      window_days: null,
      complete_days_in_window: null,
      average_intake_kcal: null,
    },
    expected: {
      ...checkin,
      method: 'formula',
      previous_maintenance_kcal: null,
      raw_maintenance_kcal: 2600,
      maintenance_kcal: 2600,
      trend_change_kg: null,
      window_days: null,
      complete_days_in_window: null,
      average_intake_kcal: null,
    },
  },
]

it.each(accepted)('$spec.name reads $what', ({ spec, row, expected }) => {
  expect(spec.parse(row)).toEqual(expected)
})

// Each mirrors a column type or CHECK constraint in the migrations, so a bad row is refused
// here rather than by the server, where the change would fail for good.
const refused: Case[] = [
  // Profile.
  { what: 'a mistyped column', spec: profileSpec, row: { ...profile, height_cm: '180' } },
  ...[127, -1, 1.5].map((higher_kcal_days) => ({
    what: `higher-calorie days of ${higher_kcal_days}`,
    spec: profileSpec,
    row: { ...profile, higher_kcal_days },
  })),
  {
    what: '5,001 extra kcal on higher-calorie days',
    spec: profileSpec,
    row: { ...profile, higher_kcal_extra: 5001 },
  },
  {
    what: 'higher-calorie days without their extra kcal',
    spec: profileSpec,
    row: { ...profile, higher_kcal_extra: null },
  },
  ...[19.99, 400.01, 75.255].map((target_weight_kg) => ({
    what: `a target weight of ${target_weight_kg}`,
    spec: profileSpec,
    row: { ...profile, target_weight_kg },
  })),
  // Foods.
  { what: 'a fractional kcal', spec: foodsSpec, row: { ...food, kcal: 150.5 } },
  { what: 'carbs with two decimals', spec: foodsSpec, row: { ...food, carbs_g: 1.25 } },
  { what: 'negative fat', spec: foodsSpec, row: { ...food, fat_g: -1 } },
  { what: 'fat over 1,000 g', spec: foodsSpec, row: { ...food, fat_g: 1000.1 } },
  { what: 'an empty catalog_id', spec: foodsSpec, row: { ...food, catalog_id: '' } },
  {
    what: 'a catalog_id over 60 characters',
    spec: foodsSpec,
    row: { ...food, catalog_id: 'x'.repeat(61) },
  },
  ...['', '036000291452', '62910415002a3', '123456789'].map((barcode) => ({
    what: `the barcode "${barcode}", not in a stored form`,
    spec: foodsSpec,
    row: { ...food, barcode },
  })),
  // Log entries.
  {
    what: 'a kcal total with float drift',
    spec: logEntriesSpec,
    row: { ...logEntry, kcal: 195.00000000000003 },
  },
  { what: 'carbs with two decimals', spec: logEntriesSpec, row: { ...logEntry, carbs_g: 1.25 } },
  { what: 'negative fat', spec: logEntriesSpec, row: { ...logEntry, fat_g: -0.1 } },
  ...(
    [
      ['a serving unit without a size', { serving_unit: null }],
      ['a serving size without a unit', { serving_size: null }],
      ['a serving size of 0', { serving_size: 0 }],
      ['a serving size over 10,000', { serving_size: 10000.01 }],
      ['a serving size with three decimals', { serving_size: 1.005 }],
      ['a blank serving unit', { serving_unit: ' ' }],
      ['a serving unit over 20 characters', { serving_unit: 'x'.repeat(21) }],
    ] as const
  ).map(([what, change]) => ({
    what,
    spec: logEntriesSpec,
    row: { ...logEntry, serving_size: 100, serving_unit: 'g', ...change },
  })),
  // Dates: YYYY-MM-DD, from 2000-01-01.
  { what: 'a date in another format', spec: daysSpec, row: { ...day, date: '20/11/2026' } },
  {
    what: 'a date with a time',
    spec: logEntriesSpec,
    row: { ...logEntry, date: '2026-11-20T00:30:00' },
  },
  { what: 'a date in another format', spec: weightsSpec, row: { ...weight, date: '20/11/2026' } },
  { what: 'a date before 2000', spec: daysSpec, row: { ...day, date: '1999-12-31' } },
  { what: 'a date before 2000', spec: logEntriesSpec, row: { ...logEntry, date: '1999-12-31' } },
  { what: 'a date before 2000', spec: weightsSpec, row: { ...weight, date: '1999-12-31' } },
  // Weights: a finite number from 20 to 400 kg, with at most 2 decimals.
  ...[19.99, 400.01, Number.NaN, Number.POSITIVE_INFINITY, '82.4', null, 82.345].map(
    (weight_kg) => ({
      what: `a weight of ${typeof weight_kg === 'string' ? `"${weight_kg}"` : weight_kg}`,
      spec: weightsSpec,
      row: { ...weight, weight_kg },
    }),
  ),
  // Check-ins.
  { what: 'an unknown status', spec: checkinsSpec, row: { ...checkin, status: 'done' } },
  {
    what: 'an unknown skip reason',
    spec: checkinsSpec,
    row: { ...skipped, skip_reason: 'no_weigh_ins' },
  },
  { what: 'an unknown method', spec: checkinsSpec, row: { ...checkin, method: 'guess' } },
  {
    what: 'an updated week without a method',
    spec: checkinsSpec,
    row: { ...checkin, method: null },
  },
  {
    what: 'a skipped week without a reason',
    spec: checkinsSpec,
    row: { ...skipped, skip_reason: null },
  },
  {
    what: 'an updated week with a skip reason',
    spec: checkinsSpec,
    row: { ...checkin, skip_reason: 'too_few_complete_days' },
  },
  {
    what: 'a skipped week without a previous estimate',
    spec: checkinsSpec,
    row: { ...skipped, previous_maintenance_kcal: null },
  },
  {
    what: 'a skipped week that changes the estimate',
    spec: checkinsSpec,
    row: { ...skipped, maintenance_kcal: 2450 },
  },
  {
    what: 'an updated week without a raw estimate',
    spec: checkinsSpec,
    row: { ...checkin, raw_maintenance_kcal: null },
  },
  {
    what: 'an adaptive week without its window',
    spec: checkinsSpec,
    row: { ...checkin, window_days: null },
  },
  {
    what: 'a formula week with a window',
    spec: checkinsSpec,
    row: { ...checkin, method: 'formula' },
  },
  {
    what: 'a move of more than 150 kcal',
    spec: checkinsSpec,
    row: { ...checkin, maintenance_kcal: 2349 },
  },
  { what: 'a target below the floor', spec: checkinsSpec, row: { ...checkin, kcal_target: 1199 } },
  {
    what: 'the floor reported but not applied',
    spec: checkinsSpec,
    row: { ...checkin, floor_applied: true },
  },
  {
    what: 'an applied rate faster than requested',
    spec: checkinsSpec,
    row: { ...checkin, goal_rate_applied_kg_per_week: -0.6 },
  },
  {
    what: 'an applied rate of the opposite sign',
    spec: checkinsSpec,
    row: { ...checkin, goal_rate_applied_kg_per_week: 0.3 },
  },
  {
    what: 'an applied rate above 1% of trend weight',
    spec: checkinsSpec,
    row: { ...checkin, trend_weight_kg: 40 },
  },
  {
    what: 'a lowered rate not reported',
    spec: checkinsSpec,
    row: { ...checkin, goal_rate_applied_kg_per_week: -0.4 },
  },
  {
    what: 'an unchanged rate reported as capped',
    spec: checkinsSpec,
    row: { ...checkin, rate_capped: true },
  },
  {
    what: 'more complete days than the window',
    spec: checkinsSpec,
    row: { ...checkin, complete_days_in_window: 29 },
  },
  {
    what: 'more than 7 complete days in a week',
    spec: checkinsSpec,
    row: { ...checkin, complete_days_in_week: 8 },
  },
  {
    what: 'a window longer than 28 days',
    spec: checkinsSpec,
    row: { ...checkin, window_days: 29 },
  },
  {
    what: 'an estimate above 20,000 kcal',
    spec: checkinsSpec,
    row: { ...checkin, maintenance_kcal: 20001, previous_maintenance_kcal: null },
  },
  {
    what: 'a target above 25,000 kcal',
    spec: checkinsSpec,
    row: { ...checkin, kcal_target: 25001 },
  },
  {
    what: 'a trend weight below 20 kg',
    spec: checkinsSpec,
    row: {
      ...checkin,
      trend_weight_kg: 19.99,
      goal_rate_requested_kg_per_week: 0,
      goal_rate_applied_kg_per_week: 0,
    },
  },
  {
    what: 'a protein setting outside 1.6 to 2.2',
    spec: checkinsSpec,
    row: { ...checkin, protein_g_per_kg: 2.3 },
  },
  {
    what: 'a calorie floor above 3,000',
    spec: checkinsSpec,
    row: { ...checkin, calorie_floor_kcal: 3001, kcal_target: 3001 },
  },
  {
    what: 'a requested rate above 2 kg a week',
    spec: checkinsSpec,
    row: { ...checkin, goal_rate_requested_kg_per_week: 2.01 },
  },
  // Goal modes (decision 0035); the trend is 82 kg and the requested rate −0.5.
  {
    what: 'an unknown goal mode',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'holding', target_weight_kg: 75 },
  },
  {
    what: 'a goal mode without a target weight',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'toward_goal' },
  },
  {
    what: 'a target weight without a goal mode',
    spec: checkinsSpec,
    row: { ...checkin, target_weight_kg: 75 },
  },
  {
    what: 'maintaining with a rate',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'maintaining', target_weight_kg: 82 },
  },
  {
    what: 'a reached goal with a rate',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'goal_reached', target_weight_kg: 82 },
  },
  {
    what: 'a rate away from the goal',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'toward_goal', target_weight_kg: 85 },
  },
  {
    what: 'a target weight above 400 kg',
    spec: checkinsSpec,
    row: { ...checkin, goal_mode: 'toward_goal', target_weight_kg: 400.01 },
  },
  // Values the columns can't store.
  {
    what: 'a fractional kcal target',
    spec: checkinsSpec,
    row: { ...checkin, kcal_target: 1900.5 },
  },
  {
    what: 'a fractional estimate',
    spec: checkinsSpec,
    row: { ...checkin, maintenance_kcal: 2450.5 },
  },
  {
    what: 'a protein target with two decimals',
    spec: checkinsSpec,
    row: { ...checkin, protein_target_g: 147.65 },
  },
  {
    what: 'a trend weight with three decimals',
    spec: checkinsSpec,
    row: { ...checkin, trend_weight_kg: 82.005 },
  },
  {
    what: 'a fractional count of complete days',
    spec: checkinsSpec,
    row: { ...checkin, complete_days_in_week: 6.5 },
  },
  { what: 'a date before 2000', spec: checkinsSpec, row: { ...checkin, date: '1999-12-31' } },
]

it.each(refused)('$spec.name rejects $what', ({ spec, row }) => {
  expect(spec.parse(row)).toBeNull()
})

describe('syncedTables', () => {
  it('lists each table once, parents before the tables that reference them', () => {
    const names = syncedTables.map((spec) => spec.name)
    expect(names).toEqual([
      'profile',
      'foods',
      'recipes',
      'recipe_items',
      'days',
      'log_entries',
      'weights',
      'checkins',
    ])
    expect(new Set(names).size).toBe(names.length)
  })
})
