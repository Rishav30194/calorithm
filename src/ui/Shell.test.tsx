import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SignOutControls, SignOutState } from '@/data/DataProvider'
import type { ExportReminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from './dates'
import { HeaderAction } from './kit/ScreenHeader'
import { routeHref, settingsSections } from './routes'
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

const controls = (state: SignOutState, overrides: Partial<SignOutControls> = {}) => ({
  state,
  start: vi.fn(async () => {}),
  confirm: vi.fn(),
  cancel: vi.fn(),
  unsentFile: vi.fn(() => ({ name: 'calorithm-unsent-changes-2026-11-20.json', contents: '{}' })),
  deleteAccount: vi.fn(async () => ({ ok: true as const })),
  ...overrides,
})

const renderShell = (signOut: SignOutControls) =>
  render(<Shell email="seed.user@calorithm.test" signOut={signOut} />)

describe('Shell settings', () => {
  beforeEach(() => {
    window.location.hash = '#/settings/account'
  })

  it('lists the library, then every section in its group, with the email under Account', () => {
    window.location.hash = '#/settings'
    renderShell(controls({ step: 'idle' }))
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
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        profile={{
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
        }}
      />,
    )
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

  // Phase 36 (decision 0088): the signed-in app's row, with the live sync status, in Sync's place.
  // Phase 37: the setup reopens from the top of Settings until the first check-in is saved.
  it('offers the setup first while it’s needed, and not otherwise', () => {
    window.location.hash = '#/settings'
    const { rerender } = render(
      <Shell email="seed.user@calorithm.test" signOut={controls({ step: 'idle' })} setupNeeded />,
    )
    const links = screen.getAllByRole('link').filter((link) => !link.closest('nav'))
    expect(links[0]).toHaveTextContent(`${strings.setup.row.title}${strings.setup.row.detail}`)
    expect(links[0]).toHaveAttribute('href', '#/setup')

    rerender(<Shell email="seed.user@calorithm.test" signOut={controls({ step: 'idle' })} />)
    expect(
      screen.queryByRole('link', { name: new RegExp(strings.setup.row.title) }),
    ).not.toBeInTheDocument()
  })

  it('draws Sync’s row from the signed-in app, in its place in the App group', () => {
    window.location.hash = '#/settings'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        syncRow={<li>Sync status row</li>}
      />,
    )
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

  // Phase 36 (decision 0089): About ends the App group, with the version as its value.
  it('ends the App group with About, showing the version', () => {
    window.location.hash = '#/settings'
    renderShell(controls({ step: 'idle' }))
    const group = within(screen.getByRole('main')).getByRole('region', {
      name: strings.settings.groups.app,
    })
    const rows = within(group).getAllByRole('link')
    expect(rows.at(-1)).toHaveAccessibleName(`About ${__APP_VERSION__}`)
    expect(rows.at(-1)).toHaveAttribute('href', '#/settings/about')
  })

  it('draws About itself: the version, each data source with its licence, and privacy', () => {
    window.location.hash = '#/settings/about'
    renderShell(controls({ step: 'idle' }))
    const main = screen.getByRole('main')
    const about = strings.about
    expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeVisible()
    expect(
      within(main)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([about.version, about.data.title, about.privacy.title])
    expect(within(main).getByRole('region', { name: about.version })).toHaveTextContent(
      about.versionLine(__APP_VERSION__),
    )

    const data = within(within(main).getByRole('region', { name: about.data.title }))
    const href = (name: string) => data.getByRole('link', { name }).getAttribute('href')
    expect(href('USDA FoodData Central')).toBe('https://fdc.nal.usda.gov/')
    expect(href('CC0 1.0 Universal')).toBe('https://creativecommons.org/publicdomain/zero/1.0/')
    expect(href('CoFID 2021')).toBe(
      'https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid',
    )
    expect(href('Open Government Licence v3.0')).toBe(
      'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    )
    expect(href('Open Food Facts')).toBe('https://world.openfoodfacts.org')
    expect(href('Open Database License')).toBe('https://opendatacommons.org/licenses/odbl/1-0/')
    // The licence's own attribution statement, word for word.
    expect(
      data.getByText(/^Contains public sector information licensed under the/),
    ).toHaveTextContent(
      'Contains public sector information licensed under the Open Government Licence v3.0.',
    )
    // Off-site links open in a new tab, as the Open Food Facts credit does.
    for (const link of data.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }

    const privacy = within(main).getByRole('region', { name: about.privacy.title })
    expect(
      within(privacy)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(about.privacy.facts)
    expect(privacy).toHaveTextContent(about.privacy.notPolicy)
  })

  it('draws each other section from the signed-in app', () => {
    window.location.hash = '#/settings/units'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        settings={(section) => <p>Section {section}</p>}
      />,
    )
    expect(screen.getByText('Section units')).toBeInTheDocument()
  })

  it('puts Delete account last, after sign-out', () => {
    renderShell(controls({ step: 'idle' }))
    const buttons = within(screen.getByRole('main')).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual([
      strings.settings.signOut,
      strings.deleteAccount.open,
    ])
  })

  it('starts sign-out', async () => {
    const signOut = controls({ step: 'idle' })
    renderShell(signOut)

    await userEvent.click(screen.getByRole('button', { name: strings.settings.signOut }))

    expect(signOut.start).toHaveBeenCalledOnce()
  })

  it('disables the button while syncing before sign-out', () => {
    renderShell(controls({ step: 'syncing' }))

    expect(screen.getByRole('button', { name: strings.settings.signingOut })).toBeDisabled()
  })

  it('shows a failed sign-out and lets you retry', async () => {
    const signOut = controls({ step: 'failed' })
    renderShell(signOut)

    expect(screen.getByRole('alert')).toHaveTextContent(strings.settings.signOutFailed)
    await userEvent.click(screen.getByRole('button', { name: strings.settings.signOut }))
    expect(signOut.start).toHaveBeenCalledOnce()
  })
})

describe('Sign-out warning', () => {
  beforeEach(() => {
    window.location.hash = '#/settings/account'
  })

  it('says how many changes would be lost', () => {
    renderShell(controls({ step: 'confirm', count: 2 }))

    const dialog = screen.getByRole('dialog', { name: strings.signOutWarning.title })
    expect(dialog).toHaveTextContent(strings.signOutWarning.body('2', false))
  })

  it('signs out anyway or cancels', async () => {
    const signOut = controls({ step: 'confirm', count: 1 })
    renderShell(signOut)

    await userEvent.click(screen.getByRole('button', { name: strings.signOutWarning.confirm }))
    expect(signOut.confirm).toHaveBeenCalledOnce()

    await userEvent.click(screen.getByRole('button', { name: strings.signOutWarning.cancel }))
    expect(signOut.cancel).toHaveBeenCalledOnce()
  })

  it('cancels when the dialog is dismissed with Escape', () => {
    const signOut = controls({ step: 'confirm', count: 1 })
    renderShell(signOut)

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
    const signOut = controls({ step: 'confirm', count: 1 })
    renderShell(signOut)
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

describe('Shell header', () => {
  const header = (hash: string) => {
    window.location.hash = hash
    renderShell(controls({ step: 'idle' }))
    return screen.getByRole('banner')
  }
  const id = 'a0000000-0000-4000-8000-000000000001'

  it.each([
    ['#/log', strings.tabs.log],
    ['#/weight', strings.tabs.weight],
    ['#/plan', strings.tabs.plan],
    ['#/progress', strings.tabs.progress],
    ['#/settings', strings.tabs.settings],
  ])('names the tab %s with no back control', (hash, title) => {
    const banner = header(hash)
    expect(within(banner).getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(within(banner).queryByRole('link')).toBeNull()
  })

  it.each([
    ['#/log/foods', strings.foods.title, strings.foods.back, '#/settings', strings.foods.add],
    [
      '#/log/recipes',
      strings.recipes.title,
      strings.recipes.back,
      '#/settings',
      strings.recipes.add,
    ],
    [
      '#/log/foods/new',
      strings.foods.editor.newTitle,
      strings.foods.editor.back,
      '#/log/foods',
      null,
    ],
    [
      `#/log/foods/${id}`,
      strings.foods.editor.editTitle,
      strings.foods.editor.back,
      '#/log/foods',
      null,
    ],
    [
      '#/log/recipes/new',
      strings.recipes.editor.newTitle,
      strings.recipes.editor.back,
      '#/log/recipes',
      null,
    ],
    [
      `#/log/recipes/${id}`,
      strings.recipes.editor.editTitle,
      strings.recipes.editor.back,
      '#/log/recipes',
      null,
    ],
    [
      '#/settings/goal',
      strings.settings.sections.goal.title,
      strings.settings.back,
      '#/settings',
      null,
    ],
    [
      '#/settings/account',
      strings.settings.sections.account.title,
      strings.settings.back,
      '#/settings',
      null,
    ],
  ])('names %s and links back', (hash, title, back, backHref, action) => {
    const banner = header(hash)
    expect(within(banner).getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(within(banner).getByRole('link', { name: back })).toHaveAttribute('href', backHref)
    if (action) expect(within(banner).getByRole('link', { name: action })).toBeInTheDocument()
  })

  // Phase 25: the log screen puts its day menu into the header's action slot.
  it.each(['#/log', '#/log/day/2026-11-20'])('gives the log at %s a header slot', (hash) => {
    window.location.hash = hash
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        logScreen={() => (
          <HeaderAction>
            <button type="button">Day options</button>
          </HeaderAction>
        )}
      />,
    )
    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Day options' }),
    ).toBeInTheDocument()
  })

  // Phase 34 (decision 0081): the weight screen's + opens its own sheet.
  it('gives the weight screen a header slot', () => {
    window.location.hash = '#/weight'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        weightScreen={
          <HeaderAction>
            <button type="button">Weigh in</button>
          </HeaderAction>
        }
      />,
    )
    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Weigh in' }),
    ).toBeInTheDocument()
  })

  // Phase 32 (decision 0078): the food screens belong to Settings.
  it.each(['#/log/foods', '#/log/recipes/new'])(
    'marks Settings as the current tab at %s',
    (hash) => {
      header(hash)
      const nav = screen.getByRole('navigation', { name: strings.navigation })
      expect(within(nav).getByRole('link', { name: strings.tabs.settings })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(within(nav).getByRole('link', { name: strings.tabs.log })).not.toHaveAttribute(
        'aria-current',
      )
    },
  )

  // Phase 37 (decision 0090): the setup is a full screen with its own header and no tab bar.
  it('draws the setup alone, without the header or the tab bar', () => {
    window.location.hash = '#/setup'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        setupScreen={<h1>Setup</h1>}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Setup' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })

  it('names each tab by its label alone', () => {
    header('#/log')
    const nav = screen.getByRole('navigation', { name: strings.navigation })
    for (const name of Object.values(strings.tabs)) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument()
    }
    expect(within(nav).getByRole('link', { name: strings.tabs.log })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})

// Decision 0085: the Settings list says when a backup is due.
describe('Your data row', () => {
  const dataRow = (backupDue?: ExportReminder | null) => {
    window.location.hash = '#/settings'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        {...(backupDue !== undefined && { backupDue })}
      />,
    )
    return within(screen.getByRole('main')).getByRole('link', {
      name: new RegExp(`^${strings.settings.sections.data.title}`),
    })
  }

  it('says it was never exported', () => {
    expect(dataRow({ kind: 'never' })).toHaveTextContent(
      `${strings.settings.sections.data.title}${strings.exportReminder.rowNever}`,
    )
  })

  it('names the last export when it is too old', () => {
    expect(dataRow({ kind: 'stale', lastExportDay: '2026-10-02' })).toHaveTextContent(
      strings.exportReminder.rowStale(longDate('2026-10-02', navigator.language)),
    )
  })

  it.each([null, undefined])('says export and import when the reminder is %s', (due) => {
    expect(dataRow(due)).toHaveTextContent(
      `${strings.settings.sections.data.title}${strings.settings.sections.data.detail}`,
    )
  })
})

// Phase 35 (decision 0083): a due check-in badges the Plan tab, by a dot and by its name.
describe('Plan tab badge', () => {
  const nav = (checkinDue?: boolean) => {
    window.location.hash = '#/log'
    render(
      <Shell
        email="seed.user@calorithm.test"
        signOut={controls({ step: 'idle' })}
        {...(checkinDue !== undefined && { checkinDue })}
      />,
    )
    return screen.getByRole('navigation', { name: strings.navigation })
  }

  it('names the tab as due and shows a dot while a check-in is due', () => {
    const tab = within(nav(true)).getByRole('link', {
      name: strings.planDue(strings.tabs.plan),
    })
    expect(tab).toHaveAttribute('href', '#/plan')
    expect(tab.querySelector('[data-badge="due"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-badge]')).toHaveLength(1)
  })

  it.each([false, undefined])('shows no badge when due is %s', (due) => {
    const tab = within(nav(due)).getByRole('link', { name: strings.tabs.plan })
    expect(tab.querySelector('[data-badge]')).toBeNull()
  })

  it('opens Plan from the check-in’s old address and replaces it', () => {
    window.history.replaceState(null, '', '/#/log')
    window.history.pushState(null, '', '/#/checkin')
    const length = window.history.length
    renderShell(controls({ step: 'idle' }))
    expect(window.location.hash).toBe('#/plan')
    expect(window.history.length).toBe(length)
    const banner = screen.getByRole('banner')
    expect(
      within(banner).getByRole('heading', { level: 1, name: strings.tabs.plan }),
    ).toBeInTheDocument()
  })

  it('replaces the old address when a link opens it', () => {
    window.location.hash = '#/log'
    renderShell(controls({ step: 'idle' }))
    window.history.pushState(null, '', '/#/checkin')
    fireEvent(window, new HashChangeEvent('hashchange'))
    expect(window.location.hash).toBe('#/plan')
    expect(
      within(screen.getByRole('banner')).getByRole('heading', {
        level: 1,
        name: strings.tabs.plan,
      }),
    ).toBeInTheDocument()
  })
})
