import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Units } from '@/data/profile'
import type { Nutrients } from '@/domain/nutrition'
import type { Portion } from '@/domain/portion'
import { strings } from '@/strings'

import { AmountFields, type Budget, budgetWithout } from './AmountFields'

const text = strings.log.amount
const oats = { kcal: 150, proteinG: 5, carbsG: 27, fatG: 2.5 }
const grams: Portion = { amount: 40, unit: 'g' }

// Phase 26 (decision 0050): one amount field, with the unit chosen beside it.
const renderFields = ({
  portion = grams,
  measured = true,
  servings = 2,
  units = 'metric',
  error,
  budget,
  perServing = oats,
}: {
  perServing?: Nutrients
  portion?: Portion | null
  measured?: boolean
  servings?: number
  units?: Units
  error?: string
  budget?: Budget | null
} = {}) => {
  const onChange = vi.fn()
  render(
    <AmountFields
      portion={portion}
      measured={measured}
      perServing={perServing}
      initialServings={servings}
      locale="en-US"
      units={units}
      error={error}
      budget={budget}
      onChange={onChange}
    />,
  )
  const unit = () => screen.getByRole('group', { name: text.unit })
  const choose = (name: string) => userEvent.click(within(unit()).getByRole('radio', { name }))
  const lastServings = () => onChange.mock.calls.at(-1)?.[0]
  return { onChange, unit, choose, lastServings }
}

