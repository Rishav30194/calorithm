import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { type LabelReading, mergeReadings, parseNutritionLabel } from './label'

// Synthetic labels in each layout the parser reads; the values are made up.
const usPanel = `Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
Calories 230
% Daily Value*
Total Fat 8g 10%
Saturated Fat 1g 5%
Trans Fat 0g
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Includes 10g Added Sugars 20%
Protein 3g
* The % Daily Value tells you how much a nutrient in a serving of food contributes to a daily
diet. 2,000 calories a day is used for general nutrition advice.`

const euTable = `NUTRITION INFORMATION
Typical values Per 100g Per 30g serving
Energy 1569kJ/373kcal 471kJ/112kcal
Fat 6.8g 2.0g
of which saturates 1.2g 0.4g
Carbohydrate 62.1g 18.6g
of which sugars 4.5g 1.4g
Fibre 9.9g 3.0g
Protein 11.2g 3.4g
Salt 0.02g 0.01g`

const indianTable = `NUTRITIONAL INFORMATION (Approx.)
Per 100 g of product
Energy (kcal) 456
Protein (g) 7.2
Carbohydrate (g) 64.5
Total Sugars (g) 18.0
Added Sugars (g) 15.2
Total Fat (g) 18.9
Saturated Fat (g) 9.1
Trans Fat (g) 0.1
Sodium (mg) 380`

