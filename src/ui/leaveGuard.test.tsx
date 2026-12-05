import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { strings } from '@/strings'

import { useLeaveGuard } from './leaveGuard'
import { Shell } from './Shell'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const signOut = {
  state: { step: 'idle' as const },
  start: vi.fn(async () => {}),
  confirm: vi.fn(),
  cancel: vi.fn(),
  unsentFile: vi.fn(() => ({ name: 'unsent.json', contents: '{}' })),
  deleteAccount: vi.fn(async () => ({ ok: true as const })),
}

// A form that holds changes once its field isn't empty. Its save waits for the test to
// finish it, then leaves for the foods list when it succeeds, as the food editor does.
let finishSave: (saved: boolean) => void = () => {}
const Form = () => {
  const [name, setName] = useState('')
  const { guardSave } = useLeaveGuard(name !== '')
  return (
    <>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button
        type="button"
        onClick={() =>
          void guardSave(
            () =>
              new Promise<boolean>((resolve) => {
                finishSave = (saved) => {
                  if (saved) window.location.hash = '#/log/foods'
                  resolve(saved)
                }
              }),
          )
        }
      >
        Save
      </button>
    </>
  )
}

// A form that stays shown after a save, as a settings section does: what it saved becomes
// what it compares with.
const StayingForm = () => {
  const [name, setName] = useState('')
  const [saved, setSaved] = useState('')
  const { guardSave } = useLeaveGuard(name !== saved)
  const save = async () => {
    const typed = name
    const done = await guardSave(
      () =>
        new Promise<boolean>((resolve) => {
          finishSave = resolve
        }),
      { staysShown: true },
    )
    if (done) setSaved(typed)
  }
  return (
    <>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="button" onClick={() => void save()}>
        Save
      </button>
    </>
  )
}

const renderShell = () =>
  render(
    <Shell
      email="seed.user@calorithm.test"
      signOut={signOut}
      foodScreens={(route) =>
        route.screen === 'food' ? (
          <Form />
        ) : route.screen === 'recipe' ? (
          <StayingForm />
        ) : (
          <p>Foods list</p>
        )
      }
      weightScreen={<p>Weight screen</p>}
    />,
  )

const weightTab = () => screen.getByRole('link', { name: strings.tabs.weight })
const dialog = () => screen.queryByRole('dialog', { name: strings.leave.title })

describe('leaving a form', () => {
  beforeEach(() => {
    window.location.hash = '#/log/foods/new'
  })

  it('goes without asking when nothing changed', async () => {
    renderShell()

    await userEvent.click(weightTab())

    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('asks before following a link, and stays when told to', async () => {
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')

    await userEvent.click(weightTab())

    expect(dialog()).toBeInTheDocument()
    expect(window.location.hash).toBe('#/log/foods/new')
    await userEvent.click(screen.getByRole('button', { name: strings.leave.stay }))
    expect(dialog()).toBeNull()
    expect(screen.getByLabelText('Name')).toHaveValue('Oats')
  })

  it('follows the link once told to leave', async () => {
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    await userEvent.click(weightTab())

    await userEvent.click(screen.getByRole('button', { name: strings.leave.leave }))

    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/weight')
    expect(dialog()).toBeNull()
  })

  it('asks when the address changes some other way, such as browser back', async () => {
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')

    act(() => {
      window.location.hash = '#/weight'
    })

    await waitFor(() => expect(dialog()).toBeInTheDocument())
    // The form's own address is back, and the form kept what was typed.
    expect(window.location.hash).toBe('#/log/foods/new')
    expect(screen.getByLabelText('Name')).toHaveValue('Oats')
    await userEvent.click(screen.getByRole('button', { name: strings.leave.leave }))
    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
  })

  it('lets a save move on without asking', async () => {
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    act(() => finishSave(true))

    expect(await screen.findByText('Foods list')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('doesn’t ask while a save runs, and asks again after one fails', async () => {
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await act(async () => finishSave(false))
    await userEvent.click(weightTab())
    expect(dialog()).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.leave.stay }))

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await userEvent.click(weightTab())
    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('asks again about changes made after a save, on a form that stays shown', async () => {
    window.location.hash = '#/log/recipes/new'
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await act(async () => finishSave(true))
    await userEvent.type(screen.getByLabelText('Name'), ' bran')

    await userEvent.click(weightTab())
    expect(dialog()).toBeInTheDocument()
  })

  it('asks about changes typed while a save ran, on a form that stays shown', async () => {
    window.location.hash = '#/log/recipes/new'
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await userEvent.type(screen.getByLabelText('Name'), ' bran')
    await act(async () => finishSave(true))

    await userEvent.click(weightTab())
    expect(dialog()).toBeInTheDocument()
  })

  it('goes without asking once a form that stays shown has saved everything', async () => {
    window.location.hash = '#/log/recipes/new'
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await act(async () => finishSave(true))

    await userEvent.click(weightTab())
    expect(await screen.findByText('Weight screen')).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('leaves by going back after browser back, adding no history entry', async () => {
    window.location.hash = '#/log/foods'
    window.location.hash = '#/log/foods/new'
    renderShell()
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    const entries = window.history.length

    act(() => window.history.back())
    await waitFor(() => expect(dialog()).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: strings.leave.leave }))

    expect(await screen.findByText('Foods list')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/log/foods')
    expect(window.history.length).toBe(entries)
  })

  it('asks the browser before a reload only while the form holds changes', async () => {
    renderShell()
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true })
      fireEvent(window, event)
      return event.defaultPrevented
    }

    expect(unload()).toBe(false)
    await userEvent.type(screen.getByLabelText('Name'), 'Oats')
    expect(unload()).toBe(true)
  })
})
