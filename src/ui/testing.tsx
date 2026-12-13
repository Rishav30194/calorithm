// Helpers shared by the screen tests: dialogs jsdom lacks, sign-out controls, and the shell.
import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterAll, beforeAll, vi } from 'vitest'

import type { SignOutControls, SignOutState } from '@/data/DataProvider'

import { Shell } from './Shell'

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
export const stubDialogs = () => {
  const { showModal, close } = HTMLDialogElement.prototype
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false
    }
  })
  afterAll(() => {
    HTMLDialogElement.prototype.showModal = showModal
    HTMLDialogElement.prototype.close = close
  })
}

// Built afresh for each call, so no test sees another's calls.
export const signOutControls = (
  state: SignOutState = { step: 'idle' },
  overrides: Partial<SignOutControls> = {},
): SignOutControls => ({
  state,
  start: vi.fn(async () => {}),
  confirm: vi.fn(),
  cancel: vi.fn(),
  unsentFile: vi.fn(() => ({ name: 'calorithm-unsent-changes-2026-11-20.json', contents: '{}' })),
  deleteAccount: vi.fn(async () => ({ ok: true as const })),
  ...overrides,
})

export type ShellProps = ComponentProps<typeof Shell>

// The signed-in shell with idle sign-out controls; a test passes only the props it checks.
export const shellElement = (props: Partial<ShellProps> = {}) => (
  <Shell email="seed.user@calorithm.test" signOut={signOutControls()} {...props} />
)

export const renderShell = (props: Partial<ShellProps> = {}) => render(shellElement(props))
