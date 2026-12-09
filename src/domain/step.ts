import type { AmountUnit } from './portion'

// The units an amount can be stepped in: servings, or a weight or volume (phase 33).
export type StepUnit = 'servings' | AmountUnit

// Half a serving, 10 g or ml, or half an oz or fl oz, about 14 g or 15 ml (decision 0080).
export const stepFor = (unit: StepUnit): number => {
  switch (unit) {
    case 'servings':
    case 'oz':
    case 'fl oz':
      return 0.5
    case 'g':
    case 'ml':
      return 10
  }
}

// An amount converted from servings, such as 1.5 servings of 40 g shown as 60, can carry a
// float's error; this much of a step under or over a mark still counts as on it.
const ON_MARK = 1e-9

// The next mark up on the step's grid, so 37 g goes to 40 g, not 47 g. Each step is a whole
// number of halves or tens, so the result is exact.
export const stepUp = (amount: number, step: number): number =>
  (Math.floor(amount / step + ON_MARK) + 1) * step

// The next mark down on the step's grid, so 37 g goes to 30 g; null at or below one step,
// since an amount of nothing isn't an entry.
export const stepDown = (amount: number, step: number): number | null => {
  const marks = Math.ceil(amount / step - ON_MARK) - 1
  return marks >= 1 ? marks * step : null
}
