import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { type LabelReading, parseNutritionLabel } from './label'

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

const full = (
  basis: LabelReading['basis'],
  kcal: number | null,
  proteinG: number | null,
  carbsG: number | null,
  fatG: number | null,
): LabelReading => ({ basis, kcal, proteinG, carbsG, fatG })

const per100g = { size: 100, unit: 'g' } as const
const grams = (size: number) => ({ size, unit: 'g' }) as const

// Each row is one rule; rows that share a rule check it on different text. A row gives either
// the whole reading, or only the fields its rule is about.
type Row = { rule: string; text: string } & (
  | { reads: LabelReading }
  | { includes: Partial<LabelReading> }
)

const readings: Row[] = [
  {
    rule: 'reads a US Nutrition Facts panel per serving, skipping % Daily Value and the footnote',
    text: usPanel,
    reads: full(grams(55), 230, 3, 37, 8),
  },
  {
    rule: 'reads an EU table from its per-100 g column, with kcal beside kJ',
    text: euTable,
    reads: full(per100g, 373, 11.2, 62.1, 6.8),
  },
  {
    rule: 'reads an Indian FSSAI table with units in the row names',
    text: indianTable,
    reads: full(per100g, 456, 7.2, 64.5, 18.9),
  },
  {
    rule: 'takes the per-100 column when the per-serving column comes first',
    text: `Nutrition information
Per serving (25 g) Per 100 g
Energy 100 kcal 400 kcal
Protein 2.5 g 10 g
Carbohydrate 15 g 60 g
Fat 3 g 12 g`,
    includes: { basis: per100g, kcal: 400, proteinG: 10, carbsG: 60, fatG: 12 },
  },
  {
    rule: 'finds the per-100 column however the other column is named',
    text: 'Per bar (45g) Per 100g\nEnergy 200kcal 444kcal\nFat 9g 20g\nProtein 5g 11.1g',
    includes: { kcal: 444, fatG: 20, proteinG: 11.1 },
  },
  {
    rule: 'reads a single-column label whose serving is 100 g as one column',
    text: 'Serving size 100g\nCalories 250\nTotal Fat 8g 10%\nTotal Carbohydrate 37g 13%\nProtein 3g',
    reads: full(per100g, 250, 3, 37, 8),
  },
  {
    rule: 'reads a thousands point in a kJ value',
    text: 'Per 100g\nEnergy 1.569 kJ\nFat 6.8g',
    includes: { kcal: 375 },
  },
  {
    rule: 'reads past a product claim that names a nutrient before the table (fat)',
    text: 'Low fat 1.5% milk\nPer 100ml\nEnergy 46kcal\nFat 1.5g\nProtein 3.4g\nCarbohydrate 4.8g',
    includes: { fatG: 1.5, proteinG: 3.4 },
  },
  {
    rule: 'reads past a product claim that names a nutrient before the table (protein)',
    text: 'High protein 20g per bar\nNutrition information\nPer 100g\nEnergy 400kcal\nProtein 11g',
    includes: { proteinG: 11 },
  },
  {
    rule: 'reads a row whose values text recognition put on the following lines',
    text: 'Per 100g\nEnergy\n1569kJ\n373kcal\nProtein\n11.2g\nFat 6.8g',
    includes: { kcal: 373, proteinG: 11.2, fatG: 6.8 },
  },
  {
    rule: 'leaves an O that isn’t a digit alone, as in 1oz',
    text: 'Serving size 1oz (28g)\nProtein 1O g',
    includes: { basis: grams(28), proteinG: 10 },
  },
  {
    rule: 'works out kcal from kJ when the label gives only kJ',
    text: 'Per 100g\nEnergy 2252 kJ\nProtein 6.3g',
    includes: { kcal: 538, proteinG: 6.3 },
  },
  {
    rule: 'reads kJ and kcal on separate rows',
    text: 'Per 100 g\nEnergy (kJ) 1046\nEnergy (kcal) 250\nFat 10 g',
    includes: { kcal: 250, fatG: 10 },
  },
  {
    rule: 'reads a drink per 100 ml',
    text: 'Nutrition per 100ml\nEnergy 42 kcal\nCarbohydrate 10.6 g',
    reads: full({ size: 100, unit: 'ml' }, 42, null, 10.6, null),
  },
  {
    rule: 'reads decimal commas and the usual text recognition slips',
    text: 'Per 100 g\nEnergy 1O5 kcal\nProtein....... 2,5 g\nFat: 0,4g\nCarbohydrates 2O.1 g',
    includes: { kcal: 105, proteinG: 2.5, fatG: 0.4, carbsG: 20.1 },
  },
  {
    rule: 'leaves a value it can’t read empty rather than guessing',
    text: 'Per 100 g\nProtein <0.5 g\nFat trace',
    reads: full(per100g, null, null, null, null),
  },

  // Phase 13, round 2: misreads seen when reading real label photos, written as synthetic text.
  {
    rule: 'reads a serving weight followed by a slash, as in "(28g/about 1/4 cup)"',
    text: 'Nutrition Facts\nServing size 1oz (28g/about 1/4 cup)\nCalories 160\nProtein 5g',
    includes: { basis: grams(28) },
  },
  {
    rule: 'reads the serving weight beside "1 oz" read as "10z"',
    text: 'Nutrition Facts\nServing size 10z(28g/about % cup)\nCalories 170',
    includes: { basis: grams(28) },
  },
  {
    rule: 'reads a serving weight in grams spelled out',
    text: 'NUTRITION FACTS\nServing Size: 1 Rounded Scoop (35 grams)\nCALORIES 130',
    includes: { basis: grams(35) },
  },
  {
    rule: 'reads "Serv. size" with the weight on the next line',
    text: 'Serv. size: 1 oz\n(28g / about 1/4 cup),',
    includes: { basis: grams(28) },
  },
  {
    // Text recognition can read the label's border as a bar before the bracket.
    rule: 'reads "Serv. size" with the label’s border read as a bar',
    text: '| Serv. size: 1 oz all 25\n| (28g / about 1/4 cup), Nd',
    includes: { basis: grams(28) },
  },
  {
    rule: 'reads a garbled "Serving"',
    text: 'aid size 1 0z (28g/about 1/4 cup)',
    includes: { basis: grams(28) },
  },
  {
    rule: 'leaves a carbs value larger than the serving empty, as when "7g" reads as "70"',
    text: 'Nutrition Facts\nServing size 10z(28g/about % cup)\nTotal Carbohydrate 70 2%',
    includes: { carbsG: null },
  },
  {
    rule: 'reads protein with its first letter lost',
    text: 'Nutrition Facts\nServing size 2 Tbsp (32g)\nrotein 8g',
    includes: { proteinG: 8 },
  },
  {
    rule: 'reads a label written as a paragraph, taking a nutrient named mid-line',
    text: `Nutrition Facts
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
0% DV), Protein 5g, Vit. D`,
    reads: full(grams(28), 160, 5, 9, 14),
  },
  {
    // "Calories per gram: Fat 9 • Carbohydrate 4 • Protein 4" closes some US panels.
    rule: 'takes a mid-line nutrient only with a gram unit, never from the calories-per-gram line',
    text: `Nutrition Facts
Serving Size: 1 Scoop (35 grams)
Calories 130
Calories per gram:
Fat 9 • Carbohydrate 4 • Protein 4`,
    includes: { proteinG: null, carbsG: null, fatG: null },
  },
  {
    rule: 'never takes saturated fat written "Sat. Fat" as total fat',
    text: 'Nutrition Facts\nServing size (28g)\nSat. Fat 2.5g (13% DV)',
    includes: { fatG: null },
  },
  {
    rule: 'reads the serving line after a packaging word such as "Family size"',
    text: 'FAMILY SIZE\nNutrition Facts\nServing size 1 bar (40g)\nCalories 200\nProtein 5g',
    includes: { basis: grams(40) },
  },
  {
    rule: 'never takes a bracketed nutrient on the next line as the serving weight',
    text: 'Nutrition Facts\nServ. size: 1 bar,\nTotal Fat (9g), Protein 20g',
    includes: { basis: null },
  },
  {
    rule: 'never reads trans fat wrapped onto the next line as total fat',
    text: 'Nutrition Facts\nServing size (28g)\nTotal Fot 14g,\nSat. Fat 2.5g (13% DV), Trans\nFat 0g, Cholest. 0mg',
    includes: { fatG: null },
  },
  {
    rule: 'never reads saturated fat wrapped onto the next line as total fat',
    text: 'Nutrition Facts\nServing size (28g)\nTotal Fot 14g,\nSaturated\nFat 2.5g 13%',
    includes: { fatG: null },
  },
  {
    rule: 'ends the table at a misread calories-per-gram line',
    text: 'Nutrition Facts\nServing size (35g)\nCalories 130\nCalories per qram:\nFat 9 • Carbohydrate 4 • Protein 4',
    includes: { fatG: null, carbsG: null, proteinG: null },
  },
  {
    rule: 'ends the table at the 9, 4, 4 line itself',
    text: 'Nutrition Facts\nServing size (35g)\nCalories 130\nFat 9 • Carbohydrate 4 • Protein 4',
    includes: { fatG: null },
  },
  {
    rule: 'reads a nutrient before the calories-per-gram line on the same line',
    text: 'Nutrition Facts\nServing size (35g)\nCalories 130, Protein 5g. Calories per gram: Fat 9',
    includes: { proteinG: 5 },
  },
  {
    rule: 'prefers a nutrient’s own row over an earlier mid-line mention',
    text: 'Nutrition Facts\nCalories 2,000, Total Fat Less than 65g\nServing size (55g)\nTotal Fat 8g',
    includes: { fatG: 8 },
  },

  // Layouts seen in Live Text's Copy All text, written as synthetic look-alikes.
  {
    rule: 'reads rows copied before the title, with an explicit gram unit',
    text: `% Daily Value**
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
120`,
    reads: full(grams(32), 120, 22, 6, 2.5),
  },
  {
    rule: 'never joins a sentence onto a value row, as the daily-calories footnote',
    text: 'Nutrition Facts\nServing size (32g)\nCALORIES\n120\n2000 calories a day is used for general nutrition advice.',
    includes: { kcal: 120 },
  },
  {
    rule: 'reads a kcal value copied on the line before "Calories"',
    text: 'Nutrition Facts\nServing size 1 oz (28g)\nAmount per serving\n150\nCalories\n\n% Daily Value*\nTotal Fat 9g',
    includes: { kcal: 150 },
  },
  {
    rule: 'reads kcal from the only lone number when the values were copied as a column',
    text: `Nutrition Facts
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
30%`,
    includes: { kcal: 110, proteinG: 15 },
  },
  {
    rule: 'leaves kcal empty when several lone numbers could be it',
    text: 'Nutrition Facts\nServing size (170g)\nCalories\nTotal Fat 0g\n110\n25\n% Daily Value*',
    includes: { kcal: null },
  },

  // Review of the Live Text layouts: cases each rule must not misread.
  {
    rule: 'never takes a daily-value footnote before the title as a row',
    text: 'Total Fat Less than 65g\nNutrition Facts\nServing size (300g)\nCalories 120\nTotal Fat <0.5g\nProtein 3g',
    includes: { fatG: null },
  },
  {
    rule: 'reads rows before the title only once a serving size is read',
    text: 'Total Carbohydrate 300g\nNutrition Facts\nCalories 120\nTotal Carbohydrate <1g',
    includes: { carbsG: null },
  },
  {
    rule: 'never reads a claim and a value on the next line before the title as a row',
    text: 'High protein\n22g\nNutrition Facts\nServing size (300g)\nCalories 100\nProtein 2.5 mg',
    includes: { proteinG: null },
  },
  {
    rule: 'joins a value line with a whole-word unit onto its row (grams)',
    text: 'Nutrition Facts\nServing size (300g)\nCalories 100\nProtein\n22 grams',
    includes: { proteinG: 22 },
  },
  {
    rule: 'joins a value line with a DV tag onto its row',
    text: 'Nutrition Facts\nServing size (300g)\nCalories 100\nTotal Fat\n9g 12% DV',
    includes: { fatG: 9 },
  },
  {
    rule: 'joins a value line with a whole-word unit onto its row (Calories)',
    text: 'Typical values\nEnergy\n373 Calories\nProtein 2g',
    includes: { kcal: 373 },
  },
  {
    rule: 'never takes the servings per container as kcal',
    text: 'Nutrition Facts\nServing Size 1 cup (240mL)\nServings Per Container 12\nCalories\nTotal Fat 2g',
    includes: { kcal: null },
  },
  {
    rule: 'takes a lone number as kcal only between "Calories" and "% Daily Value"',
    text: 'Nutrition Facts\nServing size (240g)\nCalories\nTotal Fat 1g\nbased on a\n2000\ncalorie diet',
    includes: { kcal: null },
  },
  {
    rule: 'refuses per-100 g values no food can have, as a misread digit can make',
    text: 'Per 100 g\nEnergy 950 kcal\nProtein 120 g\nFat 59 g\nCarbohydrate 40 g',
    includes: { kcal: null, proteinG: null, fatG: 59 },
  },
  {
    rule: 'has no basis when the label names neither per 100 nor a serving weight',
    text: 'Protein 5 g',
    includes: { basis: null },
  },
  {
    rule: 'reads nothing from text that isn’t a label',
    text: 'Best before 12/2027. Store in a cool, dry place.',
    reads: full(null, null, null, null, null),
  },
]

describe('parseNutritionLabel', () => {
  it.each(readings)('$rule', (row) => {
    const reading = parseNutritionLabel(row.text)
    if ('reads' in row) {
      expect(reading).toEqual(row.reads)
    } else {
      const fields = Object.keys(row.includes) as (keyof LabelReading)[]
      expect(Object.fromEntries(fields.map((field) => [field, reading[field]]))).toEqual(
        row.includes,
      )
    }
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
