import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Runs with Node's types (tsconfig.node.json), since it reads files: Vitest turns CSS imports
// into empty strings. The theme tokens live in src/index.css, so a change to a token's value
// is checked against WCAG's contrast minimums in both themes.
const css = readFileSync('src/index.css', 'utf8')

const tokensIn = (block: string): Record<string, string> =>
  Object.fromEntries(
    [...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]),
  )

const blockAfter = (marker: string): Record<string, string> => {
  const start = css.indexOf(marker)
  if (start < 0) throw new Error(`src/index.css has no ${marker}`)
  const open = css.indexOf('{', css.indexOf(':root', start))
  return tokensIn(css.slice(open, css.indexOf('}', open)))
}

const light = tokensIn(css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {'))))
const dark = blockAfter('@media (prefers-color-scheme: dark) {')
// Increased contrast (decision 0069) overrides some tokens of each theme.
const lightMoreBlock = blockAfter(
  '@media (prefers-color-scheme: light) and (prefers-contrast: more) {',
)
const darkMoreBlock = blockAfter(
  '@media (prefers-color-scheme: dark) and (prefers-contrast: more) {',
)
const lightMore = { ...light, ...lightMoreBlock }
const darkMore = { ...dark, ...darkMoreBlock }

// WCAG 2.2 relative luminance and contrast ratio.
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// Text: 4.5 to 1 (WCAG 1.4.3). Control edges and meaningful graphics such as bars and
// rings: 3 to 1 (WCAG 1.4.11). Each is checked on both surfaces a screen puts it on. Carbs
// and fat are drawn only, never text, so they're held to graphics' minimum (decision 0068).
// With increased contrast, text reaches 7 to 1 (WCAG 1.4.6), graphics 4.5 to 1, and the
// lines that separate (outlines and dividers) 3 to 1 (decision 0069).
const textTokens = ['text', 'muted', 'accent', 'danger', 'kcal', 'protein']
const graphicTokens = ['control', 'accent', 'danger', 'kcal', 'protein', 'carbs', 'fat']
const lineTokens = ['border', 'divider']
// Fills drawn on a bar's or ring's track: the amount eaten, the part past the target, and
// the goal line's progress.
const trackFills = ['kcal', 'protein', 'text', 'muted']
type Minimums = { text: number; graphic: number; line: number }
const normal: Minimums = { text: 4.5, graphic: 3, line: 1 }
const more: Minimums = { text: 7, graphic: 4.5, line: 3 }
// raised: dialogs, which sit above the page.
const surfaces = ['bg', 'surface', 'raised']

// Color vision deficiency at full severity (Machado, Oliveira, and Fernandes 2009), applied
// to linear RGB, and greyscale as relative luminance.
const linear = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
type Matrix = readonly [readonly number[], readonly number[], readonly number[]]
const deficiencies: Record<string, Matrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
  greyscale: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
}
const simulate = (hex: string, matrix: Matrix): [number, number, number] => {
  const rgb = linear(hex)
  const row = (r: readonly number[]) =>
    Math.min(
      1,
      Math.max(
        0,
        r.reduce((sum, m, i) => sum + m * (rgb[i] ?? 0), 0),
      ),
    )
  return [row(matrix[0]), row(matrix[1]), row(matrix[2])]
}
// OKLab (Björn Ottosson), scaled by 100: about 2 is just noticeable.
const oklab = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
const difference = (a: string, b: string, matrix: Matrix): number => {
  const [x, y] = [oklab(simulate(a, matrix)), oklab(simulate(b, matrix))]
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}
// The split bar puts the three side by side, so each pair must stay apart without full
// color vision (decision 0068).
const MIN_MACRO_DIFFERENCE = 8
const macroPairs = [
  ['protein', 'carbs'],
  ['protein', 'fat'],
  ['carbs', 'fat'],
] as const

describe.each([
  ['light', light, normal],
  ['dark', dark, normal],
  ['light increased-contrast', lightMore, more],
  ['dark increased-contrast', darkMore, more],
] as const)('the %s theme', (_, tokens, minimum) => {
  const value = (name: string): string => {
    const hex = tokens[name]
    if (hex === undefined) throw new Error(`no --${name} token`)
    return hex
  }

  it.each(textTokens.flatMap((text) => surfaces.map((surface) => [text, surface])))(
    '%s text on %s reaches the text minimum',
    (text, surface) => {
      expect(contrast(value(text), value(surface))).toBeGreaterThanOrEqual(minimum.text)
    },
  )

  it.each(graphicTokens.flatMap((graphic) => surfaces.map((surface) => [graphic, surface])))(
    '%s graphics on %s reach the graphics minimum',
    (graphic, surface) => {
      expect(contrast(value(graphic), value(surface))).toBeGreaterThanOrEqual(minimum.graphic)
    },
  )

  it.each(lineTokens.flatMap((line) => surfaces.map((surface) => [line, surface])))(
    '%s lines on %s reach the lines minimum',
    (line, surface) => {
      expect(contrast(value(line), value(surface))).toBeGreaterThanOrEqual(minimum.line)
    },
  )

  it('text on the accent reaches the text minimum', () => {
    expect(contrast(value('accent-text'), value('accent'))).toBeGreaterThanOrEqual(minimum.text)
  })

  // Phase 32: a tonal button's icon in the accent on its tint (decision 0076). The icon names
  // the button, so it's held to the graphics minimum; the tint itself only groups.
  it('accent icons on the accent tint reach the graphics minimum', () => {
    expect(contrast(value('accent'), value('accent-tint'))).toBeGreaterThanOrEqual(minimum.graphic)
  })

  // A tonal button sits on a card, so its tint must read as a fill there, not vanish.
  it('keeps the accent tint apart from the card', () => {
    expect(contrast(value('accent-tint'), value('surface'))).toBeGreaterThanOrEqual(1.1)
  })

  it('text on the danger color reaches the text minimum', () => {
    expect(contrast(value('accent-text'), value('danger'))).toBeGreaterThanOrEqual(minimum.text)
  })

  // Teal means actions, selection, links, and today; kcal is data (decision 0065).
  it('keeps kcal apart from the accent', () => {
    expect(value('kcal')).not.toBe(value('accent'))
  })

  it.each(macroPairs.flatMap(([a, b]) => Object.keys(deficiencies).map((name) => [a, b, name])))(
    '%s and %s stay apart with %s',
    (a, b, name) => {
      const matrix = deficiencies[name]
      if (matrix === undefined) throw new Error(`no ${name}`)
      expect(difference(value(a), value(b), matrix)).toBeGreaterThanOrEqual(MIN_MACRO_DIFFERENCE)
    },
  )

  // Bars and rings draw their empty part in the track color (decision 0069).
  it.each(trackFills)('%s on the track reaches the graphics minimum', (fill) => {
    expect(contrast(value(fill), value('track'))).toBeGreaterThanOrEqual(minimum.graphic)
  })
})

// The page colors stay the same with increased contrast, so the theme-color tags, the first
// frame, and the manifest (decision 0063) need no variant for it (decision 0069).
describe('increased contrast', () => {
  it.each([
    ['light', lightMoreBlock],
    ['dark', darkMoreBlock],
  ])('changes the %s theme’s colors but not its page colors or track', (_, block) => {
    expect(Object.keys(block).length).toBeGreaterThan(0)
    // A lighter or darker track would fade the bars' empty part against the card.
    expect(
      Object.keys(block).filter((name) => ['bg', 'surface', 'raised', 'track'].includes(name)),
    ).toEqual([])
  })
})

describe('the color vision simulation', () => {
  it('leaves greys alone and matches known values', () => {
    for (const matrix of Object.values(deficiencies)) {
      expect(difference('#777777', '#777777', matrix)).toBe(0)
      expect(difference('#000000', '#ffffff', matrix)).toBeCloseTo(100, 0)
    }
    // Red and green, told apart with full color vision, nearly merge with deuteranopia.
    const normal: Matrix = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
    const deuteranopia = deficiencies.deuteranopia
    if (deuteranopia === undefined) throw new Error('no deuteranopia')
    expect(difference('#ff0000', '#00ff00', normal)).toBeGreaterThan(50)
    expect(difference('#d55e00', '#009e73', deuteranopia)).toBeLessThan(
      difference('#d55e00', '#009e73', normal) / 2,
    )
  })
})

describe('the contrast calculation', () => {
  it('matches the known extremes', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777777', '#777777')).toBe(1)
  })
})

