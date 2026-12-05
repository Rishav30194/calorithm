// How a chart's value readout moves between days, as a slider does (decision 0057).

// A week, for Page Up and Page Down.
const PAGE = 7

// The day a key moves the readout to, or null for a key the readout leaves to the page.
// Right and up move later, left and down earlier, as on a slider.
export const indexForKey = (key: string, index: number, count: number): number | null => {
  const last = count - 1
  const clamp = (value: number) => Math.min(last, Math.max(0, value))
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(index + 1)
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(index - 1)
    case 'PageUp':
      return clamp(index + PAGE)
    case 'PageDown':
      return clamp(index - PAGE)
    case 'Home':
      return 0
    case 'End':
      return last
    default:
      return null
  }
}

// The plot's place in the chart's viewBox.
export type PlotBox = { width: number; left: number; right: number }

// The slot under a point at `fraction` of the chart's width, for count equal slots across the
// plot; a point in the margin or past either end picks the nearest slot.
export const slotAt = (fraction: number, count: number, plot: PlotBox): number => {
  const x = fraction * plot.width - plot.left
  const slot = Math.floor((x / (plot.width - plot.left - plot.right)) * count)
  return Math.min(count - 1, Math.max(0, Number.isFinite(slot) ? slot : 0))
}

// The day nearest a point at `fraction` of the chart's width, for count days placed evenly from
// the plot's left edge to its right, as on a line chart by date.
export const nearestAt = (fraction: number, count: number, plot: PlotBox): number => {
  const x = fraction * plot.width - plot.left
  const day = Math.round((x / (plot.width - plot.left - plot.right)) * (count - 1))
  return Math.min(count - 1, Math.max(0, Number.isFinite(day) ? day : 0))
}
