// Steps of 1, 2, 2.5, and 5 times a power of 10, so every gridline label is a round value.
const NICE = [1, 2, 2.5, 5]

// Round values for a chart's gridlines: the multiples of the smallest nice step that leaves
// at most maxCount of them between low and high, both included. Empty for an empty or unknown
// range. With maxCount of 2 or more this gives at least 2 values, since each nice step is at
// most 2.5 times the one before. A step under minStep is skipped, as for labels that show
// fewer decimals than the step needs; then a range narrower than minStep can give fewer.
export const ticks = (low: number, high: number, maxCount: number, minStep = 0): number[] => {
  if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low || maxCount < 1) return []
  // Start a power of 10 below the step that would give maxCount values, so the first steps
  // tried give too many.
  let power = 10 ** (Math.floor(Math.log10((high - low) / maxCount)) - 1)
  for (;;) {
    for (const nice of NICE) {
      const step = nice * power
      if (step < minStep * (1 - 1e-9)) continue
      // The tolerance keeps a bound that is itself a multiple, such as 80.5 / 0.5.
      const first = Math.ceil(low / step - 1e-9)
      const last = Math.floor(high / step + 1e-9)
      if (last - first + 1 <= maxCount) {
        const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1)
        return Array.from({ length: last - first + 1 }, (_, i) =>
          Number(((first + i) * step).toFixed(decimals)),
        )
      }
    }
    power *= 10
  }
}