describe('AmountFields', () => {
  // Phase 33 (decision 0080): − and + beside the amount, on a grid suited to the unit.
  it('steps a weighed amount by 10 g on the grid, and servings by halves', async () => {
    const { choose, lastServings } = renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.click(screen.getByRole('button', { name: text.more('10 g') }))
    expect(field).toHaveValue('90')
    // 90 g of 40 g servings.
    expect(lastServings()).toBe(2.25)
    await userEvent.clear(field)
    await userEvent.type(field, '37')
    await userEvent.click(screen.getByRole('button', { name: text.less('10 g') }))
    expect(field).toHaveValue('30')
    expect(lastServings()).toBe(0.75)

    await choose(text.servingsUnit)
    const servings = screen.getByLabelText(text.servings)
    expect(servings).toHaveValue('0.75')
    await userEvent.click(screen.getByRole('button', { name: text.moreServings }))
    expect(servings).toHaveValue('1')
    expect(lastServings()).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: text.lessServings }))
    expect(servings).toHaveValue('0.5')
  })

  // 2 servings of 40 g are 80 g, 2.82 oz; of 250 ml, 500 ml, 16.91 fl oz.
  it.each([
    ['oz', grams, '2.82', '3', '2.5'],
    ['fl oz', { amount: 250, unit: 'ml' }, '16.91', '17', '16.5'],
  ] satisfies [string, Portion, string, string, string][])(
    'steps %s by halves',
    async (unit, portion, start, up, down) => {
      renderFields({ units: 'imperial', portion })
      const field = screen.getByLabelText(text.amount(unit))
      expect(field).toHaveValue(start)
      await userEvent.click(screen.getByRole('button', { name: text.more(`0.5 ${unit}`) }))
      expect(field).toHaveValue(up)
      await userEvent.click(screen.getByRole('button', { name: text.less(`0.5 ${unit}`) }))
      expect(field).toHaveValue(down)
    },
  )

  it('stops − at one step, and + at the 1,000 servings an entry holds', async () => {
    // Light enough that 1,000 servings stays inside the entry's kcal and gram limits.
    const light = { kcal: 50, proteinG: 1, carbsG: null, fatG: null }
    renderFields({ portion: null, measured: false, servings: 0.5, perServing: light })
    const less = screen.getByRole('button', { name: text.lessServings })
    expect(less).toHaveAttribute('aria-disabled', 'true')
    const field = screen.getByLabelText(text.servings)
    await userEvent.clear(field)
    await userEvent.type(field, '999.7')
    const more = screen.getByRole('button', { name: text.moreServings })
    expect(more).not.toHaveAttribute('aria-disabled')
    await userEvent.click(more)
    expect(field).toHaveValue('1000')
    expect(more).toHaveAttribute('aria-disabled', 'true')
    expect(less).not.toHaveAttribute('aria-disabled')
  })

  it('stops + where the entry’s kcal would pass its limit', async () => {
    // 150 kcal a serving: 666.5 servings is 99,975 kcal, and 667 is past 100,000.
    renderFields({ portion: null, measured: false, servings: 666.5 })
    expect(screen.getByRole('button', { name: text.moreServings })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  // Review: in a serving over 2,000 ml, 10 ml is under the 0.01 servings an entry stores.
  it('steps only to amounts that log, in a large serving', async () => {
    renderFields({ portion: { amount: 2500, unit: 'ml' }, servings: 0.01 })
    const field = screen.getByLabelText(text.amount('ml'))
    expect(field).toHaveValue('25')
    const less = screen.getByRole('button', { name: text.less('10 ml') })
    await userEvent.click(less)
    // 20 ml is 0.008 servings, stored as 0.01; 10 ml would be stored as none.
    expect(field).toHaveValue('20')
    expect(less).toHaveAttribute('aria-disabled', 'true')
    await userEvent.clear(field)
    await userEvent.click(screen.getByRole('button', { name: text.more('10 ml') }))
    expect(field).toHaveValue('30')
  })

  it('leaves text that doesn’t read as an amount for you to fix', async () => {
    renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    await userEvent.type(field, '150.555')
    expect(screen.getByRole('button', { name: text.more('10 g') })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByRole('button', { name: text.less('10 g') })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('starts + at one step from an amount that doesn’t read as a number', async () => {
    const { lastServings } = renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    expect(screen.getByRole('button', { name: text.less('10 g') })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: text.more('10 g') }))
    expect(field).toHaveValue('10')
    expect(lastServings()).toBe(0.25)
  })

  // Only one field: the servings show when chosen.
  it.each([
    ['a weighed food in g', {}, 'g', '80', '40 g', ['servings', 'g', 'oz']],
    [
      'in oz with imperial units',
      { units: 'imperial' },
      'oz',
      '2.82',
      '1.41 oz',
      ['servings', 'g', 'oz'],
    ],
    [
      'a drink in ml',
      { portion: { amount: 250, unit: 'ml' }, servings: 1 },
      'ml',
      '250',
      '250 ml',
      ['servings', 'ml', 'fl oz'],
    ],
  ] satisfies [string, Parameters<typeof renderFields>[0], string, string, string, string[]][])(
    'starts %s, with its units to choose from',
    (_, props, unit, value, perServing, choices) => {
      const { unit: group } = renderFields(props)
      const field = screen.getByLabelText(text.amount(unit))
      expect(field).toHaveValue(value)
      expect(field).toHaveAccessibleDescription(text.perServing(perServing))
      const radios = within(group()).getAllByRole('radio')
      expect(radios.map((choice) => choice.getAttribute('value'))).toEqual(choices)
      expect(within(group()).getByRole('radio', { name: unit })).toBeChecked()
      expect(screen.queryByLabelText(text.servings)).toBeNull()
    },
  )

  it('starts a counted food in servings, as its row counts it', () => {
    const { unit } = renderFields({ measured: false })
    expect(screen.getByLabelText(text.servings)).toHaveValue('2')
    expect(within(unit()).getByRole('radio', { name: text.servingsUnit })).toBeChecked()
  })

  it('has servings alone, with no unit to choose, for a food without a weight', () => {
    renderFields({ portion: null, measured: false, servings: 1.5 })
    expect(screen.getByLabelText(text.servings)).toHaveValue('1.5')
    expect(screen.queryByRole('group', { name: text.unit })).toBeNull()
  })

  it('reports the servings an amount comes to, rounded to two decimals', async () => {
    const { lastServings } = renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    await userEvent.type(field, '60')
    expect(lastServings()).toBe(1.5)
    await userEvent.clear(field)
    await userEvent.type(field, '50')
    expect(lastServings()).toBe(1.25)
  })

  it('converts a typed amount itself between g and oz, keeping the servings', async () => {
    const { choose, lastServings } = renderFields({ units: 'imperial' })
    const ounces = screen.getByLabelText(text.amount('oz'))
    await userEvent.clear(ounces)
    await userEvent.type(ounces, '5')
    expect(lastServings()).toBe(3.54)
    await choose('g')
    // 5 oz is 141.7 g; from the rounded servings it would be 141.6 g.
    expect(screen.getByLabelText(text.amount('g'))).toHaveValue('141.7')
    expect(lastServings()).toBe(3.54)
  })

  it('shows the servings when servings are chosen, and the amount again after', async () => {
    const { choose, lastServings } = renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    await userEvent.type(field, '60')
    await choose(text.servingsUnit)
    expect(screen.getByLabelText(text.servings)).toHaveValue('1.5')
    expect(lastServings()).toBe(1.5)

    const servings = screen.getByLabelText(text.servings)
    await userEvent.clear(servings)
    await userEvent.type(servings, '3')
    await choose('oz')
    // 3 servings of 40 g are 120 g, 4.23 oz.
    expect(screen.getByLabelText(text.amount('oz'))).toHaveValue('4.23')
    expect(lastServings()).toBe(3)
  })

  it('keeps what was typed when it doesn’t read as an amount, and reports nothing', async () => {
    const { choose, lastServings } = renderFields()
    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    await userEvent.type(field, '0')
    expect(lastServings()).toBeNull()
    await choose('oz')
    expect(screen.getByLabelText(text.amount('oz'))).toHaveValue('0')
    expect(lastServings()).toBeNull()
  })

  // Out of range in one unit must not become a valid amount in another without retyping.
  it('reports nothing after a unit change while what was typed is out of range', async () => {
    const { choose, lastServings } = renderFields({ measured: false })
    const field = screen.getByLabelText(text.servings)
    await userEvent.clear(field)
    // Past the 1000 servings an entry takes; 1500 g would be 37.5 servings.
    await userEvent.type(field, '1500')
    expect(lastServings()).toBeNull()
    await choose('g')
    expect(screen.getByLabelText(text.amount('g'))).toHaveValue('1500')
    expect(lastServings()).toBeNull()
  })

  // Opening a recipe's entry to remove it shouldn't bring up the phone's keyboard.
  it.each([
    ['focuses the amount for a food with a weight', {}, text.amount('g'), true],
    ['leaves servings alone unfocused', { portion: null, measured: false }, text.servings, false],
  ] satisfies [string, Parameters<typeof renderFields>[0], string, boolean][])(
    '%s',
    (_, props, label, focused) => {
      renderFields(props)
      if (focused) expect(screen.getByLabelText(label)).toHaveFocus()
      else expect(screen.getByLabelText(label)).not.toHaveFocus()
    },
  )

  // Decision 0070: the unit choice's equal segments need a row of their own.
  // Phase 33 (decision 0080): the stepper's own layout, its hint over the field and its error
  // under it, then the unit choice on a row of its own (decision 0070).
  it('shows an error on the field, with the hint over it and the unit choice under both', () => {
    renderFields({ error: text.error })
    const field = screen.getByLabelText(text.amount('g'))
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(expect.stringContaining(text.error))
    const units = screen.getByRole('group', { name: text.unit })
    const hint = screen.getByText(text.perServing('40 g'))
    const error = screen.getByText(text.error)
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(hint, field)).toBe(true)
    expect(follows(field, error)).toBe(true)
    expect(follows(error, units)).toBe(true)
    expect(units.contains(field)).toBe(false)
  })

  it('previews kcal and protein for the amount, then carbs and fat', async () => {
    renderFields()
    const preview = screen.getByRole('status')
    // 2 servings: 300 kcal, 10 g protein, 54 g carbs, 5 g fat.
    expect(within(preview).getByText('300 kcal · 10 g protein')).toHaveClass('text-heading')
    expect(preview).toHaveTextContent('54 g carbs · 5 g fat')
    // Nothing about targets without them.
    expect(preview).not.toHaveTextContent(/left|over/)

    const field = screen.getByLabelText(text.amount('g'))
    await userEvent.clear(field)
    expect(screen.queryByRole('status')).toBeNull()
  })

  // The amount is 2 servings: 300 kcal and 10 g protein, against 2,000 kcal and 140 g.
  // Phase 30: protein past its target is met, never over (decision 0067), and up to 5% past
  // the kcal target reads as on target (decision 0066).
  it.each([
    [
      'what’s left',
      1200,
      80.4,
      strings.log.summary.kcalLeft('500 kcal'),
      text.proteinLeft('49.6 g'),
    ],
    [
      'kcal over, and protein met past it',
      1900,
      136,
      strings.log.summary.kcalOver('200 kcal'),
      text.proteinMet,
    ],
    [
      'kcal over, and protein met exactly at it',
      1900,
      130,
      strings.log.summary.kcalOver('200 kcal'),
      text.proteinMet,
    ],
    [
      'on target up to 5% past it',
      1750,
      80.4,
      strings.log.summary.onTarget,
      text.proteinLeft('49.6 g'),
    ],
  ])('previews %s after the amount', (_, kcal, proteinG, kcalText, proteinText) => {
    renderFields({ budget: { eaten: { kcal, proteinG }, targets: { kcal: 2000, proteinG: 140 } } })
    expect(screen.getByRole('status')).toHaveTextContent(text.leftAfter(kcalText, proteinText))
  })
})

describe('budgetWithout', () => {
  const budget: Budget = {
    eaten: { kcal: 1500, proteinG: 90.4 },
    targets: { kcal: 2000, proteinG: 140 },
  }

  it('takes an entry’s own amount off what’s eaten', () => {
    expect(budgetWithout(budget, { kcal: 300, proteinG: 10.2 })).toEqual({
      eaten: { kcal: 1200, proteinG: 90.4 - 10.2 },
      targets: budget.targets,
    })
  })

  // An entry no longer on the day, as after a sync removed it, isn't in the total either.
  it('leaves the budget as it is for an entry that isn’t on the day', () => {
    expect(budgetWithout(budget, undefined)).toBe(budget)
  })

  it('has no budget on a day without one', () => {
    expect(budgetWithout(null, { kcal: 300, proteinG: 10 })).toBeNull()
  })
})
