import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { DeleteAccountResult } from '@/data/auth'
import { strings } from '@/strings'

import { DeleteAccountDialog } from './DeleteAccountDialog'
import { stubDialogs } from './testing'

const text = strings.deleteAccount

stubDialogs()

const setup = (result: DeleteAccountResult | Error = { ok: true }) => {
  const onDelete = vi.fn(async () => {
    if (result instanceof Error) throw result
    return result
  })
  const onClose = vi.fn()
  render(<DeleteAccountDialog email="someone@example.test" onDelete={onDelete} onClose={onClose} />)
  return { onDelete, onClose }
}

const confirmButton = () => screen.getByRole('button', { name: text.confirm })

describe('DeleteAccountDialog', () => {
  it('explains what is deleted and how to keep a copy', () => {
    setup()
    const dialog = screen.getByRole('dialog', { name: text.title })
    expect(dialog).toHaveTextContent(text.body)
    expect(dialog).toHaveTextContent(text.exportFirst)
  })

  it('needs the password before it can delete', async () => {
    const { onDelete } = setup()
    expect(confirmButton()).toBeDisabled()

    await userEvent.type(screen.getByLabelText(text.password), 'Synthetic-Pass-1')
    await userEvent.click(confirmButton())

    expect(onDelete).toHaveBeenCalledWith('someone@example.test', 'Synthetic-Pass-1')
  })

  it.each([
    ...(['invalid_credentials', 'rate_limited', 'network', 'not_recent', 'unknown'] as const).map(
      (failure): [string, DeleteAccountResult | Error, string] => [
        `a ${failure} failure`,
        { ok: false, failure },
        text.failures[failure],
      ],
    ),
    ['a thrown error', new Error('boom'), text.failures.unknown],
  ])('explains %s and stays open', async (_, result, message) => {
    if (result instanceof Error) vi.spyOn(console, 'error').mockImplementation(() => {})
    const { onClose } = setup(result)
    await userEvent.type(screen.getByLabelText(text.password), 'wrong')
    await userEvent.click(confirmButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText(text.password)).toHaveAttribute('aria-invalid', 'true')
    expect(onClose).not.toHaveBeenCalled()
    expect(confirmButton()).toBeEnabled()
  })

  it('keeps Cancel and Escape from closing it while the deletion runs', async () => {
    let finish: (result: DeleteAccountResult) => void = () => {}
    const onDelete = vi.fn(
      () =>
        new Promise<DeleteAccountResult>((resolve) => {
          finish = resolve
        }),
    )
    const onClose = vi.fn()
    render(
      <DeleteAccountDialog email="someone@example.test" onDelete={onDelete} onClose={onClose} />,
    )
    await userEvent.type(screen.getByLabelText(text.password), 'Synthetic-Pass-1')
    await userEvent.click(confirmButton())

    expect(screen.getByRole('button', { name: text.cancel })).toBeDisabled()
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(onClose).not.toHaveBeenCalled()

    finish({ ok: false, failure: 'network' })
    expect(await screen.findByRole('alert')).toHaveTextContent(text.failures.network)
    expect(screen.getByRole('button', { name: text.cancel })).toBeEnabled()
  })

  it('closes on Cancel without deleting', async () => {
    const { onDelete, onClose } = setup()
    await userEvent.click(screen.getByRole('button', { name: text.cancel }))
    expect(onClose).toHaveBeenCalled()
    expect(onDelete).not.toHaveBeenCalled()
  })
})
