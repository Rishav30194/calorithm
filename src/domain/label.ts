// Reads a nutrition facts label's text, pasted or from text recognition, into what the food
// form needs (decision 0030). A value it can't read with confidence is null, for the user to
// type; it never guesses.

export type LabelBasis = { size: number; unit: 'g' | 'ml' }

export type LabelReading = {
  // What the values are for: 100 g or 100 ml, or the label's serving weight. Null when the
  // label names neither.
  basis: LabelBasis | null
  kcal: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
}

const KJ_PER_KCAL = 4.184
// Pure fat has 9 kcal per gram, so no food has more per 100 g.
const MAX_KCAL_PER_100 = 900
// The food form's limits.
const MAX_KCAL = 10_000
const MAX_GRAMS = 1_000

type Amount = { value: number | null; unit: string }

// Text recognition reads a 0 as the letter O beside other digits. An O after a digit is
// changed only before a digit, a decimal mark, a unit, or the line's end, so "1oz" stays.
const fixDigits = (line: string): string =>
  line.replace(/(?<=\d)[oO](?=[\d.,]|\s*(?:g|mg|ml|kcal|kj)\b|$)|[oO](?=[.,]?\d)/g, '0')

const toNumber = (text: string, thousands: boolean): number => {
  // In an energy value "1,569" or "1.569" is thousands; elsewhere a comma is a decimal mark.
  if (thousands && /^[1-9]\d?[.,]\d{3}$/.test(text)) return Number(text.replace(/[.,]/, ''))
  return Number(text.replace(',', '.'))
}

// Every number in a line, with the unit after it. A number after "<" counts as unreadable.
const amountsIn = (line: string, thousands: boolean): Amount[] =>
  [...line.matchAll(/(<\s*)?(\d+(?:[.,]\d+)?)\s*(kcal|kj|cal|mg|ml|g|%)?/gi)].map((match) => ({
    value: match[1] ? null : toNumber(match[2] ?? '', thousands),
    unit: (match[3] ?? '').toLowerCase(),
  }))

// A row is a nutrient's when its name comes before its first number.
const nameOf = (line: string): string => line.split(/[<\d]/)[0]?.toLowerCase() ?? ''

const isEnergy = (name: string) =>
  /energy|calories|kcal|\bkj\b/.test(name) && !/from fat/.test(name)
// "rotein": text recognition sometimes loses the P.
const isProtein = (name: string) => /rotein/.test(name)
const isCarbs = (name: string) =>
  /carbohydrate|\bcarbs?\b/.test(name) && !/sugar|fib|starch|polyol|of which/.test(name)
// "Sat." is saturated fat, never the total.
const isFat = (name: string) =>
  /\bfats?\b/.test(name) &&
  !/saturat|\bsat\b|trans|mono|poly|of which|from fat|cholesterol/.test(name)

// The header naming the per-100 column: how many "per …" columns it names, and which one is
// per 100 g or 100 ml. A "Serving size 100 g" line is a serving, not a header.
const per100Header = (lines: string[]) => {
  for (const [index, line] of lines.entries()) {
    const lower = line.toLowerCase()
    if (!/100\s*(g|ml)\b/.test(lower) || /serving size/.test(lower)) continue
    const perColumns = lower.split(/\bper\b/).slice(1)
    const columns = perColumns.length > 0 ? perColumns : [lower]
    const column = columns.findIndex(
      (text) => /^\W*100\s*(g|ml)\b/.test(text) || columns.length === 1,
    )
    if (column < 0) continue
    return {
      index,
      unit: /100\s*ml\b/.test(lower) ? ('ml' as const) : ('g' as const),
      columns: columns.length,
      column,
    }
  }
  return null
}

