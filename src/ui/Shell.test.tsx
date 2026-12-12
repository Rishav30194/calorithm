import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SignOutControls, SignOutState } from '@/data/DataProvider'
import { strings } from '@/strings'

import { HeaderAction } from './kit/ScreenHeader'
import { Shell } from './Shell'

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
