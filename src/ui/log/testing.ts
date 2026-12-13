// Sample foods, recipes, picks, and entries shared by the log screen's tests.
import type { ComponentProps } from 'react'
import { vi } from 'vitest'
import type { FoodView, RecipeView } from '@/data/foods'
import type { LoggedEntry, QuickPicks } from '@/data/log'
import type { LogPicker } from './LogPicker'

export const oats: FoodView = {
  id: 'f1',
  name: 'Oats',
  servingSize: 40,
  servingUnit: 'g',
  kcal: 150,
  proteinG: 5,
  catalogId: null,
  barcode: null,
  archived: false,
  carbsG: null,
  fatG: null,
}
export const butter: FoodView = { ...oats, id: 'f2', name: 'Butter', archived: true }
export const chili: RecipeView = {
  id: 'r1',
  name: 'Chili',
  servings: 4,
  archived: false,
  totals: { kcal: 2000, proteinG: 120, carbsG: null, fatG: null },
  perServing: { kcal: 500, proteinG: 30, carbsG: null, fatG: null },
  // 4 servings: 8 bowls of oats (40 g each) and 2 rotis.
  ingredients: [
    { foodId: 'f1', servings: 8 },
    { foodId: 'f9', servings: 2 },
  ],
}
export const picks: QuickPicks = {
  recent: [{ source: { kind: 'food', id: 'f1' }, name: 'Oats', servings: 2, count: 1 }],
  mostUsed: [],
  byMeal: {
    breakfast: [{ source: { kind: 'recipe', id: 'r1' }, name: 'Chili', servings: 1, count: 3 }],
    lunch: [],
    dinner: [],
    snacks: [],
  },
  scores: new Map([
    ['food:f1', 1],
    ['recipe:r1', 0.5],
  ]),
}

export const entry = (overrides: Partial<LoggedEntry> = {}): LoggedEntry => ({
  id: 'e1',
  date: '2026-11-21',
  meal: 'breakfast',
  source: { kind: 'food', id: 'f1' },
  name: 'Oats',
  servings: 2,
  kcal: 300,
  proteinG: 10,
  carbsG: 54,
  fatG: 5,
  portion: null,
  serving: null,
  perServing: { kcal: 150, proteinG: 5, carbsG: 27, fatG: 2.5 },
  ...overrides,
})

export const emptyMeals = { breakfast: [], lunch: [], dinner: [], snacks: [] }
export const zero = { kcal: 0, proteinG: 0, carbsG: null, fatG: null }
export const noPicks: QuickPicks = {
  recent: [],
  mostUsed: [],
  byMeal: emptyMeals,
  scores: new Map(),
}

type PickerProps = ComponentProps<typeof LogPicker>

// Every prop the picker needs, with handlers that succeed; a test overrides what it checks.
export const pickerProps = (overrides: Partial<PickerProps> = {}): PickerProps => ({
  meal: 'breakfast',
  onMealChange: vi.fn(),
  picks,
  foods: [oats, butter],
  recipes: [chili],
  builtIn: undefined,
  locale: 'en-US',
  units: 'metric',
  onPick: vi.fn(() => Promise.resolve(true)),
  onPickBuiltIn: vi.fn(() => Promise.resolve(true)),
  onSearch: vi.fn(),
  onRetryBuiltIn: vi.fn(),
  onLookup: vi.fn(),
  onLogScanned: vi.fn(() => Promise.resolve(true)),
  onLogNew: vi.fn(() => Promise.resolve(true)),
  onLogPlate: vi.fn(),
  onQuickAdd: vi.fn(() => Promise.resolve(true)),
  onClose: vi.fn(),
  ...overrides,
})