const SERVING_WEIGHT = [
  /\(\s*(\d+(?:[.,]\d+)?)\s*(g|grams?|ml)\b/i,
  /\bsize\s*:?\s*(\d+(?:[.,]\d+)?)\s*(g|grams?|ml)\b/i,
]

// The serving weight: in brackets, as in "1 oz (28g/about 1/4 cup)" or "(35 grams)", or right
// after "size". It's read from a line naming the size, serving lines ("Serving size", "Serv.
// size") before others such as a misread "aid size" or a "Family size" claim, and from the
// next line only when it starts with a bracket or a number, as a narrow label wraps it.
const servingBasis = (lines: string[]): LabelBasis | null => {
  const sized = [...lines.keys()].filter((index) => /\bsize\b/i.test(lines[index] ?? ''))
  const serving = (index: number) => /serv\w*\.?\s*size/i.test(lines[index] ?? '')
  const ordered = [...sized.filter(serving), ...sized.filter((index) => !serving(index))]
  for (const index of ordered) {
    const next = lines[index + 1] ?? ''
    // A bar or dash before it is the label's border, read as text.
    const text = /^[\s|:;'"\-–—]*[(\d]/.test(next)
      ? `${lines[index]} ${next}`
      : (lines[index] ?? '')
    for (const pattern of SERVING_WEIGHT) {
      const match = pattern.exec(text)
      if (!match) continue
      const size = toNumber(match[1] ?? '', false)
      if (size > 0) return { size, unit: match[2]?.toLowerCase() === 'ml' ? 'ml' : 'g' }
    }
  }
  return null
}

// The chosen column's value; null when a row with several columns doesn't have it.
const pick = (amounts: Amount[], column: number, columns: number): number | null => {
  if (amounts.length === 0) return null
  if (columns > 1 && amounts.length < columns) return null
  return amounts[columns > 1 ? column : 0]?.value ?? null
}

// A label written as a paragraph names nutrients mid-line ("0% DV), Protein 5g, Vit. D"). Its
// parts between commas, brackets, and bullets are read as rows, but only for one column and
// only with a gram unit, so a stray number after a name isn't taken.
const midLineGrams = (line: string, matches: (name: string) => boolean): number | null => {
  for (const part of line.split(/[,;•()]/).slice(1)) {
    const name = nameOf(part)
    if (!matches(name)) continue
    const first = amountsIn(part.slice(name.length), false)[0]
    if (first?.unit === 'g' && first.value !== null) return first.value
  }
  return null
}

// The first row for the nutrient that gives a value; a claim such as "Low fat" gives none. A
// nutrient's own row wins over a mid-line mention, such as a footnote's "Total Fat Less than
// 65g" read before the table.
const gramsRow = (
  lines: string[],
  matches: (name: string) => boolean,
  column: number,
  columns: number,
): number | null => {
  for (const line of lines) {
    const name = nameOf(line)
    if (!matches(name) || !/\d/.test(line)) continue
    const amounts = amountsIn(line.slice(name.length), false).filter(
      (amount) => amount.unit === '' || amount.unit === 'g',
    )
    const value = pick(amounts, column, columns)
    if (value !== null) return value
  }
  if (columns !== 1) return null
  for (const line of lines) {
    const value = midLineGrams(line, matches)
    if (value !== null) return value
  }
  return null
}

const energy = (lines: string[], column: number, columns: number): number | null => {
  let kj: number | null = null
  for (const line of lines) {
    const name = nameOf(line)
    if (!isEnergy(name) || !/\d/.test(line)) continue
    const lower = line.toLowerCase()
    const amounts = amountsIn(line.slice(name.length), true)
    const named = (units: string[]) => amounts.filter((amount) => units.includes(amount.unit))
    const bare = amounts.filter((amount) => amount.unit === '')
    const saysKcal = /kcal|calorie/.test(lower)
    const saysKj = /kj\b/.test(lower)
    const kcalAmounts =
      named(['kcal', 'cal']).length > 0 ? named(['kcal', 'cal']) : saysKcal && !saysKj ? bare : []
    const kcal = pick(kcalAmounts, column, columns)
    if (kcal !== null) return kcal
    const kjAmounts = named(['kj']).length > 0 ? named(['kj']) : saysKj && !saysKcal ? bare : []
    kj ??= pick(kjAmounts, column, columns)
  }
  return kj === null ? null : kj / KJ_PER_KCAL
}

// No nutrient weighs more than the serving, nor more than 100 g per 100 g or ml.
const gramsMaxFor = (basis: LabelBasis | null): number =>
  Math.min(basis?.size ?? MAX_GRAMS, MAX_GRAMS)

const kcalMaxFor = (basis: LabelBasis | null): number =>
  basis?.size === 100 ? MAX_KCAL_PER_100 : MAX_KCAL

const within = (value: number | null, max: number): number | null =>
  value !== null && Number.isFinite(value) && value >= 0 && value <= max ? value : null

const hundredths = (value: number | null): number | null =>
  value === null ? null : Math.round(value * 100) / 100

// A line holding only values ("1569kJ/373kcal", "15g 19%"), with no words of its own.
// Units may be words ("22 grams", "373 Calories"), and a "% DV" or "RI" tag may follow.
const isValueLine = (line: string): boolean =>
  /\d/.test(line) &&
  line
    .replace(/<?\s*\d+(?:[.,]\d+)?\s*(?:kcals?|kj|calories|cal|grams?|mcg|mg|ml|g|%)?/gi, '')
    .replace(/\b(?:dv|ri)\b/gi, '')
    .replace(/[\s.,;:()%*•|/\-–—]/g, '') === ''

// A name on its own line, with its values on the lines after it (as text recognition and Live
// Text can copy a table), becomes one row. Only value lines join, so a sentence such as "2000
// calories a day is used for…" never does.
const joinRows = (lines: string[]): string[] => {
  const rows: string[] = []
  // Whether the last row is a name still taking values from the lines that follow.
  let open = false
  for (const line of lines) {
    const last = rows.length - 1
    if (open && last >= 0 && isValueLine(line)) {
      rows[last] = `${rows[last]} ${line}`
      continue
    }
    rows.push(line)
    open = !/[\d<]/.test(line) && nameOf(line).trim() !== ''
  }
  return rows
}

// Live Text can copy a table's rows before its title. They're read only when the table after
// the title gives nothing and a serving size was read, from the lines as copied (not joined,
// so "High protein" and a "22g" under it never make a row), and only as a name followed by
// nothing but values with a gram amount, so a footnote's "Total Fat Less than 65g" isn't.
const rowsBeforeTitle = (lines: string[], matches: (name: string) => boolean): number | null => {
  for (const line of lines) {
    const name = nameOf(line)
    if (/less than|more than|at least|up to/.test(name)) continue
    if (!matches(name) || !isValueLine(line.slice(name.length))) continue
    const first = amountsIn(line.slice(name.length), false)[0]
    if (first?.unit === 'g' && first.value !== null) return first.value
  }
  return null
}

// A "Calories" line with no number, as Live Text can copy it: the number on the line before it
// when that line is the bare number or "Amount per serving" with it ("160" then "Calories"),
// or else the only lone number between it and "% Daily Value", when the values were copied as
// a column after the names. Several lone numbers, or no "% Daily Value" after, leave it empty.
const looseKcal = (lines: string[]): number | null => {
  const at = lines.findIndex((line) => isEnergy(nameOf(line)) && !/\d/.test(line))
  if (at < 0) return null
  const previous = /^(?:amount per serving:?\s+)?(\d{1,4})$/i.exec(lines[at - 1] ?? '')
  if (previous) return Number(previous[1])
  const end = lines.findIndex((line, index) => index > at && /daily value/i.test(line))
  if (end < 0) return null
  const lone = lines.slice(at + 1, end).filter((line) => /^\d{1,4}$/.test(line))
  return lone.length === 1 ? Number(lone[0]) : null
}

// Where the table starts, so a claim above it ("High protein 20g") isn't read as a row.
const TITLE = /nutrition facts|nutrition(al)? information|typical values/i
// Where a US panel's table ends: "Calories per gram: Fat 9 • Carbohydrate 4 • Protein 4",
// matched by its words even when misread ("per qram"), or by the 9, 4, 4 line itself.
const FOOTER = /calories\s*(?:per|\/)\s*\S*ram|\bfat\W*9\W+carbohydrate\W*4\W+protein\W*4/i
// A fat qualifier left at a line's end ("..., Trans" then "Fat 0g") belongs to the next line.
const FAT_QUALIFIER = /\b(trans|sat\.?|saturated|mono\w*|poly\w*)\s*$/i

const joinQualifiers = (lines: string[]): string[] =>
  lines.map((line, index) => {
    const qualifier = FAT_QUALIFIER.exec(lines[index - 1] ?? '')?.[1]
    return qualifier && /^fats?\b/i.test(line) ? `${qualifier} ${line}` : line
  })

// The table's lines, from its title or per-100 header to its footer, cut mid-line if the
// footer starts there.
const tableLines = (all: string[], from: number): string[] => {
  const lines: string[] = []
  for (const line of all.slice(from)) {
    const footer = FOOTER.exec(line)
    if (!footer) {
      lines.push(line)
      continue
    }
    const before = line.slice(0, footer.index).trim()
    if (before !== '') lines.push(before)
    break
  }
  return lines
}

export const parseNutritionLabel = (text: string): LabelReading => {
  const copied = joinQualifiers(
    text
      .split(/\r?\n/)
      .map((line) => fixDigits(line.trim()))
      .filter((line) => line !== ''),
  )
  const all = joinRows(copied)
  const header = per100Header(all)
  const title = all.findIndex((line) => TITLE.test(line))
  const starts = [header?.index ?? -1, title].filter((index) => index >= 0)
  const from = starts.length > 0 ? Math.min(...starts) : 0
  const lines = tableLines(all, from)
  const basis: LabelBasis | null = header ? { size: 100, unit: header.unit } : servingBasis(all)
  const copiedTitle = copied.findIndex((line) => TITLE.test(line))
  const beforeTitle = copiedTitle > 0 ? copied.slice(0, copiedTitle) : []
  const column = header?.column ?? 0
  const columns = header?.columns ?? 1

  const grams = (matches: (name: string) => boolean) =>
    hundredths(
      within(
        gramsRow(lines, matches, column, columns) ??
          (columns === 1 && basis !== null ? rowsBeforeTitle(beforeTitle, matches) : null),
        gramsMaxFor(basis),
      ),
    )
  const kcal = within(
    energy(lines, column, columns) ?? (columns === 1 ? looseKcal(lines) : null),
    kcalMaxFor(basis),
  )

  return {
    basis,
    kcal: kcal === null ? null : Math.round(kcal),
    proteinG: grams(isProtein),
    carbsG: grams(isCarbs),
    fatG: grams(isFat),
  }
}

// One reading from several of the same photo, read in different ways (decision 0039): a value
// they agree on, or that only one gives, is kept; one they disagree on is left empty, since
// at least one of them misread it. Readings that name different bases read different columns
// or misread one, so nothing is kept. Beside a per-100 basis, a reading that found none may
// have read the serving column, so it's ignored.
export const mergeReadings = (readings: readonly LabelReading[]): LabelReading => {
  const empty: LabelReading = { basis: null, kcal: null, proteinG: null, carbsG: null, fatG: null }
  const bases = readings.flatMap((reading) => (reading.basis ? [reading.basis] : []))
  const [basis = null] = bases
  if (bases.some((one) => one.size !== basis?.size || one.unit !== basis.unit)) return empty
  const trusted =
    basis?.size === 100 ? readings.filter((reading) => reading.basis !== null) : readings
  const agreed = (key: 'kcal' | 'proteinG' | 'carbsG' | 'fatG'): number | null => {
    const given = trusted.flatMap((reading) => (reading[key] === null ? [] : [reading[key]]))
    const [first] = given
    return first !== undefined && given.every((value) => value === first) ? first : null
  }
  // A reading that missed the serving couldn't check its values against it, so the merged
  // basis checks them again.
  const grams = (key: 'proteinG' | 'carbsG' | 'fatG') => within(agreed(key), gramsMaxFor(basis))
  return {
    basis,
    kcal: within(agreed('kcal'), kcalMaxFor(basis)),
    proteinG: grams('proteinG'),
    carbsG: grams('carbsG'),
    fatG: grams('fatG'),
  }
}