describe('parseNutritionLabel', () => {
  it('reads a US Nutrition Facts panel per serving, skipping % Daily Value and the footnote', () => {
    expect(parseNutritionLabel(usPanel)).toEqual({
      basis: { size: 55, unit: 'g' },
      kcal: 230,
      proteinG: 3,
      carbsG: 37,
      fatG: 8,
    })
  })

  it('reads an EU table from its per-100 g column, with kcal beside kJ', () => {
    expect(parseNutritionLabel(euTable)).toEqual({
      basis: { size: 100, unit: 'g' },
      kcal: 373,
      proteinG: 11.2,
      carbsG: 62.1,
      fatG: 6.8,
    })
  })

  it('reads an Indian FSSAI table with units in the row names', () => {
    expect(parseNutritionLabel(indianTable)).toEqual({
      basis: { size: 100, unit: 'g' },
      kcal: 456,
      proteinG: 7.2,
      carbsG: 64.5,
      fatG: 18.9,
    })
  })

  it('takes the per-100 column when the per-serving column comes first', () => {
    const label = `Nutrition information
Per serving (25 g) Per 100 g
Energy 100 kcal 400 kcal
Protein 2.5 g 10 g
Carbohydrate 15 g 60 g
Fat 3 g 12 g`
    expect(parseNutritionLabel(label)).toMatchObject({
      basis: { size: 100, unit: 'g' },
      kcal: 400,
      proteinG: 10,
      carbsG: 60,
      fatG: 12,
    })
  })

  it('finds the per-100 column however the other column is named', () => {
    const label = 'Per bar (45g) Per 100g\nEnergy 200kcal 444kcal\nFat 9g 20g\nProtein 5g 11.1g'
    expect(parseNutritionLabel(label)).toMatchObject({ kcal: 444, fatG: 20, proteinG: 11.1 })
  })

  it('reads a single-column label whose serving is 100 g as one column', () => {
    const label =
      'Serving size 100g\nCalories 250\nTotal Fat 8g 10%\nTotal Carbohydrate 37g 13%\nProtein 3g'
    expect(parseNutritionLabel(label)).toEqual({
      basis: { size: 100, unit: 'g' },
      kcal: 250,
      proteinG: 3,
      carbsG: 37,
      fatG: 8,
    })
  })

  it('reads a thousands point in a kJ value', () => {
    expect(parseNutritionLabel('Per 100g\nEnergy 1.569 kJ\nFat 6.8g')).toMatchObject({ kcal: 375 })
  })

  it('reads past a product claim that names a nutrient before the table', () => {
    const milk =
      'Low fat 1.5% milk\nPer 100ml\nEnergy 46kcal\nFat 1.5g\nProtein 3.4g\nCarbohydrate 4.8g'
    expect(parseNutritionLabel(milk)).toMatchObject({ fatG: 1.5, proteinG: 3.4 })
    const bar =
      'High protein 20g per bar\nNutrition information\nPer 100g\nEnergy 400kcal\nProtein 11g'
    expect(parseNutritionLabel(bar)).toMatchObject({ proteinG: 11 })
  })

  it('reads a row whose values text recognition put on the following lines', () => {
    const label = 'Per 100g\nEnergy\n1569kJ\n373kcal\nProtein\n11.2g\nFat 6.8g'
    expect(parseNutritionLabel(label)).toMatchObject({ kcal: 373, proteinG: 11.2, fatG: 6.8 })
  })

  it('leaves an O that isn’t a digit alone, as in 1oz', () => {
    expect(parseNutritionLabel('Serving size 1oz (28g)\nProtein 1O g').basis).toEqual({
      size: 28,
      unit: 'g',
    })
    expect(parseNutritionLabel('Serving size 1oz (28g)\nProtein 1O g').proteinG).toBe(10)
  })

  it('works out kcal from kJ when the label gives only kJ', () => {
    expect(parseNutritionLabel('Per 100g\nEnergy 2252 kJ\nProtein 6.3g')).toMatchObject({
      kcal: 538,
      proteinG: 6.3,
    })
  })

  it('reads kJ and kcal on separate rows', () => {
    const label = 'Per 100 g\nEnergy (kJ) 1046\nEnergy (kcal) 250\nFat 10 g'
    expect(parseNutritionLabel(label)).toMatchObject({ kcal: 250, fatG: 10 })
  })

  it('reads a drink per 100 ml', () => {
    expect(parseNutritionLabel('Nutrition per 100ml\nEnergy 42 kcal\nCarbohydrate 10.6 g')).toEqual(
      {
        basis: { size: 100, unit: 'ml' },
        kcal: 42,
        proteinG: null,
        carbsG: 10.6,
        fatG: null,
      },
    )
  })

  it('reads decimal commas and the usual text recognition slips', () => {
    const label =
      'Per 100 g\nEnergy 1O5 kcal\nProtein....... 2,5 g\nFat: 0,4g\nCarbohydrates 2O.1 g'
    expect(parseNutritionLabel(label)).toMatchObject({
      kcal: 105,
      proteinG: 2.5,
      fatG: 0.4,
      carbsG: 20.1,
    })
  })

  it('leaves a value it can’t read empty rather than guessing', () => {
    expect(parseNutritionLabel('Per 100 g\nProtein <0.5 g\nFat trace')).toEqual({
      basis: { size: 100, unit: 'g' },
      kcal: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    })
  })

  // Phase 13, round 2: misreads seen when reading real label photos, written as synthetic text.
  it('reads a serving weight followed by a slash, as in "(28g/about 1/4 cup)"', () => {
    const text = 'Nutrition Facts\nServing size 1oz (28g/about 1/4 cup)\nCalories 160\nProtein 5g'
    expect(parseNutritionLabel(text).basis).toEqual({ size: 28, unit: 'g' })
  })

  it('reads the serving weight beside "1 oz" read as "10z"', () => {
    const text = 'Nutrition Facts\nServing size 10z(28g/about % cup)\nCalories 170'
    expect(parseNutritionLabel(text).basis).toEqual({ size: 28, unit: 'g' })
  })

  it('reads a serving weight in grams spelled out', () => {
    const text = 'NUTRITION FACTS\nServing Size: 1 Rounded Scoop (35 grams)\nCALORIES 130'
    expect(parseNutritionLabel(text).basis).toEqual({ size: 35, unit: 'g' })
  })

  it('reads "Serv. size" and a garbled "Serving", and a weight on the next line', () => {
    expect(parseNutritionLabel('Serv. size: 1 oz\n(28g / about 1/4 cup),').basis).toEqual({
      size: 28,
      unit: 'g',
    })
    // Text recognition can read the label's border as a bar before the bracket.
    expect(
      parseNutritionLabel('| Serv. size: 1 oz all 25\n| (28g / about 1/4 cup), Nd').basis,
    ).toEqual({
      size: 28,
      unit: 'g',
    })
    expect(parseNutritionLabel('aid size 1 0z (28g/about 1/4 cup)').basis).toEqual({
      size: 28,
      unit: 'g',
    })
  })

  it('leaves a carbs value larger than the serving empty, as when "7g" reads as "70"', () => {
    const text = 'Nutrition Facts\nServing size 10z(28g/about % cup)\nTotal Carbohydrate 70 2%'
    expect(parseNutritionLabel(text).carbsG).toBeNull()
  })

  it('reads protein with its first letter lost', () => {
    const text = 'Nutrition Facts\nServing size 2 Tbsp (32g)\nrotein 8g'
    expect(parseNutritionLabel(text).proteinG).toBe(8)
  })

  it('reads a label written as a paragraph, taking a nutrient named mid-line', () => {
    const text = `Nutrition Facts
Servings: 27,
Serv. size: 1 oz
(28g / about 1/4 cup),
Calories 160,
Total Fat 14g (18% DV),
Sat. Fat 2.5g (13% DV), Trans
Fat 0g, Cholest. 0mg (0% DV),
Total Carb. 9g (3% DV),
Fiber <1g (3% DV), Total Sugars
1g (Incl. 0g Added Sugars,
0% DV), Protein 5g, Vit. D`
    expect(parseNutritionLabel(text)).toEqual({
      basis: { size: 28, unit: 'g' },
      kcal: 160,
      proteinG: 5,
      carbsG: 9,
      fatG: 14,
    })
  })

  // "Calories per gram: Fat 9 • Carbohydrate 4 • Protein 4" closes some US panels.
  it('takes a mid-line nutrient only with a gram unit, never from the calories-per-gram line', () => {
    const text = `Nutrition Facts
Serving Size: 1 Scoop (35 grams)
Calories 130
Calories per gram:
Fat 9 • Carbohydrate 4 • Protein 4`
    expect(parseNutritionLabel(text)).toMatchObject({ proteinG: null, carbsG: null, fatG: null })
  })

  it('never takes saturated fat written "Sat. Fat" as total fat', () => {
    const text = 'Nutrition Facts\nServing size (28g)\nSat. Fat 2.5g (13% DV)'
    expect(parseNutritionLabel(text).fatG).toBeNull()
  })

  it('reads the serving line after a packaging word such as "Family size"', () => {
    const text = 'FAMILY SIZE\nNutrition Facts\nServing size 1 bar (40g)\nCalories 200\nProtein 5g'
    expect(parseNutritionLabel(text).basis).toEqual({ size: 40, unit: 'g' })
  })

  it('never takes a bracketed nutrient on the next line as the serving weight', () => {
    const text = 'Nutrition Facts\nServ. size: 1 bar,\nTotal Fat (9g), Protein 20g'
    expect(parseNutritionLabel(text).basis).toBeNull()
  })

  it('never reads trans or saturated fat wrapped onto the next line as total fat', () => {
    const misread = 'Nutrition Facts\nServing size (28g)\nTotal Fot 14g,'
    expect(
      parseNutritionLabel(`${misread}\nSat. Fat 2.5g (13% DV), Trans\nFat 0g, Cholest. 0mg`).fatG,
    ).toBeNull()
    expect(parseNutritionLabel(`${misread}\nSaturated\nFat 2.5g 13%`).fatG).toBeNull()
  })

  it('ends the table at a misread calories-per-gram line, or the 9, 4, 4 line itself', () => {
    const top = 'Nutrition Facts\nServing size (35g)\nCalories 130'
    expect(
      parseNutritionLabel(`${top}\nCalories per qram:\nFat 9 • Carbohydrate 4 • Protein 4`),
    ).toMatchObject({ fatG: null, carbsG: null, proteinG: null })
    expect(parseNutritionLabel(`${top}\nFat 9 • Carbohydrate 4 • Protein 4`).fatG).toBeNull()
    expect(parseNutritionLabel(`${top}, Protein 5g. Calories per gram: Fat 9`).proteinG).toBe(5)
  })

  it('prefers a nutrient’s own row over an earlier mid-line mention', () => {
    const text =
      'Nutrition Facts\nCalories 2,000, Total Fat Less than 65g\nServing size (55g)\nTotal Fat 8g'
    expect(parseNutritionLabel(text).fatG).toBe(8)
  })

  // Layouts seen in Live Text's Copy All text, written as synthetic look-alikes.
  it('reads rows copied before the title, with an explicit gram unit', () => {
    const text = `% Daily Value**
Total Fat 2.5g
4%
Total Carbohydrate 6g
2%
Protein 22g
44%
NUTRITION FACTS
Serving Size:
1 Scoop (32 grams)
CALORIES
120`
    expect(parseNutritionLabel(text)).toEqual({
      basis: { size: 32, unit: 'g' },
      kcal: 120,
      proteinG: 22,
      carbsG: 6,
      fatG: 2.5,
    })
  })

  it('never joins a sentence onto a value row, as the daily-calories footnote', () => {
    const text =
      'Nutrition Facts\nServing size (32g)\nCALORIES\n120\n2000 calories a day is used for general nutrition advice.'
    expect(parseNutritionLabel(text).kcal).toBe(120)
  })

  it('reads a kcal value copied on the line before "Calories"', () => {
    const text =
      'Nutrition Facts\nServing size 1 oz (28g)\nAmount per serving\n150\nCalories\n\n% Daily Value*\nTotal Fat 9g'
    expect(parseNutritionLabel(text).kcal).toBe(150)
  })

  it('reads kcal from the only lone number when the values were copied as a column', () => {
    const text = `Nutrition Facts
Serving size
3/4 cup (170g)
Amount per serving
Calories
Total Fat 0g
Total Carbohydrate 8g
Protein 15g
Vitamin D 0mcg 0%
110
% Daily Value*
0%
3%
30%`
    expect(parseNutritionLabel(text)).toMatchObject({ kcal: 110, proteinG: 15 })
  })

  it('leaves kcal empty when several lone numbers could be it', () => {
    const text =
      'Nutrition Facts\nServing size (170g)\nCalories\nTotal Fat 0g\n110\n25\n% Daily Value*'
    expect(parseNutritionLabel(text).kcal).toBeNull()
  })

  // Review of the Live Text layouts: cases each rule must not misread.
  it('never takes a daily-value footnote before the title as a row', () => {
    const text =
      'Total Fat Less than 65g\nNutrition Facts\nServing size (300g)\nCalories 120\nTotal Fat <0.5g\nProtein 3g'
    expect(parseNutritionLabel(text).fatG).toBeNull()
  })

  it('reads rows before the title only once a serving size is read', () => {
    const text = 'Total Carbohydrate 300g\nNutrition Facts\nCalories 120\nTotal Carbohydrate <1g'
    expect(parseNutritionLabel(text).carbsG).toBeNull()
  })

  it('never reads a claim and a value on the next line before the title as a row', () => {
    const text =
      'High protein\n22g\nNutrition Facts\nServing size (300g)\nCalories 100\nProtein 2.5 mg'
    expect(parseNutritionLabel(text).proteinG).toBeNull()
  })

  it('joins value lines with whole-word units or a DV tag onto their row', () => {
    const top = 'Nutrition Facts\nServing size (300g)\nCalories 100'
    expect(parseNutritionLabel(`${top}\nProtein\n22 grams`).proteinG).toBe(22)
    expect(parseNutritionLabel(`${top}\nTotal Fat\n9g 12% DV`).fatG).toBe(9)
    expect(parseNutritionLabel('Typical values\nEnergy\n373 Calories\nProtein 2g').kcal).toBe(373)
  })

  it('never takes the servings per container as kcal', () => {
    const text =
      'Nutrition Facts\nServing Size 1 cup (240mL)\nServings Per Container 12\nCalories\nTotal Fat 2g'
    expect(parseNutritionLabel(text).kcal).toBeNull()
  })

  it('takes a lone number as kcal only between "Calories" and "% Daily Value"', () => {
    const text =
      'Nutrition Facts\nServing size (240g)\nCalories\nTotal Fat 1g\nbased on a\n2000\ncalorie diet'
    expect(parseNutritionLabel(text).kcal).toBeNull()
  })

  it('refuses per-100 g values no food can have, as a misread digit can make', () => {
    const label = 'Per 100 g\nEnergy 950 kcal\nProtein 120 g\nFat 59 g\nCarbohydrate 40 g'
    expect(parseNutritionLabel(label)).toMatchObject({ kcal: null, proteinG: null, fatG: 59 })
  })

  it('has no basis when the label names neither per 100 nor a serving weight', () => {
    expect(parseNutritionLabel('Protein 5 g').basis).toBeNull()
  })

  it('reads nothing from text that isn’t a label', () => {
    expect(parseNutritionLabel('Best before 12/2027. Store in a cool, dry place.')).toEqual({
      basis: null,
      kcal: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    })
  })

  const tenths = fc.integer({ min: 0, max: 300 }).map((n) => n / 10)
  const values = fc.record({
    kcal: fc.integer({ min: 0, max: 900 }),
    proteinG: tenths,
    carbsG: tenths,
    fatG: tenths,
  })
  type Values = { kcal: number; proteinG: number; carbsG: number; fatG: number }
  const layouts: Record<string, (v: Values) => string> = {
    eu: (v) =>
      `Typical values Per 100g\nEnergy ${Math.round(v.kcal * 4.184)}kJ/${v.kcal}kcal\nFat ${v.fatG}g\nof which saturates 0.1g\nCarbohydrate ${v.carbsG}g\nof which sugars 0.2g\nProtein ${v.proteinG}g`,
    india: (v) =>
      `Nutritional information per 100 g\nEnergy (kcal) ${v.kcal}\nProtein (g) ${v.proteinG}\nCarbohydrate (g) ${v.carbsG}\nTotal Sugars (g) 0.3\nTotal Fat (g) ${v.fatG}\nSaturated Fat (g) 0.1`,
    us: (v) =>
      `Nutrition Facts\nServing size 1 bar (40g)\nCalories ${v.kcal}\nTotal Fat ${v.fatG}g 5%\nSaturated Fat 0.1g 1%\nTotal Carbohydrate ${v.carbsG}g 9%\nTotal Sugars 0.2g\nProtein ${v.proteinG}g`,
    // Live Text's Copy All: the rows before the title, and kcal on its own line.
    liveTextRowsFirst: (v) =>
      `% Daily Value*\nTotal Fat ${v.fatG}g\n5%\nTotal Carbohydrate ${v.carbsG}g\n9%\nProtein ${v.proteinG}g\nNutrition Facts\nServing Size:\n1 bar (40 grams)\nCalories\n${v.kcal}`,
    // Live Text's Copy All: the values as a column after the names.
    liveTextColumn: (v) =>
      `Nutrition Facts\nServing size\n1 bar (40g)\nAmount per serving\nCalories\nTotal Fat ${v.fatG}g\nTotal Carbohydrate ${v.carbsG}g\nProtein ${v.proteinG}g\n${v.kcal}\n% Daily Value*\n5%\n9%`,
  }

  it('reads back any values written in each layout', () => {
    fc.assert(
      fc.property(fc.constantFrom(...Object.keys(layouts)), values, (layout, v) => {
        const render = layouts[layout]
        if (!render) throw new Error(`no layout ${layout}`)
        expect(parseNutritionLabel(render(v))).toMatchObject(v)
      }),
    )
  })

  it('never throws, and only returns values the food form accepts', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), (text) => {
        const reading = parseNutritionLabel(text)
        if (reading.kcal !== null) expect(Number.isInteger(reading.kcal)).toBe(true)
        for (const value of [reading.kcal, reading.proteinG, reading.carbsG, reading.fatG]) {
          if (value !== null) expect(value).toBeGreaterThanOrEqual(0)
        }
      }),
    )
  })
})

