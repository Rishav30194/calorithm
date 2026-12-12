import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { strings } from '@/strings'
import { CopyDayDialog } from './CopyDayDialog'
import { CopyDialog } from './CopyDialog'
import { RecipeDialog } from './RecipeDialog'
import { ToDialog } from './ToDialog'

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

describe('CopyDialog', () => {
  const renderCopy = (
    count: number | undefined,
    onCopy = vi.fn(async () => count ?? 0),
    problem: string | null = null,
  ) => {
    render(
      <CopyDialog
        into="lunch"
        date="2026-11-20"
        meal="lunch"
        onDateChange={vi.fn()}
        onMealChange={vi.fn()}
        count={count}
        problem={problem}
        locale="en-US"
        onCopy={onCopy}
        onClose={vi.fn()}
      />,
    )
    return onCopy
  }

  it('says how many entries it will copy, then copies them', async () => {
    const onCopy = renderCopy(3)
    expect(screen.getByText(text.copy.count('3', false))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: text.copy.copy }))

    expect(onCopy).toHaveBeenCalledWith({ date: '2026-11-20', meal: 'lunch' })
  })

  it('explains why the chosen day and meal can’t be copied, and disables Copy', () => {
    renderCopy(3, undefined, text.copy.sameMeal)
    expect(screen.getByText(text.copy.sameMeal)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
  })

  it('says so when the meal emptied before the copy ran', async () => {
    renderCopy(
      2,
      vi.fn(async () => 0),
    )

    await userEvent.click(screen.getByRole('button', { name: text.copy.copy }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.copy.none)
  })

  it('disables Copy when the meal is empty', () => {
    renderCopy(0)
    expect(screen.getByText(text.copy.none)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
  })
})

describe('ToDialog', () => {
  it('moves to the chosen day and meal', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn(async () => true)
    const onClose = vi.fn()
    render(
      <ToDialog
        action="move"
        count={3}
        date="2026-11-21"
        meal="breakfast"
        from={[{ date: '2026-11-21', meal: 'breakfast' }]}
        locale="en-GB"
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    )
    expect(screen.getByRole('dialog', { name: text.to.moveTitle('3', false) })).toBeInTheDocument()
    await user.clear(screen.getByLabelText(text.to.date))
    await user.type(screen.getByLabelText(text.to.date), '2026-11-22')
    await user.selectOptions(screen.getByLabelText(text.to.meal), 'dinner')
    await user.click(screen.getByRole('button', { name: text.to.move }))
    expect(onSubmit).toHaveBeenCalledWith({ date: '2026-11-22', meal: 'dinner' })
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps the dialog open and says why when an entry is gone', async () => {
    const user = userEvent.setup()
    render(
      <ToDialog
        action="copy"
        count={1}
        date="2026-11-21"
        meal="lunch"
        from={[{ date: '2026-11-21', meal: 'lunch' }]}
        locale="en-GB"
        onSubmit={vi.fn(async () => false)}
        onClose={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: text.to.copy }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.selectionChanged)
  })
})

describe('ToDialog moving in place', () => {
  it('refuses to move entries into the meal they’re all in', async () => {
    const user = userEvent.setup()
    render(
      <ToDialog
        action="move"
        count={2}
        date="2026-11-21"
        meal="breakfast"
        from={[
          { date: '2026-11-21', meal: 'breakfast' },
          { date: '2026-11-21', meal: 'breakfast' },
        ]}
        locale="en-GB"
        onSubmit={vi.fn(async () => true)}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: text.to.move })).toBeDisabled()
    expect(screen.getByText(text.to.alreadyThere)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(text.to.meal), 'lunch')
    expect(screen.getByRole('button', { name: text.to.move })).toBeEnabled()
  })
})

describe('RecipeDialog', () => {
  it('names the recipe and opens it once made', async () => {
    const user = userEvent.setup()
    const onMake = vi.fn(async () => ({ ok: true, recipeId: 'r9' }) as const)
    const onMade = vi.fn()
    render(<RecipeDialog onMake={onMake} onMade={onMade} onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(screen.getByLabelText(text.recipe.name)).toHaveAccessibleDescription(
      strings.recipes.errors.name,
    )
    expect(onMake).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(text.recipe.name), 'Morning oats')
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(onMake).toHaveBeenCalledWith({ name: 'Morning oats', servings: 1 })
    expect(onMade).toHaveBeenCalledWith('r9')
  })

  it('says when a food adds up past the servings limit', async () => {
    const user = userEvent.setup()
    render(
      <RecipeDialog
        onMake={vi.fn(async () => ({ ok: false, reason: 'too_large' }) as const)}
        onMade={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    await user.type(screen.getByLabelText(text.recipe.name), 'Big batch')
    await user.click(screen.getByRole('button', { name: text.recipe.make }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.recipe.tooLarge)
  })
})

describe('CopyDayDialog', () => {
  it('copies the chosen day, or says why it can’t', async () => {
    const user = userEvent.setup()
    const onCopy = vi.fn(async () => 4)
    const onClose = vi.fn()
    const { rerender } = render(
      <CopyDayDialog
        from="2026-11-20"
        into="2026-11-21"
        onFromChange={vi.fn()}
        count={4}
        problem={null}
        locale="en-GB"
        onCopy={onCopy}
        onClose={onClose}
      />,
    )
    expect(screen.getByText(text.copyDayCount('4', false))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: text.copy.copy }))
    expect(onCopy).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()

    rerender(
      <CopyDayDialog
        from="2026-11-21"
        into="2026-11-21"
        onFromChange={vi.fn()}
        count={4}
        problem={text.copyDaySame}
        locale="en-GB"
        onCopy={onCopy}
        onClose={onClose}
      />,
    )
    expect(screen.getByText(text.copyDaySame)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.copy.copy })).toBeDisabled()
  })
})
