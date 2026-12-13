import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SignOutState } from '@/data/DataProvider'
import type { ExportReminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { routeHref, settingsSections } from '../routes'
import { Shell } from '../Shell'
import { renderShell, signOutControls, stubDialogs } from '../testing'

stubDialogs()

// The shell with sign-out at the given step; the controls come back for checking calls.
const signingOut = (state: SignOutState) => {
  const signOut = signOutControls(state)
  renderShell({ signOut })
  return signOut
}

describe('Shell settings', () => {
  beforeEach(() => {
    window.location.hash = '#/settings/account'
  })

  it('lists the library, then every section in its group, with the email under Account', () => {
    window.location.hash = '#/settings'
    renderShell()
    const main = screen.getByRole('main')
    const sections = strings.settings.sections
    const library = strings.settings.library
    const groups = strings.settings.groups
    const links = (name: string) =>
      within(within(main).getByRole('region', { name }))
        .getAllByRole('link')
        .map((link) => link.textContent)
    // Phase 36 (decision 0087): Library, Your plan, App, and Account, in that order.
    expect(
      within(main)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([library.title, groups.plan, groups.app, groups.account])
    expect(links(library.title)).toEqual([
      `${library.foods.title}${library.foods.detail}`,
      `${library.recipes.title}${library.recipes.detail}`,
    ])
    // Without this device's copy of the profile, the rows keep their details.
    expect(links(groups.plan)).toEqual([
      `${sections.profile.title}${sections.profile.detail}`,
      `${sections.goal.title}${sections.goal.detail}`,
      `${sections.higherDays.title}${sections.higherDays.detail}`,
    ])
    expect(links(groups.app)).toEqual([
      `${sections.units.title}${sections.units.detail}`,
      `${sections.sync.title}${sections.sync.detail}`,
      `${sections.data.title}${sections.data.detail}`,
      `${sections.about.title} ${__APP_VERSION__}`,
    ])
    expect(links(groups.account)).toEqual([`${sections.account.title}seed.user@calorithm.test`])
    expect(within(main).getByRole('link', { name: /^Higher-calorie days/ })).toHaveAttribute(
      'href',
      '#/settings/higher-days',
    )
    // Phase 32 (decision 0078): Foods and Recipes go to their screens in the Settings tab.
    const group = within(main).getByRole('region', { name: library.title })
    expect(within(group).getByRole('link', { name: /^Foods/ })).toHaveAttribute(
      'href',
      '#/log/foods',
    )
    expect(within(group).getByRole('link', { name: /^Recipes/ })).toHaveAttribute(
      'href',
      '#/log/recipes',
    )
    // Phase 36 (decision 0089): About ends the App group, with the version as its value.
    expect(within(main).getByRole('link', { name: `About ${__APP_VERSION__}` })).toHaveAttribute(
      'href',
      '#/settings/about',
    )
    expect(screen.queryByRole('button', { name: strings.deleteAccount.open })).toBeNull()
    // Every section has a row in one of the groups, so a new section can't be left off.
    const hrefs = within(main)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
    for (const section of settingsSections) {
      expect(hrefs).toContain(routeHref({ tab: 'settings', screen: 'setting', section }))
    }
  })

  // Phase 36 (decision 0087): this device's copy of the profile gives each row its value.
  it('shows each plan setting and the unit as its row value, in place of its detail', () => {
    window.location.hash = '#/settings'
    renderShell({
      profile: {
        settings: {
          heightCm: 180,
          birthDate: '1990-04-12',
          sex: 'female',
          activityLevel: 'light',
          goalRateKgPerWeek: -0.5,
          proteinGPerKg: 1.8,
          calorieFloorKcal: 1200,
          calorieDays: { days: 96, extraKcal: 300 },
          targetWeightKg: 70,
        },
        unit: 'kg',
      },
    })
    const main = screen.getByRole('main')
    const sections = strings.settings.sections
    const link = (title: string) =>
      within(main).getByRole('link', { name: new RegExp(`^${title}`) })
    expect(link(sections.profile.title)).toHaveAccessibleName('Profile 180 cm, Light')
    expect(link(sections.goal.title)).toHaveAccessibleName('Goal and targets Lose 0.5 kg a week')
    expect(link(sections.higherDays.title)).toHaveAccessibleName('Higher-calorie days Sat and Sun')
    expect(link(sections.units.title)).toHaveAccessibleName('Units kg')
    expect(link(sections.sync.title)).toHaveTextContent(sections.sync.detail)
  })

  // Phase 37: the setup reopens from the top of Settings until the first check-in is saved.
  it('offers the setup first while it’s needed, and not otherwise', () => {
    window.location.hash = '#/settings'
    const { rerender } = renderShell({ setupNeeded: true })
    const links = screen.getAllByRole('link').filter((link) => !link.closest('nav'))
    expect(links[0]).toHaveTextContent(`${strings.setup.row.title}${strings.setup.row.detail}`)
    expect(links[0]).toHaveAttribute('href', '#/setup')

    rerender(<Shell email="seed.user@calorithm.test" signOut={signOutControls()} />)
    expect(
      screen.queryByRole('link', { name: new RegExp(strings.setup.row.title) }),
    ).not.toBeInTheDocument()
  })

  // Phase 36 (decision 0088): the signed-in app's row, with the live sync status, in Sync's place.
  it('draws Sync’s row from the signed-in app, in its place in the App group', () => {
    window.location.hash = '#/settings'
    renderShell({ syncRow: <li>Sync status row</li> })
    const group = within(screen.getByRole('main')).getByRole('region', {
      name: strings.settings.groups.app,
    })
    expect(
      within(group)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      `${strings.settings.sections.units.title}${strings.settings.sections.units.detail}`,
      'Sync status row',
      `${strings.settings.sections.data.title}${strings.settings.sections.data.detail}`,
      `${strings.settings.sections.about.title} ${__APP_VERSION__}`,
    ])
  })

  it('puts Delete account last, after sign-out', () => {
    renderShell()
    const buttons = within(screen.getByRole('main')).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual([
      strings.settings.signOut,
      strings.deleteAccount.open,
    ])
  })

  it.each<[string, SignOutState, string | null]>([
    ['idle', { step: 'idle' }, null],
    ['the last try failed, and says so', { step: 'failed' }, strings.settings.signOutFailed],
  ])('starts sign-out when %s', async (_, state, failure) => {
    const signOut = signingOut(state)

    if (failure === null) expect(screen.queryByRole('alert')).toBeNull()
    else expect(screen.getByRole('alert')).toHaveTextContent(failure)
    await userEvent.click(screen.getByRole('button', { name: strings.settings.signOut }))
    expect(signOut.start).toHaveBeenCalledOnce()
  })

  it('disables the button while syncing before sign-out', () => {
    signingOut({ step: 'syncing' })

    expect(screen.getByRole('button', { name: strings.settings.signingOut })).toBeDisabled()
  })
})

describe('Sign-out warning', () => {
  beforeEach(() => {
    window.location.hash = '#/settings/account'
  })

  it('says how many changes would be lost', () => {
    signingOut({ step: 'confirm', count: 2 })

    const dialog = screen.getByRole('dialog', { name: strings.signOutWarning.title })
    expect(dialog).toHaveTextContent(strings.signOutWarning.body('2', false))
  })

  it('signs out anyway or cancels', async () => {
    const signOut = signingOut({ step: 'confirm', count: 1 })

    await userEvent.click(screen.getByRole('button', { name: strings.signOutWarning.confirm }))
    expect(signOut.confirm).toHaveBeenCalledOnce()

    await userEvent.click(screen.getByRole('button', { name: strings.signOutWarning.cancel }))
    expect(signOut.cancel).toHaveBeenCalledOnce()
  })

  it('cancels when the dialog is dismissed with Escape', () => {
    const signOut = signingOut({ step: 'confirm', count: 1 })

    screen.getByRole('dialog').dispatchEvent(new Event('cancel'))

    expect(signOut.cancel).toHaveBeenCalledOnce()
  })

  it('downloads the unsent changes', () => {
    const createObjectURL = vi.fn(() => 'blob:unsent')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.isConnected).toBe(true)
    })
    const signOut = signingOut({ step: 'confirm', count: 1 })
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: strings.signOutWarning.export }))

    expect(signOut.unsentFile).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(40_000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:unsent')
    vi.useRealTimers()
    vi.unstubAllGlobals()
    click.mockRestore()
  })
})

// Decision 0085: the Settings list says when a backup is due.
describe('Your data row', () => {
  it.each<[string, ExportReminder | null | undefined, string]>([
    [
      'that it was never exported',
      { kind: 'never' },
      `${strings.settings.sections.data.title}${strings.exportReminder.rowNever}`,
    ],
    [
      'the last export, when it is too old',
      { kind: 'stale', lastExportDay: '2026-10-02' },
      strings.exportReminder.rowStale(longDate('2026-10-02', navigator.language)),
    ],
    [
      'export and import with no reminder',
      null,
      `${strings.settings.sections.data.title}${strings.settings.sections.data.detail}`,
    ],
    [
      'export and import while the reminder loads',
      undefined,
      `${strings.settings.sections.data.title}${strings.settings.sections.data.detail}`,
    ],
  ])('shows %s', (_, backupDue, text) => {
    window.location.hash = '#/settings'
    renderShell(backupDue === undefined ? {} : { backupDue })
    const row = within(screen.getByRole('main')).getByRole('link', {
      name: new RegExp(`^${strings.settings.sections.data.title}`),
    })
    expect(row).toHaveTextContent(text)
  })
})