// Screens use the tokens' class names only: no Tailwind palette colors, no colors or sizes
// in square brackets, and only the type scale's sizes.
// Every source file under src/ui as text, by path; tests are left out.
const sourcesIn = (dir: string): [string, string][] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry): [string, string][] => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourcesIn(path)
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return []
    return [[path, readFileSync(path, 'utf8')]]
  })
const sources = sourcesIn('src/ui')

const palette =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black'
const forbidden: [string, RegExp][] = [
  [
    'a Tailwind palette color',
    new RegExp(
      `\\b(bg|text|border|divide|fill|stroke|ring|outline|accent|caret|decoration)-(${palette})\\b`,
    ),
  ],
  ['a color in square brackets', /-\[(#|rgb|hsl|oklch)/],
  // A line or shape in teal reads as data; teal marks actions only (decision 0065).
  ['an accent stroke or fill', /\b(stroke|fill)-accent(?![-\w])/],
  // Red is for errors and destructive actions, never for food (decision 0066).
  ['a danger stroke or fill', /\b(stroke|fill)-danger(?![-\w])/],
  // Carbs and fat reach 3 to 1, not 4.5, so they're drawn only, never text (decision 0068).
  [
    'carbs or fat as text',
    /\btext-(carbs|fat)(?![-\w])|<text\b[^>]*\bfill-(carbs|fat)\b|\(--(carbs|fat)\)|var\(--(carbs|fat)\)/,
  ],
  // Bars draw their empty part in the track color, which every fill on it reaches the
  // graphics minimum against; the outline and divider colors are too close (decision 0069).
  ['a bar track in the outline or divider color', /\bbg-border\b|\brounded-full bg-divider\b/],
  ['a font size outside the type scale', /\btext-(xs|sm|base|lg|xl|[2-9]xl)\b|\btext-\[\d/],
  // rounded-full (pills and circles) and rounded-sm (a legend swatch) stay; the rest use
  // the control and card radii.
  ['a radius outside the tokens', /\brounded-(md|lg|xl|[2-3]xl|\[)/],
  [
    'the old border token on a control or separator',
    /\bborder-border\b.*\bmin-h-11\b|\bmin-h-11\b.*\bborder-border\b|\bdivide-border\b/,
  ],
]

describe('class names in src/ui', () => {
  it('finds the screens', () => {
    expect(sources.length).toBeGreaterThan(20)
    expect(sources.some(([path]) => /\.test\.tsx?$/.test(path))).toBe(false)
  })

  it.each(forbidden)('never use %s', (_, pattern) => {
    const hits = sources.flatMap(([path, text]) =>
      text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${path}:${i + 1}`] : [])),
    )
    expect(hits).toEqual([])
  })
})

// Rings draw their empty part in the track color too; stroke-border is left to the charts'
// gridlines, which only separate (decision 0069).
describe('stroke-border in src/ui', () => {
  const gridlines = [
    join('src', 'ui', 'progress', 'IntakeBars.tsx'),
    join('src', 'ui', 'weight', 'WeightChart.tsx'),
  ]

  it('appears only in the charts’ gridlines', () => {
    const users = sources.filter(([, text]) => /\bstroke-border\b/.test(text)).map(([path]) => path)
    expect(users.sort()).toEqual(gridlines.sort())
  })
})

// Buttons, button-like links, segmented choices, and cards come from src/ui/kit, so they look
// the same everywhere. Form fields (text-body on bg or surface) and the charts stay outside.
const kitOnly: [string, RegExp][] = [
  [
    'a hand-written filled button',
    /\brounded-control\b.*\bbg-(accent|danger)\b|\bbg-(accent|danger)\b.*\brounded-control\b/,
  ],
  [
    'a hand-written outlined button',
    /^(?!.*\btext-body\b).*\brounded-control\b.*\bborder-control\b/,
  ],
  ['a hand-written segmented choice', /\bhas-focus-visible:outline-2\b/],
  ['a hand-written card', /\brounded-card bg-surface p-3\b/],
  // Data (bars, rings, lines, habit squares, the goal line) is drawn in ink or a nutrient's
  // color; teal fills belong to the kit's buttons and segmented choices (decision 0065).
  ['data in the accent color', /\b(bg|border)-accent(?![-\w])/],
  // A red fill is the kit's destructive button only (decision 0066).
  ['a red fill', /\bbg-danger(?![-\w])/],
  // A search field is the kit's SearchField, with its magnifier and clear button (decision
  // 0071), never a plain text field.
  ['a hand-written search field', /\btype="search"/],
  // A disclosure is the kit's Disclosure, with its chevron in place of the native triangle
  // (decision 0072).
  ['a hand-written disclosure', /<(details|summary)\b/],
]

describe('controls outside src/ui/kit', () => {
  const outside = sources.filter(([path]) => !path.startsWith(join('src', 'ui', 'kit')))

  it('leaves the kit out of the check', () => {
    expect(outside.length).toBeLessThan(sources.length)
  })

  it.each(kitOnly)('never draw %s', (_, pattern) => {
    const hits = outside.flatMap(([path, text]) =>
      text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${path}:${i + 1}`] : [])),
    )
    expect(hits).toEqual([])
  })
})

// Phase 29: a load shows the kit's Skeleton, which keeps the loading text for screen readers
// only, so no screen shows a bare "Loading…".
describe('loading text in src/ui', () => {
  const skeletons = /<Skeleton\b[^>]*\/>/gs

  it('appears only as a Skeleton label', () => {
    expect(sources.some(([, text]) => text.includes('<Skeleton '))).toBe(true)
    const hits = sources
      // The kit's Skeleton names the text in its own comment.
      .filter(([path]) => path !== join('src', 'ui', 'kit', 'Skeleton.tsx'))
      .filter(([, text]) =>
        /\b(strings\.loading|builtInLoading)\b|Loading…/.test(text.replace(skeletons, '')),
      )
      .map(([path]) => path)
    expect(hits).toEqual([])
  })

  it('has no loading text in src/strings.ts beyond the two checked here', () => {
    const lines = readFileSync('src/strings.ts', 'utf8')
      .split('\n')
      .filter((line) => /Loading/.test(line))
      .map((line) => line.trim())
    expect(lines).toEqual(["loading: 'Loading…',", "builtInLoading: 'Loading built-in foods…',"])
  })
})

// Phase 29 (decision 0060): motion only behind motion-safe:, so reduced motion turns it off.
// A class's utility is what follows its last variant, without Tailwind's important mark.
describe('motion in src/ui', () => {
  const utilityOf = (token: string) => (token.split(':').at(-1) ?? '').replace(/^!|!$/g, '')
  const isMotion = (utility: string) => /^(animate-|transition($|-))/.test(utility)
  const tokens = sources.flatMap(([path, text]) =>
    text
      .split(/[\s'"`{}]+/)
      .filter((token) => isMotion(utilityOf(token)))
      .map((token) => [path, token] as const),
  )

  it('finds the motion classes', () => {
    expect(tokens.map(([, token]) => token)).toContain('motion-safe:animate-sheet-in')
    expect(utilityOf('transition-[height]!')).toBe('transition-[height]')
    expect(isMotion(utilityOf('!animate-pulse'))).toBe(true)
  })

  it('is always behind motion-safe:, or turns motion off', () => {
    const allowed = (token: string) =>
      token.startsWith('motion-safe:') || /^(animate|transition)-none$/.test(utilityOf(token))
    expect(tokens.filter(([, token]) => !allowed(token))).toEqual([])
  })
})

// Phase 29 (decision 0063): the browser's bar and the first frame of a launch take the page
// color, which the header sits on, in each theme. The manifest can't vary by theme, so it
// takes the light one.
describe('the installed app’s colors', () => {
  const html = readFileSync('index.html', 'utf8')
  const config = readFileSync('vite.config.ts', 'utf8')
  const themeColors = [...html.matchAll(/<meta\s+name="theme-color"([^>]*)>/g)].map((m) => {
    const attributes = m[1] ?? ''
    return {
      media: /media="([^"]*)"/.exec(attributes)?.[1],
      content: /content="([^"]*)"/.exec(attributes)?.[1],
    }
  })
  // The inline style that paints the first frame before the stylesheet arrives.
  const inline = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? ''
  const darkInline = inline.slice(inline.indexOf('@media (prefers-color-scheme: dark)'))

  it('gives each theme a theme-color of its page color', () => {
    expect(themeColors).toEqual([
      { media: '(prefers-color-scheme: light)', content: light.bg },
      { media: '(prefers-color-scheme: dark)', content: dark.bg },
    ])
  })

  it('paints the first frame in the page color of each theme', () => {
    expect(html).toMatch(/<meta\s+name="color-scheme"\s+content="light dark"\s*\/?>/)
    expect(inline.slice(0, inline.indexOf('@media'))).toContain(`background-color: ${light.bg}`)
    expect(darkInline).toContain(`background-color: ${dark.bg}`)
  })

  it('gives the manifest the light page color', () => {
    expect(config).toContain(`const pageColor = '${light.bg}'`)
    expect(config).toContain('background_color: pageColor,')
    expect(config).toContain('theme_color: pageColor,')
  })
})
