import axe from 'axe-core'
import { expect } from 'vitest'

// The WCAG rules the browser tests run (e2e/helpers.ts). jsdom computes no colors or layout,
// so color contrast is left to the token tests in src/ui/theme.node.test.ts, and overlap and
// clipping to the browser tests.
const options: axe.RunOptions = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  rules: { 'color-contrast': { enabled: false } },
}

// Fails with each violation's rule and the elements it found, so a failure says what to fix.
export const expectNoAxeViolations = async (element: Element) => {
  const results = await axe.run(element, options)
  const found = results.violations.map((violation) => ({
    rule: violation.id,
    nodes: violation.nodes.map((node) => node.html),
  }))
  expect(found).toEqual([])
}
