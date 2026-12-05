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

// A form that holds changes once its field isn't empty, and leaves for the foods list when
// saved, as the food editor does.
const Form = () => {
  const [name, setName] = useState('')
  const { allowLeave } = useLeaveGuard(name !== '')
  return (
    <>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button
        type="button"
        onClick={() => {
          window.location.hash = '#/log/foods'
          allowLeave()
        }}
      >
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
      foodScreens={(route) => (route.screen === 'food' ? <Form /> : <p>Foods list</p>)}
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

    expect(await screen.findByText('Foods list')).toBeInTheDocument()
    expect(dialog()).toBeNull()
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
