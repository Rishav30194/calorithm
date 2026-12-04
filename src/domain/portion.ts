import { roundServings, roundTo } from './nutrition'

// How much one serving weighs, in grams or ml, when its unit says so.
export type Portion = { amount: number; unit: 'g' | 'ml' }

// Exact by definition: the avoirdupois ounce, and the US fluid ounce rather than the UK one
// (decision 0043).
const GRAMS_PER_OZ = 28.349523125
const ML_PER_FL_OZ = 29.5735295625

const UNITS: Record<string, Portion> = {
  g: { amount: 1, unit: 'g' },
  gm: { amount: 1, unit: 'g' },
  gms: { amount: 1, unit: 'g' },
  gram: { amount: 1, unit: 'g' },
  grams: { amount: 1, unit: 'g' },
  kg: { amount: 1000, unit: 'g' },
  ml: { amount: 1, unit: 'ml' },
  l: { amount: 1000, unit: 'ml' },
  litre: { amount: 1000, unit: 'ml' },
  liter: { amount: 1000, unit: 'ml' },
  oz: { amount: GRAMS_PER_OZ, unit: 'g' },
  ounce: { amount: GRAMS_PER_OZ, unit: 'g' },
  ounces: { amount: GRAMS_PER_OZ, unit: 'g' },
  'fl oz': { amount: ML_PER_FL_OZ, unit: 'ml' },
  floz: { amount: ML_PER_FL_OZ, unit: 'ml' },
  'fluid ounce': { amount: ML_PER_FL_OZ, unit: 'ml' },
  'fluid ounces': { amount: ML_PER_FL_OZ, unit: 'ml' },
}

// Packs punctuate units freely ("fl. oz", "oz."), so periods go and spaces collapse.
const unitOf = (servingUnit: string): Portion | undefined =>
  UNITS[servingUnit.trim().toLowerCase().replaceAll('.', '').replace(/\s+/g, ' ')]

// True when the serving itself is a weight or volume, such as "100 g", rather than a piece.
export const isMeasuredByWeight = (servingUnit: string): boolean =>
  unitOf(servingUnit) !== undefined

// A serving's weight: from its unit ("100 g"), or from a weight in brackets, as the built-in
// foods give it ("tsp (3 g)", or "cup (8 fl oz)"), times the servings counted. Null for pieces ("1 roti").
export const weightPerServing = (servingSize: number, servingUnit: string): Portion | null => {
  const unit = unitOf(servingUnit)
  if (unit) return { amount: roundTo(servingSize * unit.amount, 2), unit: unit.unit }
  const bracket = /\(\s*(\d+(?:[.,]\d+)?)\s*(g|ml|oz\.?|fl\.?\s*oz\.?)\s*\)/i.exec(servingUnit)
  const inside = unitOf(bracket?.[2] ?? '')
  if (!bracket || !inside) return null
  const each = Number((bracket[1] ?? '').replace(',', '.'))
  return { amount: roundTo(servingSize * each * inside.amount, 2), unit: inside.unit }
}

// Servings for an amount, rounded to the two decimals stored.
export const servingsForAmount = (amount: number, perServing: Portion): number =>
  roundServings(amount / perServing.amount)

// The amount servings come to, to one decimal.
export const amountForServings = (servings: number, perServing: Portion): number =>
  roundTo(servings * perServing.amount, 1)

// The units an amount can be typed in. Each converts only within its own dimension: weight to
// volume would need the food's density, which the app doesn't have.
export type AmountUnit = 'g' | 'oz' | 'ml' | 'fl oz'

const AMOUNT_UNITS: Record<AmountUnit, Portion> = {
  g: { amount: 1, unit: 'g' },
  oz: { amount: GRAMS_PER_OZ, unit: 'g' },
  ml: { amount: 1, unit: 'ml' },
  'fl oz': { amount: ML_PER_FL_OZ, unit: 'ml' },
}

// The metric unit first, then its imperial one.
export const amountUnitsFor = (base: Portion['unit']): [AmountUnit, AmountUnit] =>
  base === 'g' ? ['g', 'oz'] : ['ml', 'fl oz']

const factorOf = (unit: AmountUnit, base: Portion['unit']): number => {
  const factor = AMOUNT_UNITS[unit]
  if (factor.unit !== base) throw new Error(`Can't convert ${unit} to ${base}`)
  return factor.amount
}

// A tenth of a gram or ml is fine enough; a tenth of an ounce is nearly 3 g, so ounces get two
// decimals.
const decimalsOf = (unit: AmountUnit): number => (unit === 'g' || unit === 'ml' ? 1 : 2)

// Servings for an amount typed in a unit, rounded to the two decimals stored.
export const servingsForAmountIn = (
  amount: number,
  perServing: Portion,
  unit: AmountUnit,
): number => servingsForAmount(amount * factorOf(unit, perServing.unit), perServing)

// The amount servings come to in a unit, rounded for that unit.
export const amountInUnit = (servings: number, perServing: Portion, unit: AmountUnit): number =>
  roundTo((servings * perServing.amount) / factorOf(unit, perServing.unit), decimalsOf(unit))

// One serving in a unit, to two decimals, as the hint beside the servings shows it.
export const portionInUnit = (perServing: Portion, unit: AmountUnit): number =>
  roundTo(perServing.amount / factorOf(unit, perServing.unit), 2)

// An amount typed in one unit, in another of the same dimension, rounded for that unit.
export const convertAmount = (amount: number, from: AmountUnit, to: AmountUnit): number => {
  const base = AMOUNT_UNITS[from].unit
  return roundTo((amount * factorOf(from, base)) / factorOf(to, base), decimalsOf(to))
}

// How a logged entry's amount reads in the log (phase 25): a weighed serving by its amount in
// the units chosen, as the entry dialog starts it; a piece by its count, since the unit is
// free text and a guessed plural can be wrong; anything without a unit by its servings.
export type EntryAmount =
  | { kind: 'measured'; amount: number; unit: AmountUnit }
  // `size` is null for a serving of one piece ("3 × piece"), and kept otherwise, as for 2
  // servings of "2 slice" ("2 × 2 slice").
  | { kind: 'count'; servings: number; size: number | null; unit: string }
  | { kind: 'servings'; servings: number }

// The serving copied onto an entry when it was logged; null for recipes, quick adds, and
// entries logged before phase 14.
export const entryAmount = (
  servings: number,
  serving: { size: number; unit: string } | null,
  imperial: boolean,
): EntryAmount => {
  if (!serving) return { kind: 'servings', servings }
  if (isMeasuredByWeight(serving.unit)) {
    const portion = weightPerServing(serving.size, serving.unit)
    if (portion) {
      const unit = amountUnitsFor(portion.unit)[imperial ? 1 : 0]
      return { kind: 'measured', amount: amountInUnit(servings, portion, unit), unit }
    }
  }
  // The built-in foods put the weight in brackets ("medium (118 g)"); the count says enough.
  const unit = serving.unit
    .replace(/\([^()]*\)/g, ' ')
    // A bracket left open, such as "cup (240 g", goes too.
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return unit === ''
    ? { kind: 'servings', servings }
    : { kind: 'count', servings, size: serving.size === 1 ? null : serving.size, unit }
}