describe('mergeReadings', () => {
  const empty: LabelReading = { basis: null, kcal: null, proteinG: null, carbsG: null, fatG: null }
  const serving = { size: 28, unit: 'g' } as const

  it('keeps values the readings agree on, and a value only one reading has', () => {
    expect(
      mergeReadings([
        { basis: serving, kcal: 160, proteinG: 5, carbsG: null, fatG: 14 },
        { basis: serving, kcal: 160, proteinG: null, carbsG: 9, fatG: null },
      ]),
    ).toEqual({ basis: serving, kcal: 160, proteinG: 5, carbsG: 9, fatG: 14 })
  })

  it('leaves a value empty when the readings disagree, as a misread would', () => {
    expect(
      mergeReadings([
        { ...empty, kcal: 100, basis: serving },
        { ...empty, kcal: 10, basis: { size: 28, unit: 'ml' } },
      ]),
    ).toEqual(empty)
  })

  it('is empty for no readings, and the reading itself for one', () => {
    expect(mergeReadings([])).toEqual(empty)
    const one = { basis: serving, kcal: 1, proteinG: 2, carbsG: 3, fatG: 4 }
    expect(mergeReadings([one])).toEqual(one)
  })

  it('only returns values the readings agree on, from one basis, within the caps', () => {
    const value = fc.option(fc.integer({ min: 0, max: 2000 }))
    const reading = fc.record({
      basis: fc.option(
        fc.record({ size: fc.constantFrom(28, 100), unit: fc.constantFrom<'g' | 'ml'>('g', 'ml') }),
      ),
      kcal: value,
      proteinG: value,
      carbsG: value,
      fatG: value,
    })
    fc.assert(
      fc.property(fc.array(reading, { maxLength: 4 }), (readings) => {
        const merged = mergeReadings(readings)
        const bases = readings.flatMap((one) => (one.basis ? [one.basis] : []))
        const basesAgree = bases.every(
          (one) => one.size === bases[0]?.size && one.unit === bases[0]?.unit,
        )
        const gramsMax = Math.min(merged.basis?.size ?? 1000, 1000)
        for (const key of ['kcal', 'proteinG', 'carbsG', 'fatG'] as const) {
          const got = merged[key]
          if (got === null) continue
          expect(basesAgree).toBe(true)
          // Beside a per-100 basis, a reading with none is ignored.
          const per100 = bases.some((one) => one.size === 100)
          const trusted = readings.filter((one) => !per100 || one.basis !== null)
          expect(trusted.some((one) => one[key] === got)).toBe(true)
          expect(trusted.every((one) => one[key] === null || one[key] === got)).toBe(true)
          if (key !== 'kcal') expect(got).toBeLessThanOrEqual(gramsMax)
          if (key === 'kcal' && merged.basis?.size === 100) expect(got).toBeLessThanOrEqual(900)
        }
      }),
    )
  })
})

