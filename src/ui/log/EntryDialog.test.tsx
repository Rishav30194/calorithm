import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { strings } from '@/strings'
import { EntryDialog } from './EntryDialog'
import { LogPicker } from './LogPicker'
import { chili, entry, oats, picks } from './testing'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const text = strings.log

describe('EntryDialog', () => {
  it('saves parsed servings, rejects bad ones, and removes', async () => {
    const onSave = vi.fn(async () => true)
    const onRemove = vi.fn(async () => {})
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={onRemove}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)
    expect(field).toHaveValue('2')

    await userEvent.clear(field)
    await userEvent.type(field, '0')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(strings.recipes.errors.itemServings)

    await userEvent.clear(field)
    await userEvent.type(field, '1,5')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(1.5)

    await userEvent.click(screen.getByRole('button', { name: text.entry.remove }))
    expect(onRemove).toHaveBeenCalled()
  })

  // Phase 14: 70 g of a 100 g serving is 0.7 servings.
  it('edits a weighed entry in grams or servings, with a preview', async () => {
    const onSave = vi.fn(async () => true)
    const chicken = entry({
      name: 'Chicken breast',
      servings: 1,
      serving: { size: 100, unit: 'g' },
      portion: { amount: 100, unit: 'g' },
      perServing: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 },
    })
    render(
      <EntryDialog
        entry={chicken}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const grams = screen.getByLabelText(text.amount.amount('g'))
    expect(grams).toHaveValue('100')
    expect(grams).toHaveAccessibleDescription(text.amount.perServing('100 g'))

    await userEvent.clear(grams)
    await userEvent.type(grams, '70')
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('116 kcal · 21.7 g protein')
    expect(status).toHaveTextContent('0 g carbs · 2.5 g fat')

    const unit = screen.getByRole('group', { name: text.amount.unit })
    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.servingsUnit }))
    const servings = screen.getByLabelText(text.amount.servings)
    expect(servings).toHaveValue('0.7')
    await userEvent.clear(servings)
    await userEvent.type(servings, '1.5')
    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.units.g }))
    expect(screen.getByLabelText(text.amount.amount('g'))).toHaveValue('150')

    await userEvent.clear(screen.getByLabelText(text.amount.amount('g')))
    await userEvent.type(screen.getByLabelText(text.amount.amount('g')), '70')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(0.7)
  })

  // Phase 26: what's left today after the amount; the budget comes without the entry's own.
  it('previews what’s left today after the amount typed', () => {
    // 2 servings: 300 kcal and 10 g protein, on a day with 1,200 kcal and 80 g without it.
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        budget={{ eaten: { kcal: 1200, proteinG: 80 }, targets: { kcal: 2000, proteinG: 140 } }}
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    // Unchanged, it leaves what's left now: 500 kcal and 50 g.
    expect(screen.getByRole('status')).toHaveTextContent(
      text.amount.leftAfter(
        strings.log.summary.kcalLeft('500 kcal'),
        text.amount.proteinLeft('50 g'),
      ),
    )
  })

  it('starts a counted entry in servings, as its row shows it', () => {
    render(
      <EntryDialog
        entry={entry({
          servings: 3,
          serving: { size: 1, unit: 'medium (118 g)' },
          portion: { amount: 118, unit: 'g' },
        })}
        locale="en-US"
        units="metric"
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByLabelText(text.amount.servings)).toHaveValue('3')
    expect(screen.getByRole('radio', { name: text.amount.units.g })).not.toBeChecked()
  })

  it('offers ml or fl oz for an entry measured by volume, never g or oz', async () => {
    const onSave = vi.fn(async () => true)
    const milk = entry({
      name: 'Milk',
      servings: 1,
      serving: { size: 100, unit: 'ml' },
      portion: { amount: 100, unit: 'ml' },
      perServing: { kcal: 64, proteinG: 3.3, carbsG: 4.8, fatG: 3.6 },
    })
    render(
      <EntryDialog
        entry={milk}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const unit = screen.getByRole('group', { name: text.amount.unit })
    expect(within(unit).getByRole('radio', { name: text.amount.units.ml })).toBeChecked()
    expect(within(unit).queryByRole('radio', { name: text.amount.units.g })).toBeNull()
    expect(within(unit).queryByRole('radio', { name: text.amount.units.oz })).toBeNull()

    await userEvent.click(within(unit).getByRole('radio', { name: text.amount.units['fl oz'] }))
    const floz = screen.getByLabelText(text.amount.amount(text.amount.units['fl oz']))
    expect(floz).toHaveValue('3.38')
    await userEvent.clear(floz)
    await userEvent.type(floz, '8')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    // 8 fl oz is 236.6 ml: the same servings as typing the ml.
    expect(onSave).toHaveBeenCalledWith(2.37)
  })

  // 200 servings of 27 g carbs is 5400 g; 400 is 10800 g, past the 10000 g an entry holds.
  it('refuses servings whose totals are past what an entry holds', async () => {
    const onSave = vi.fn(async () => true)
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)

    await userEvent.clear(field)
    await userEvent.type(field, '400')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(text.amount.tooLarge)

    await userEvent.clear(field)
    await userEvent.type(field, '200')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))
    expect(onSave).toHaveBeenCalledWith(200)
  })

  it('says an entry whose one serving is past the limits can only be removed', async () => {
    const onSave = vi.fn(async () => true)
    const huge = entry({ perServing: { kcal: 150_000, proteinG: 5, carbsG: 27, fatG: 2.5 } })
    render(
      <EntryDialog
        entry={huge}
        locale="en-US"
        units="metric"
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const field = screen.getByLabelText(text.entry.servings)

    await userEvent.clear(field)
    await userEvent.type(field, '0.5')
    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))

    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription(text.amount.cannotKeep)
  })

  it('refuses a one-tap recipe whose serving is past what an entry holds', async () => {
    const onPick = vi.fn(async () => true)
    render(
      <LogPicker
        onMealChange={vi.fn()}
        meal="breakfast"
        picks={picks}
        foods={[oats]}
        recipes={[
          { ...chili, perServing: { kcal: 150_000, proteinG: 1, carbsG: null, fatG: null } },
        ]}
        builtIn={undefined}
        locale="en-US"
        units="metric"
        onPick={onPick}
        onPickBuiltIn={vi.fn(async () => true)}
        onSearch={vi.fn()}
        onRetryBuiltIn={vi.fn()}
        onLookup={vi.fn()}
        onLogScanned={vi.fn(async () => true)}
        onLogNew={vi.fn(async () => true)}
        onLogPlate={vi.fn()}
        onQuickAdd={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    await userEvent.type(screen.getByLabelText(text.picker.search), 'Chili')
    await userEvent.click(screen.getByRole('button', { name: /^Chili/ }))

    expect(onPick).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(text.amount.tooLarge)
  })

  it('offers servings only for an entry without a weight', () => {
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByLabelText(/^Amount/)).toBeNull()
    expect(screen.queryByRole('group', { name: text.amount.unit })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('300 kcal · 10 g protein')
  })
})

describe('EntryDialog with a missing entry', () => {
  it('says the save failed instead of closing', async () => {
    const onClose = vi.fn()
    render(
      <EntryDialog
        entry={entry()}
        locale="en-US"
        units="metric"
        onSave={async () => false}
        onRemove={vi.fn()}
        onClose={onClose}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: text.entry.save }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.entry.failed)
    expect(onClose).not.toHaveBeenCalled()
  })
})
