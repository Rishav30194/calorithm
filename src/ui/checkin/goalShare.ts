// Where the band sits on its line: the middle 60%, so a trend just outside it still shows.
export const BAND_FROM = 0.2
export const BAND_TO = 0.8

const clampShare = (value: number): number => Math.min(1, Math.max(0, value))

// How far along a line from `fromKg` to `toKg` a weight is, from 0 to 1. Either direction
// works; a weight past either end sits at that end.
export const lineShare = (fromKg: number, toKg: number, valueKg: number): number =>
  toKg === fromKg ? 1 : clampShare((valueKg - fromKg) / (toKg - fromKg))

// The trend on a line from the band's low end, less a margin, to its high end, plus one.
export const bandShare = (lowKg: number, highKg: number, trendKg: number): number => {
  const margin = ((highKg - lowKg) * BAND_FROM) / (BAND_TO - BAND_FROM)
  return lineShare(lowKg - margin, highKg + margin, trendKg)
}