describe('mergeReadings and the serving cap', () => {
  // One reading missed the serving size, so its misread protein ("3g" as "39") passed; the
  // other read the 30 g serving, which no nutrient can exceed.
  it('refuses a merged nutrient larger than the merged serving', () => {
    const merged = mergeReadings([
      { basis: null, kcal: null, proteinG: 39, carbsG: 16, fatG: 8 },
      { basis: { size: 30, unit: 'g' }, kcal: 140, proteinG: null, carbsG: 16, fatG: null },
    ])
    expect(merged).toEqual({
      basis: { size: 30, unit: 'g' },
      kcal: 140,
      proteinG: null,
      carbsG: 16,
      fatG: 8,
    })
  })
})

describe('mergeReadings across bases', () => {
  const empty: LabelReading = { basis: null, kcal: null, proteinG: null, carbsG: null, fatG: null }

  it('returns nothing when the readings name different bases, as two columns read apart', () => {
    expect(
      mergeReadings([
        { ...empty, basis: { size: 100, unit: 'g' }, proteinG: 20 },
        { ...empty, basis: { size: 30, unit: 'g' }, carbsG: 9 },
      ]),
    ).toEqual(empty)
  })

  // Without the per-100 header, a reading may have taken the serving column instead.
  it('ignores a reading with no basis beside one per 100 g', () => {
    expect(
      mergeReadings([
        { ...empty, basis: { size: 100, unit: 'g' }, proteinG: 20 },
        { ...empty, carbsG: 9, kcal: 1600 },
      ]),
    ).toEqual({ ...empty, basis: { size: 100, unit: 'g' }, proteinG: 20 })
  })

  it('caps kcal per 100 g after merging, as one reading would', () => {
    expect(
      mergeReadings([
        { ...empty, basis: { size: 100, unit: 'g' }, kcal: 1600 },
        { ...empty, basis: { size: 100, unit: 'g' } },
      ]).kcal,
    ).toBeNull()
  })
})
