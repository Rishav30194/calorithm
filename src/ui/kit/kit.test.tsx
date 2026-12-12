import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { BadgeDot } from './BadgeDot'
import { Button, ButtonLink, TileButton } from './Button'
import { Card, CardHeader } from './Card'
import { ChipGroup } from './ChipGroup'
import { Choice, ChoiceGroup } from './ChoiceGroup'
import { Disclosure, DisclosureRow } from './Disclosure'
import { EmptyState } from './EmptyState'
import { FormActions } from './FormActions'
import { IconButton, IconLink } from './IconButton'
import { ChevronRightIcon, PlusIcon, ZapIcon } from './icons'
import { InfoRow, LinkRow, ListRow } from './ListRow'
import { Menu, MenuButton, MenuLink } from './Menu'
import { meterBar, ProgressBar } from './ProgressBar'
import { HeaderAction, HeaderSlotProvider, ScreenHeader } from './ScreenHeader'
import { SearchField } from './SearchField'
import { SectionHeader } from './SectionHeader'
import { SegmentedControl } from './SegmentedControl'
import { SelectField } from './SelectField'
import { Sheet, SheetBack } from './Sheet'
import { SKELETON_DELAY_MS, Skeleton, type SkeletonLayout } from './Skeleton'
import { MacroSwatch, SplitBar } from './SplitBar'
import { Stat } from './Stat'
import { Stepper } from './Stepper'
import { SwitchRow } from './SwitchRow'
import { TextField } from './TextField'
import { TOAST_MS, ToastProvider, useToast } from './Toast'

// jsdom lays nothing out, so a 44-pixel target is checked through the class that sets it.
const hasTarget = (element: HTMLElement) =>
  expect(element.className).toMatch(/\b(min-h-11|min-h-14|size-11)\b/)

describe('Button', () => {
  it('is a named, 44-pixel button that reports clicks', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    hasTarget(button)
    expect(button).toHaveAttribute('type', 'button')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('submits a form when asked to', () => {
    render(<Button type="submit">Show</Button>)
    expect(screen.getByRole('button', { name: 'Show' })).toHaveAttribute('type', 'submit')
  })

  it('ignores clicks while disabled', async () => {
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} disabled>
        Save
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it.each([
    ['primary', /\bbg-accent\b/],
    ['secondary', /\bborder-control\b/],
    ['quiet', /^(?!.*\b(bg-accent|border)\b)/],
    ['danger', /\bbg-danger\b.*\btext-accent-text\b/],
  ] as const)('draws the %s variant from the tokens', (variant, pattern) => {
    render(<Button variant={variant}>Go</Button>)
    expect(screen.getByRole('button', { name: 'Go' }).className).toMatch(pattern)
  })

  it('colors the text by tone', () => {
    render(
      <>
        <Button tone="danger">Remove</Button>
        <Button variant="quiet" tone="accent">
          Change
        </Button>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveClass('text-danger')
    expect(screen.getByRole('button', { name: 'Change' })).toHaveClass('text-accent')
  })

  it('takes a label that names it beyond its visible text', () => {
    render(<Button aria-label="Add to Lunch">Add</Button>)
    expect(screen.getByRole('button', { name: 'Add to Lunch' })).toHaveTextContent('Add')
  })

  it('keeps layout classes it is given', () => {
    render(<Button className="flex-1 self-start">Cancel</Button>)
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('flex-1', 'self-start')
  })
})

describe('ButtonLink', () => {
  it('is a link that looks like a button', () => {
    render(<ButtonLink href="#/log/foods">Foods</ButtonLink>)
    const link = screen.getByRole('link', { name: 'Foods' })
    expect(link).toHaveAttribute('href', '#/log/foods')
    hasTarget(link)
  })

  // Phase 32: the log's Today (decision 0074).
  it('draws a pill fully rounded and keeps its 44-pixel target', () => {
    render(
      <ButtonLink href="#/log" pill compact tone="accent">
        Today
      </ButtonLink>,
    )
    const link = screen.getByRole('link', { name: 'Today' })
    expect(link).toHaveClass('rounded-full')
    expect(link).not.toHaveClass('rounded-control')
    hasTarget(link)
  })
})

describe('IconButton', () => {
  // Phase 32: the meal's +, a filled accent tint with no outline (decision 0076).
  it('draws a tonal button on the accent tint, in the accent, without an outline', () => {
    render(
      <IconButton label="Add to Lunch" onClick={vi.fn()} look="tonal">
        <PlusIcon />
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Add to Lunch' })
    expect(button).toHaveClass('bg-accent-tint', 'text-accent')
    expect(button).not.toHaveClass('border')
    hasTarget(button)
  })

  it('is outlined by default', () => {
    render(
      <IconButton label="Add Oats to the plate" onClick={vi.fn()}>
        <PlusIcon />
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Add Oats to the plate' })
    expect(button).toHaveClass('border', 'border-control')
    expect(button).not.toHaveClass('bg-accent-tint')
  })

  it('is named by its label, not by its icon', async () => {
    const onClick = vi.fn()
    render(
      <IconButton label="Add Oats to the plate" onClick={onClick}>
        <PlusIcon />
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Add Oats to the plate' })
    hasTarget(button)
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  // Phase 31: off but focusable, for a stepper's button at its end (decision 0073).
  it('stays focusable when disabled with keepFocus, and ignores taps', async () => {
    const onClick = vi.fn()
    render(
      <IconButton label="Fewer servings" onClick={onClick} disabled keepFocus>
        <PlusIcon />
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Fewer servings' })
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    button.focus()
    expect(button).toHaveFocus()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('IconLink', () => {
  it('is a link named by its label, not by its icon', () => {
    render(
      <IconLink label="Next day" href="#/log/day/2026-11-22">
        <ChevronRightIcon />
      </IconLink>,
    )
    const link = screen.getByRole('link', { name: 'Next day' })
    expect(link).toHaveAttribute('href', '#/log/day/2026-11-22')
    hasTarget(link)
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

// Decision 0048: a disclosure, not an ARIA menu.
describe('Menu', () => {
  // Phase 32: a meal's … beside its tonal + stays neutral, so the + is the one action in teal
  // (decision 0076).
  it('draws its button in the accent, or muted when neutral', () => {
    render(
      <>
        <Menu label="Day options">
          <MenuButton onClick={vi.fn()}>Select</MenuButton>
        </Menu>
        <Menu label="Lunch options" tone="neutral">
          <MenuButton onClick={vi.fn()}>Copy from</MenuButton>
        </Menu>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Day options' })).toHaveClass('text-accent')
    const neutral = screen.getByRole('button', { name: 'Lunch options' })
    expect(neutral).toHaveClass('text-muted')
    expect(neutral).not.toHaveClass('text-accent')
  })

  const setup = () => {
    const onSelect = vi.fn()
    render(
      <>
        <Menu label="Day options">
          <MenuButton onClick={onSelect}>Select</MenuButton>
          <MenuLink href="#/log/foods">Foods</MenuLink>
        </Menu>
        <p>Outside</p>
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Day options' })
    return { onSelect, trigger }
  }

  it('is a named, 44-pixel button that shows its choices only when open', async () => {
    const { trigger } = setup()
    hasTarget(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
    expect(panel).not.toBeNull()
    expect(panel).toContainElement(screen.getByRole('button', { name: 'Select' }))
    expect(screen.getByRole('link', { name: 'Foods' })).toHaveAttribute('href', '#/log/foods')
    hasTarget(screen.getByRole('button', { name: 'Select' }))
    hasTarget(screen.getByRole('link', { name: 'Foods' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes on a choice and puts focus back on its button', async () => {
    const { onSelect, trigger } = setup()
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('button', { name: 'Select' }))
    expect(onSelect).toHaveBeenCalledOnce()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
    expect(trigger).toHaveFocus()
  })

  // Phase 33: the picker's title is a menu of meals (decision 0079).
  it('can show its text and a chevron, described by a hint, its panel from its left edge', async () => {
    render(
      <Menu text="Add to Dinner" hint="Change meal" align="start">
        <MenuButton onClick={vi.fn()}>Lunch</MenuButton>
      </Menu>,
    )
    const trigger = screen.getByRole('button', { name: 'Add to Dinner' })
    hasTarget(trigger)
    expect(trigger).toHaveTextContent('Add to Dinner')
    expect(trigger).toHaveAccessibleDescription('Change meal')
    expect(trigger).not.toHaveAttribute('aria-label')
    expect(trigger.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(360)
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(16, 10, 160, 44))
    await userEvent.click(trigger)
    const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
    expect(panel).toHaveStyle({ top: '58px', left: '16px' })
    expect(panel?.style.right).toBe('')
  })

  it('can place its button in a wrapper, such as a heading, with the panel outside it', async () => {
    render(
      <Menu text="Add to Dinner" wrap={(button) => <h2>{button}</h2>}>
        <MenuButton onClick={vi.fn()}>Lunch</MenuButton>
      </Menu>,
    )
    const heading = screen.getByRole('heading', { level: 2, name: 'Add to Dinner' })
    await userEvent.click(screen.getByRole('button', { name: 'Add to Dinner' }))
    expect(heading).not.toContainElement(screen.getByRole('button', { name: 'Lunch' }))
  })

  // At large text a panel is wider than the room beside its button (phase 33 review).
  it('moves its panel in from the screen’s edge when it’s too wide to fit', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(360)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300)
    render(
      <>
        <Menu text="Add to Dinner" align="start">
          <MenuButton onClick={vi.fn()}>Lunch</MenuButton>
        </Menu>
        <Menu label="Day options">
          <MenuButton onClick={vi.fn()}>Select</MenuButton>
        </Menu>
      </>,
    )
    const title = screen.getByRole('button', { name: 'Add to Dinner' })
    vi.spyOn(title, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 10, 160, 44))
    await userEvent.click(title)
    // 360 − 300 − 8: the panel's right edge stays 8 pixels from the screen's.
    const titlePanel = document.getElementById(title.getAttribute('aria-controls') ?? '')
    expect(titlePanel).toHaveStyle({ left: '52px' })
    // CSS lets a minimum width win over a maximum, so both stop at the screen's width.
    expect(titlePanel).toHaveClass(
      'max-w-[calc(100vw-1rem)]',
      'min-w-[min(14rem,calc(100vw-1rem))]',
    )
    await userEvent.keyboard('{Escape}')

    const day = screen.getByRole('button', { name: 'Day options' })
    vi.spyOn(day, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 10, 44, 44))
    await userEvent.click(day)
    const dayPanel = document.getElementById(day.getAttribute('aria-controls') ?? '')
    expect(dayPanel).toHaveStyle({ right: '52px' })
  })

  it('marks the current choice', async () => {
    render(
      <Menu label="Add to Dinner">
        <MenuButton onClick={vi.fn()}>Lunch</MenuButton>
        <MenuButton onClick={vi.fn()} current>
          Dinner
        </MenuButton>
      </Menu>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add to Dinner' }))
    const dinner = screen.getByRole('button', { name: 'Dinner' })
    expect(dinner).toHaveAttribute('aria-current', 'true')
    expect(dinner.querySelector('svg')).not.toBeNull()
    const lunch = screen.getByRole('button', { name: 'Lunch' })
    expect(lunch).not.toHaveAttribute('aria-current')
    expect(lunch.querySelector('svg')).toBeNull()
  })

  // Inside a sheet, Escape would also be the dialog's close request; cancelling the keydown
  // keeps the sheet open, so Escape only closes the menu.
  it('cancels the Escape that closes it, and no other', async () => {
    const { trigger } = setup()
    expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(true)
    await userEvent.click(trigger)
    expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(false)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('names a choice more fully where its text alone is ambiguous', async () => {
    render(
      <Menu label="Breakfast options">
        <MenuButton label="Copy from… into Breakfast" onClick={vi.fn()}>
          Copy from…
        </MenuButton>
      </Menu>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Breakfast options' }))
    expect(screen.getByRole('button', { name: 'Copy from… into Breakfast' })).toHaveTextContent(
      'Copy from…',
    )
  })

  it('closes on Escape and puts focus back on its button', async () => {
    const user = userEvent.setup()
    const { trigger } = setup()
    await user.click(trigger)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Select' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('closes on a tap outside, leaving focus where the tap put it', async () => {
    const { trigger } = setup()
    await userEvent.click(trigger)
    await userEvent.click(screen.getByText('Outside'))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
  })

  // A touch tap's click comes after its pointerdown, so the layer must still be there to take
  // it; closing on pointerdown would let the click reach what's under the layer.
  it('stays open through a pointerdown on its layer and closes on the click', async () => {
    const { trigger } = setup()
    await userEvent.click(trigger)
    const layer = document.querySelector('[data-menu-layer]')
    expect(layer).not.toBeNull()
    fireEvent.pointerDown(layer as Element)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(layer as Element)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.querySelector('[data-menu-layer]')).toBeNull()
  })

  // The panel is fixed to the viewport under its button, so it moves when the button does;
  // closing on a scroll instead would close it when a tap first scrolls the button into view.
  it('keeps its panel under its button when the page scrolls', async () => {
    const { trigger } = setup()
    const at = (top: number) =>
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, top, 44, 44))
    at(10)
    await userEvent.click(trigger)
    const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
    expect(panel).toHaveStyle({ top: '58px' })
    at(-90)
    fireEvent.scroll(window)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(panel).toHaveStyle({ top: '-42px' })
  })

  // Meal menus sit low on the page (phase 25), where a panel under the button would run off
  // the screen.
  it('opens its panel above its button where there’s no room under it', async () => {
    const { trigger } = setup()
    const viewport = window.innerHeight
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(300, viewport - 60, 44, 44),
    )
    await userEvent.click(trigger)
    const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
    expect(panel).toHaveStyle({ bottom: '64px' })
    expect(panel?.style.top).toBe('')
  })

  it('closes when focus leaves it', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Menu label="Day options">
          <MenuButton onClick={vi.fn()}>Select</MenuButton>
        </Menu>
        <button type="button">After</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Day options' })
    await user.click(trigger)
    await user.tab()
    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('toggles closed from its own button', async () => {
    const { trigger } = setup()
    await userEvent.click(trigger)
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('HeaderAction', () => {
  it('renders in place outside a provider, so a screen tested alone keeps its action', () => {
    render(
      <HeaderAction>
        <button type="button">Day options</button>
      </HeaderAction>,
    )
    expect(screen.getByRole('button', { name: 'Day options' })).toBeInTheDocument()
  })

  it('moves into the header slot the shell gives it', () => {
    const slot = document.createElement('div')
    document.body.append(slot)
    render(
      <HeaderSlotProvider slot={slot}>
        <p>
          Body
          <HeaderAction>
            <button type="button">Day options</button>
          </HeaderAction>
        </p>
      </HeaderSlotProvider>,
    )
    expect(slot).toContainElement(screen.getByRole('button', { name: 'Day options' }))
    expect(screen.getByText('Body')).not.toContainElement(
      screen.getByRole('button', { name: 'Day options' }),
    )
    slot.remove()
  })

  it('waits for the slot rather than showing in the wrong place', () => {
    render(
      <HeaderSlotProvider slot={null}>
        <HeaderAction>
          <button type="button">Day options</button>
        </HeaderAction>
      </HeaderSlotProvider>,
    )
    expect(screen.queryByRole('button', { name: 'Day options' })).toBeNull()
  })
})

describe('Card', () => {
  it('is a named region when given a label', () => {
    render(
      <Card as="section" label="Targets">
        Body
      </Card>,
    )
    expect(screen.getByRole('region', { name: 'Targets' })).toHaveClass('bg-surface')
  })

  it('is a plain block otherwise', () => {
    render(<Card>Body</Card>)
    expect(screen.getByText('Body').tagName).toBe('DIV')
  })

  it('is a named note beside the content as an aside', () => {
    render(
      <Card as="aside" label="Your data">
        Body
      </Card>,
    )
    expect(screen.getByRole('complementary', { name: 'Your data' })).toHaveClass('bg-surface')
  })
})

// Phase 34 (decision 0081): a row whose owner keeps what it opens, such as the weigh-in's day.
describe('DisclosureRow', () => {
  it('is named by its label and value, and says whether it is open', async () => {
    const onToggle = vi.fn()
    const { rerender } = render(
      <DisclosureRow label="Day" value="Today" open={false} controls="day" onToggle={onToggle} />,
    )
    const row = screen.getByRole('button', { name: 'Day Today' })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(row).not.toHaveAttribute('aria-controls')
    expect(row).toHaveClass('min-h-11')
    await userEvent.setup().click(row)
    expect(onToggle).toHaveBeenCalledOnce()

    rerender(<DisclosureRow label="Day" value="Today" open controls="day" onToggle={onToggle} />)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(row).toHaveAttribute('aria-controls', 'day')
  })
})

describe('Disclosure', () => {
  it('starts closed and opens from its summary', async () => {
    render(
      <Disclosure summary="How this was worked out">
        <p>Detail</p>
      </Disclosure>,
    )
    const details = screen.getByText('Detail').closest('details')
    expect(details?.open).toBe(false)
    await userEvent.setup().click(screen.getByText('How this was worked out'))
    expect(details?.open).toBe(true)
  })

  // Phase 30: a quiet line inside a card, still a 44-pixel target (decision 0068).
  it('takes content as its summary, set as a caption when asked', () => {
    render(
      <Disclosure size="caption" summary={<span>Protein 25%</span>}>
        <p>Detail</p>
      </Disclosure>,
    )
    const summary = screen.getByText('Protein 25%').closest('summary')
    expect(summary).toHaveClass('text-caption', 'text-muted', 'min-h-11')
    expect(summary).not.toHaveClass('font-medium')
  })

  // Phase 31: a chevron in place of the native triangle (decision 0072).
  it('draws a chevron that turns when open, in place of the native triangle', () => {
    render(
      <Disclosure summary="Sources">
        <p>Detail</p>
      </Disclosure>,
    )
    const summary = screen.getByText('Sources').closest('summary')
    expect(summary).toHaveClass('list-none', '[&::-webkit-details-marker]:hidden')
    const chevron = summary?.querySelector('svg')
    expect(chevron).toHaveAttribute('aria-hidden', 'true')
    expect(chevron?.parentElement).toHaveClass('[details[open]>summary>&]:rotate-90')
    expect(summary).toHaveAccessibleName('Sources')
  })
})

describe('CardHeader', () => {
  it('shows a heading at the level asked, its detail under it, and its actions', async () => {
    const onAdd = vi.fn()
    render(
      <CardHeader
        title="Lunch"
        level={3}
        detail="Nothing logged yet."
        actions={
          <IconButton label="Add to Lunch" onClick={onAdd}>
            <PlusIcon />
          </IconButton>
        }
      />,
    )
    expect(screen.getByRole('heading', { level: 3, name: 'Lunch' })).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toHaveClass('text-muted')
    await userEvent.click(screen.getByRole('button', { name: 'Add to Lunch' }))
    expect(onAdd).toHaveBeenCalled()
  })
})

describe('SectionHeader', () => {
  it('shows a heading at the level asked, with its detail', () => {
    render(<SectionHeader title="Lunch" level={3} detail="640 kcal" />)
    expect(screen.getByRole('heading', { level: 3, name: 'Lunch' })).toBeInTheDocument()
    expect(screen.getByText('640 kcal')).toBeInTheDocument()
  })
})

describe('ListRow', () => {
  it('opens on tap and shows its title and detail', async () => {
    const onClick = vi.fn()
    render(
      <ul>
        <ListRow title="Oats" detail="2 servings" onClick={onClick} />
      </ul>,
    )
    const row = screen.getByRole('button', { name: /^Oats/ })
    hasTarget(row)
    expect(row).toHaveTextContent('2 servings')
    await userEvent.click(row)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('ignores taps while disabled', async () => {
    const onClick = vi.fn()
    render(
      <ul>
        <ListRow title="Oats" onClick={onClick} disabled />
      </ul>,
    )
    const row = screen.getByRole('button', { name: /^Oats/ })
    expect(row).toBeDisabled()
    await userEvent.click(row)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('puts a trailing control beside the row, not inside it', () => {
    render(
      <ul>
        <ListRow
          title="Oats"
          onClick={() => {}}
          trailing={
            <IconButton label="Add Oats to the plate" onClick={() => {}}>
              <PlusIcon />
            </IconButton>
          }
        />
      </ul>,
    )
    const row = screen.getByRole('button', { name: /^Oats/ })
    const add = screen.getByRole('button', { name: 'Add Oats to the plate' })
    expect(row.contains(add)).toBe(false)
  })

  // Phase 31: a value at the row's end, read with its title.
  it('shows a value at its end, read as part of the row', () => {
    render(
      <ul>
        <ListRow title="Meal" value="Lunch" onClick={() => {}} />
      </ul>,
    )
    const row = screen.getByRole('button', { name: 'Meal Lunch' })
    expect(screen.getByText('Lunch')).toHaveClass('text-muted')
    hasTarget(row)
  })

  // Phase 34: a chevron inside the row's button, which the tap hands to the owner.
  it('shows a chevron when asked, and passes its button on a tap', async () => {
    // React clears currentTarget once the handler returns, so it's kept here.
    let target: EventTarget | null = null
    const onClick = (event: { currentTarget: EventTarget }) => {
      target = event.currentTarget
    }
    const { container } = render(
      <ul>
        <ListRow title="Oats" onClick={() => {}} />
        <ListRow title="Rice" value="80 kg" onClick={onClick} chevron />
      </ul>,
    )
    const [plain, withChevron] = container.querySelectorAll('button')
    expect(plain?.querySelector('svg')).toBeNull()
    expect(withChevron?.querySelector('svg')).not.toBeNull()
    const row = screen.getByRole('button', { name: 'Rice 80 kg' })
    await userEvent.click(row)
    expect(target).toBe(row)
  })
})

// Phase 36 (decision 0088): a row that only shows a value, such as Sync's status while all is well.
describe('InfoRow', () => {
  it('is a 56-pixel list item with its title and value, and nothing to tap', () => {
    render(
      <ul>
        <InfoRow title="Sync" value="Synced 5 minutes ago" />
      </ul>,
    )
    const row = screen.getByRole('listitem')
    expect(row).toHaveTextContent('Sync Synced 5 minutes ago')
    expect(row.querySelector('.min-h-14')).not.toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(row.querySelector('svg')).toBeNull()
    expect(screen.getByText('Synced 5 minutes ago')).toHaveClass('text-muted')
  })

  it('moves its value under the title in a narrow row, as LinkRow does', () => {
    render(
      <ul>
        <InfoRow title="Sync" value="Offline · 3 waiting" />
      </ul>,
    )
    const value = screen.getByText('Offline · 3 waiting')
    expect(value.className).toMatch(/@max-\[18rem\]:text-left/)
    expect(value.parentElement?.className).toMatch(/@max-\[18rem\]:flex-col/)
    expect(value.parentElement?.parentElement?.className).toMatch(/@container/)
  })
})

describe('LinkRow', () => {
  // Phase 31: a value before the chevron, read with its title.
  it('shows a value before its chevron, read as part of the link', () => {
    render(
      <ul>
        <LinkRow title="Units" value="Metric" href="#/settings/units" />
      </ul>,
    )
    const row = screen.getByRole('link', { name: 'Units Metric' })
    const value = screen.getByText('Metric')
    expect(value).toHaveClass('text-muted')
    // The value comes before the chevron.
    expect(value.compareDocumentPosition(row.querySelector('svg') as Node)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('is a 56-pixel link named by its title, with its detail', () => {
    render(
      <ul>
        <LinkRow title="Units" detail="Kilograms or pounds" href="#/settings/units" />
      </ul>,
    )
    const row = screen.getByRole('link', { name: /^Units/ })
    expect(row).toHaveAttribute('href', '#/settings/units')
    expect(row).toHaveTextContent('Kilograms or pounds')
    expect(row.className).toMatch(/\bmin-h-14\b/)
    // Wraps by default, so a detail such as the account's email shows in full.
    expect(screen.getByText('Units').className).not.toMatch(/\btruncate\b/)
  })

  // Phase 36 (decision 0087): as ListRow's stack (decision 0082), measured on the link.
  it('moves its value under the title in a narrow row when asked', () => {
    render(
      <ul>
        <LinkRow title="Goal and targets" value="Lose 0.5 kg a week" href="#/settings/goal" stack />
      </ul>,
    )
    const row = screen.getByRole('link', { name: 'Goal and targets Lose 0.5 kg a week' })
    expect(row.className).toMatch(/@container/)
    const value = screen.getByText('Lose 0.5 kg a week')
    expect(value.className).toMatch(/@max-\[18rem\]:text-left/)
    expect(value.parentElement?.className).toMatch(/@max-\[18rem\]:flex-col/)
  })

  it('keeps each line to one when asked, with the full text still in its name', () => {
    const long = 'A very long food name that would wrap at 360 pixels wide'
    render(
      <ul>
        <LinkRow title={long} detail="40 g" href="#/log/foods/a" oneLine />
      </ul>,
    )
    expect(screen.getByRole('link', { name: new RegExp(`^${long}`) })).toBeInTheDocument()
    expect(screen.getByText(long).className).toMatch(/\btruncate\b/)
    expect(screen.getByText('40 g').className).toMatch(/\btruncate\b/)
  })
})

// A search box that keeps what's typed, as the screens do.
const Search = ({ initial = '' }: { initial?: string }) => {
  const [query, setQuery] = useState(initial)
  return (
    <SearchField label="Search foods" clearLabel="Clear search" value={query} onChange={setQuery} />
  )
}

describe('SearchField', () => {
  it('is a named, 44-pixel search box with its label as the placeholder', () => {
    render(<Search />)
    const field = screen.getByRole('searchbox', { name: 'Search foods' })
    expect(field).toHaveAttribute('placeholder', 'Search foods')
    expect(field).toHaveAttribute('inputmode', 'search')
    hasTarget(field)
    // The label is for screen readers only; the placeholder and magnifier show what it is.
    expect(screen.getByText('Search foods')).toHaveClass('sr-only')
    // At large text, where the placeholder would be cut off, the label shows instead.
    expect(screen.getByText('Search foods')).toHaveClass('@max-[16rem]:not-sr-only')
    expect(field).toHaveClass('@max-[16rem]:placeholder:text-transparent')
  })

  it('reports what is typed', async () => {
    const onChange = vi.fn()
    render(
      <SearchField label="Search foods" clearLabel="Clear search" value="" onChange={onChange} />,
    )
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search foods' }), 'o')
    expect(onChange).toHaveBeenCalledWith('o')
  })

  it('offers a 44-pixel clear button only while there is text', async () => {
    render(<Search />)
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search foods' }), 'oats')
    hasTarget(screen.getByRole('button', { name: 'Clear search' }))
  })

  it('clears the text and returns focus to the field', async () => {
    render(<Search initial="oats" />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    const field = screen.getByRole('searchbox', { name: 'Search foods' })
    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()
  })
})

// A stepper that steps by one, as a screen would work out its own step.
const Steps = ({
  start = '1',
  min = 0,
  max = 3,
}: {
  start?: string
  min?: number
  max?: number
}) => {
  const [value, setValue] = useState(start)
  const current = Number(value)
  return (
    <Stepper
      label="Servings"
      value={value}
      onChange={setValue}
      decrement={{
        label: 'Fewer servings',
        onClick: () => setValue(String(current - 1)),
        disabled: current <= min,
      }}
      increment={{
        label: 'More servings',
        onClick: () => setValue(String(current + 1)),
        disabled: current >= max,
      }}
      hint="Whole or half"
    />
  )
}

describe('Stepper', () => {
  it('is a named decimal field between two named, 44-pixel buttons', () => {
    render(<Steps />)
    const field = screen.getByRole('textbox', { name: 'Servings' })
    expect(field).toHaveAttribute('inputmode', 'decimal')
    expect(field).toHaveAccessibleDescription('Whole or half')
    hasTarget(field)
    const fewer = screen.getByRole('button', { name: 'Fewer servings' })
    const more = screen.getByRole('button', { name: 'More servings' })
    hasTarget(fewer)
    hasTarget(more)
    // The order on screen and for the keyboard: −, the field, +.
    expect(fewer.compareDocumentPosition(field)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(field.compareDocumentPosition(more)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // At large text the field takes a row of its own, above − and +.
    expect(field).toHaveClass('@max-[16rem]:order-first', '@max-[16rem]:col-span-2')
  })

  it('steps by what the screen works out, and stops at each end', async () => {
    render(<Steps />)
    const field = screen.getByRole('textbox', { name: 'Servings' })
    const fewer = screen.getByRole('button', { name: 'Fewer servings' })
    const more = screen.getByRole('button', { name: 'More servings' })
    await userEvent.click(fewer)
    expect(field).toHaveValue('0')
    // At its end a button is off but keeps focus, and a tap does nothing.
    expect(fewer).toHaveAttribute('aria-disabled', 'true')
    expect(fewer).toHaveFocus()
    await userEvent.click(fewer)
    expect(field).toHaveValue('0')
    await userEvent.click(more)
    await userEvent.click(more)
    await userEvent.click(more)
    expect(field).toHaveValue('3')
    expect(more).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(more)
    expect(field).toHaveValue('3')
  })

  it('keeps the keyboard on a step button as it reaches its end', async () => {
    const user = userEvent.setup()
    render(<Steps start="1" />)
    const fewer = screen.getByRole('button', { name: 'Fewer servings' })
    fewer.focus()
    await user.keyboard(' ')
    expect(screen.getByRole('textbox', { name: 'Servings' })).toHaveValue('0')
    expect(fewer).toHaveFocus()
    expect(fewer).toHaveAttribute('aria-disabled', 'true')
  })

  it('reports what is typed', async () => {
    render(<Steps start="" />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Servings' }), '2.5')
    expect(screen.getByRole('textbox', { name: 'Servings' })).toHaveValue('2.5')
  })

  // Phase 33: the amount step opens with the amount ready to type (decision 0080).
  it('can take focus when it first shows', () => {
    render(
      <Stepper
        label="Servings"
        value="1"
        onChange={() => {}}
        decrement={{ label: 'Fewer servings', onClick: () => {} }}
        increment={{ label: 'More servings', onClick: () => {} }}
        autoFocus
      />,
    )
    expect(screen.getByRole('textbox', { name: 'Servings' })).toHaveFocus()
  })

  it('announces its error with the field', () => {
    render(
      <Stepper
        label="Servings"
        value="0"
        onChange={() => {}}
        decrement={{ label: 'Fewer servings', onClick: () => {}, disabled: true }}
        increment={{ label: 'More servings', onClick: () => {} }}
        error="Enter more than 0"
      />,
    )
    const field = screen.getByRole('textbox', { name: 'Servings' })
    expect(field).toHaveAccessibleDescription('Enter more than 0')
    expect(field).toHaveAttribute('aria-invalid', 'true')
  })
})

// A switch row that keeps its state, as a screen would.
const Toggle = ({ start = false, disabled = false }: { start?: boolean; disabled?: boolean }) => {
  const [on, setOn] = useState(start)
  return (
    <SwitchRow
      title="Day complete"
      detail="Counts in the weekly estimate"
      checked={on}
      onChange={setOn}
      disabled={disabled}
    />
  )
}

describe('SwitchRow', () => {
  it('is a named switch with its detail as its description, in a 56-pixel row', () => {
    render(<Toggle />)
    const toggle = screen.getByRole('switch', { name: 'Day complete' })
    expect(toggle).not.toBeChecked()
    expect(toggle).toHaveAccessibleDescription('Counts in the weekly estimate')
    expect(toggle.closest('label')?.className).toMatch(/\bmin-h-14\b/)
  })

  it('turns on and off from anywhere on the row, and from the keyboard', async () => {
    const user = userEvent.setup()
    render(<Toggle />)
    const toggle = screen.getByRole('switch', { name: 'Day complete' })
    await user.click(screen.getByText('Counts in the weekly estimate'))
    expect(toggle).toBeChecked()
    await user.click(screen.getByText('Day complete'))
    expect(toggle).not.toBeChecked()
    toggle.focus()
    await user.keyboard(' ')
    expect(toggle).toBeChecked()
  })

  it('ignores taps while disabled', async () => {
    render(<Toggle start disabled />)
    const toggle = screen.getByRole('switch', { name: 'Day complete' })
    expect(toggle).toBeDisabled()
    await userEvent.click(screen.getByText('Day complete'))
    expect(toggle).toBeChecked()
  })
})

const days = [
  { name: 'Monday', short: 'Mon', letter: 'M' },
  { name: 'Tuesday', short: 'Tue', letter: 'T' },
  { name: 'Wednesday', short: 'Wed', letter: 'W' },
] as const

// Chips that turn on and off, with Wednesday held off.
const Days = () => {
  const [on, setOn] = useState([true, false, false])
  return (
    <ChipGroup
      legend="Days that get more"
      hint="The other days get less."
      chips={days.map((day, index) => ({
        ...day,
        checked: on[index] ?? false,
        disabled: index === 2,
      }))}
      onToggle={(index) => setOn((was) => was.map((value, at) => (at === index ? !value : value)))}
    />
  )
}

describe('ChipGroup', () => {
  it('is a named, described group of switches named by the full name', () => {
    render(<Days />)
    const group = screen.getByRole('group', { name: 'Days that get more' })
    expect(group).toHaveAccessibleDescription('The other days get less.')
    expect(within(group).getAllByRole('switch')).toHaveLength(3)
    expect(screen.getByRole('switch', { name: 'Monday' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Tuesday' })).not.toBeChecked()
  })

  it('shows the short name, the full name in a wide row, and one letter in a tight one', () => {
    render(<Days />)
    const chip = screen.getByRole('switch', { name: 'Tuesday' }).closest('label')
    if (chip === null) throw new Error('The chip has no label')
    const shown = [...chip.querySelectorAll('[aria-hidden="true"]')]
    expect(shown.map((part) => [part.textContent, part.className])).toEqual([
      ['Tuesday', 'hidden @min-[36rem]:inline'],
      ['Tue', '@min-[36rem]:hidden @min-[320px]:@max-[18rem]:hidden'],
      ['T', 'hidden @min-[320px]:@max-[18rem]:inline'],
    ])
    hasTarget(chip)
    // The outline is the accent, set off from the chip: in the chip's own text color it would
    // vanish on the page around an "on" chip.
    expect(chip.className).toMatch(/has-focus-visible:outline-accent\b/)
    expect(chip.className).toMatch(/has-focus-visible:outline-offset-2\b/)
  })

  it('turns a chip on and off with a tap on it, and from the keyboard', async () => {
    const user = userEvent.setup()
    render(<Days />)
    const tuesday = screen.getByRole('switch', { name: 'Tuesday' })
    await user.click(screen.getByText('Tue'))
    expect(tuesday).toBeChecked()
    await user.click(screen.getByText('Tue'))
    expect(tuesday).not.toBeChecked()
    tuesday.focus()
    await user.keyboard(' ')
    expect(tuesday).toBeChecked()
  })

  it('ignores taps on a disabled chip', async () => {
    render(<Days />)
    const wednesday = screen.getByRole('switch', { name: 'Wednesday' })
    expect(wednesday).toBeDisabled()
    await userEvent.click(screen.getByText('Wed'))
    expect(wednesday).not.toBeChecked()
  })
})

describe('SegmentedControl', () => {
  const options = [
    { value: 'eaten', label: 'Eaten' },
    { value: 'left', label: 'Left' },
  ] as const

  it('is a named group of radios with the current one checked', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    expect(screen.getByRole('group', { name: 'Show' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Eaten' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Left' })).not.toBeChecked()
  })

  it('reports the option picked', async () => {
    const onChange = vi.fn()
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={onChange}
      />,
    )
    await userEvent.click(screen.getByRole('radio', { name: 'Left' }))
    expect(onChange).toHaveBeenCalledWith('left')
  })

  it('takes a label with a shorter visible text than its name', () => {
    render(
      <SegmentedControl
        legend="Range"
        name="range"
        options={[
          {
            value: 'week',
            label: (
              <>
                <span aria-hidden="true">1W</span>
                <span className="sr-only">1 week</span>
              </>
            ),
          },
        ]}
        value="week"
        onChange={() => {}}
      />,
    )
    expect(screen.getByRole('radio', { name: '1 week' })).toBeChecked()
  })

  // Phase 36: a form's choice shows its legend and a hint, as ChoiceGroup does.
  it('shows its legend and a hint when asked, and describes the group by the hint', () => {
    render(
      <SegmentedControl
        legend="Goal"
        showLegend
        hint="Capped at 1% a week."
        name="goal"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    const group = screen.getByRole('group', { name: 'Goal' })
    expect(group).toHaveAccessibleDescription('Capped at 1% a week.')
    expect(group.querySelector('legend')).not.toHaveClass('sr-only')
    expect(screen.getByText('Capped at 1% a week.')).toBeVisible()
  })

  it('draws a hint only under a shown legend', () => {
    render(
      <SegmentedControl
        legend="Show"
        hint="Not shown."
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    expect(screen.queryByText('Not shown.')).toBeNull()
    expect(screen.getByRole('group', { name: 'Show' })).not.toHaveAttribute('aria-describedby')
  })

  it('says why a pick didn’t take, as an alert that describes the group', () => {
    render(
      <SegmentedControl
        legend="Units"
        error="Could not save that."
        name="units"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save that.')
    expect(screen.getByRole('group', { name: 'Units' })).toHaveAccessibleDescription(
      'Could not save that.',
    )
  })

  it('hides its legend by default, with no description', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    const group = screen.getByRole('group', { name: 'Show' })
    expect(group.querySelector('legend')).toHaveClass('sr-only')
    expect(group).not.toHaveAttribute('aria-describedby')
  })

  it('gives each option a 44-pixel target', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    const label = screen.getByRole('radio', { name: 'Left' }).closest('label')
    if (!label) throw new Error('no label')
    hasTarget(label)
  })

  // Phase 31 (decision 0070): one outlined track with equal segments and a selected pill.
  // jsdom lays nothing out, so the layout is checked through its classes.
  const segments = () =>
    screen.getAllByRole('radio').map((radio) => {
      const label = radio.closest('label')
      if (!label) throw new Error('no label')
      return label
    })

  it('draws the options as segments of one outlined track', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    const [first, second] = segments()
    const track = first?.parentElement
    expect(track).toBe(second?.parentElement)
    expect(track?.className).toMatch(/\bborder-control\b/)
    expect(track?.className).toMatch(/\brounded-control\b/)
    // The segments have no edges of their own.
    for (const segment of segments()) expect(segment.className).not.toMatch(/\bborder\b/)
  })

  it('fills only the selected segment, as a pill', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="left"
        onChange={() => {}}
      />,
    )
    const [eaten, left] = segments()
    expect(left?.className).toMatch(/\bbg-accent\b/)
    expect(left?.className).toMatch(/\brounded-segment\b/)
    expect(eaten?.className).not.toMatch(/\bbg-accent\b/)
  })

  it('gives the segments equal shares that wrap at large text', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
      />,
    )
    const [first] = segments()
    expect(first?.parentElement?.className).toMatch(/\bflex-wrap\b/)
    for (const segment of segments()) {
      expect(segment.className).toMatch(/\bgrow\b/)
      expect(segment.className).toMatch(/\bbasis-0\b/)
      expect(segment.querySelector('span.min-w-16')).not.toBeNull()
      // A fixed minimum would replace the text's width as the segment's least width, so the
      // segments would squeeze under their text instead of wrapping.
      expect(segment.className).not.toMatch(/\bmin-w-/)
    }
  })

  it('takes a grid for the track instead, for many options', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
        layout="grid grid-cols-2"
      />,
    )
    const [first] = segments()
    expect(first?.parentElement?.className).toMatch(/\bgrid grid-cols-2\b/)
    expect(first?.className).not.toMatch(/\bbasis-0\b/)
    expect(first?.className).toMatch(/\bmin-w-11\b/)
  })

  it('treats an empty layout as none', () => {
    render(
      <SegmentedControl
        legend="Show"
        name="view"
        options={options}
        value="eaten"
        onChange={() => {}}
        layout=""
      />,
    )
    const [first] = segments()
    expect(first?.parentElement?.className).toMatch(/\bflex flex-wrap\b/)
    expect(first?.className).toMatch(/\bbasis-0\b/)
  })
})

// Phase 30: each macro's share of energy in one bar (decision 0068).
describe('SplitBar', () => {
  const segments = () => [...document.querySelectorAll<HTMLElement>('[data-segment]')]

  it('draws each macro in order, sized by its percentage, hidden from screen readers', () => {
    const { container } = render(<SplitBar percents={{ protein: 25, carbs: 50, fat: 25 }} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(segments().map((segment) => segment.dataset.segment)).toEqual([
      'protein',
      'carbs',
      'fat',
    ])
    expect(segments().map((segment) => segment.style.flexGrow)).toEqual(['25', '50', '25'])
    expect(segments()[1]).toHaveClass('bg-carbs')
  })

  it('leaves out a macro shown as 0%, so no gap doubles', () => {
    render(<SplitBar percents={{ protein: 50, carbs: 50, fat: 0 }} />)
    expect(segments().map((segment) => segment.dataset.segment)).toEqual(['protein', 'carbs'])
  })

  it('shows a swatch in the macro’s color, hidden from screen readers', () => {
    const { container } = render(<MacroSwatch macro="fat" />)
    expect(container.firstElementChild).toHaveClass('bg-fat')
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('ProgressBar', () => {
  const fill = () => {
    const bar = document.querySelector('[data-fill]')
    if (!(bar instanceof HTMLElement)) throw new Error('no fill')
    return bar
  }

  it.each([
    [0.5, '50%'],
    [1.4, '100%'],
    [Number.POSITIVE_INFINITY, '100%'],
    [-0.2, '0%'],
  ])('fills %s of the bar as %s, hidden from screen readers', (share, width) => {
    const { container } = render(<ProgressBar share={share} tone="kcal" />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(fill().style.width).toBe(width)
  })

  it('fills an unknown share as empty', () => {
    render(<ProgressBar share={Number.NaN} tone="protein" />)
    expect(fill().style.width).toBe('0%')
  })

  it.each(['kcal', 'protein'] as const)('colors the %s fill from its token', (tone) => {
    render(<ProgressBar share={0.5} tone={tone} />)
    expect(fill()).toHaveClass(`bg-${tone}`)
  })

  // Phase 30: past the target, the bar runs to the amount eaten, with a gap at the target and
  // the part past it in the text color, never red (decision 0066).
  it('marks the target with a gap and draws the part past it in the text color', () => {
    render(<ProgressBar targetShare={0.8} tone="kcal" />)
    expect(fill().style.width).toBe('calc(80% - 1px)')
    expect(fill()).toHaveClass('bg-kcal')
    const past = document.querySelector('[data-past]')
    if (!(past instanceof HTMLElement)) throw new Error('no part past the target')
    expect(past.style.left).toBe('calc(80% + 1px)')
    expect(past).toHaveClass('bg-text')
  })

  it('draws nothing past the target without one', () => {
    render(<ProgressBar share={1} tone="kcal" />)
    expect(document.querySelector('[data-past]')).toBeNull()
  })

  it.each([
    [{ kind: 'under', share: 0.4 }, { share: 0.4 }],
    [{ kind: 'on' }, { share: 1 }],
    [{ kind: 'over', targetShare: 0.8 }, { targetShare: 0.8 }],
  ] as const)('draws the meter %o as %o', (from, to) => {
    expect(meterBar(from)).toEqual(to)
  })
})

describe('Stat', () => {
  it('shows the number at display size, with its detail', () => {
    render(<Stat value="Trend 77.7 kg" detail="Down 0.5 kg in the last 7 days" />)
    expect(screen.getByText('Trend 77.7 kg')).toHaveClass('text-display')
    expect(screen.getByText('Down 0.5 kg in the last 7 days')).toHaveClass('text-muted')
  })

  it('shows the number alone when there is no detail', () => {
    const { container } = render(<Stat value="2,593 kcal a day" />)
    expect(container.querySelectorAll('p')).toHaveLength(1)
  })
})

describe('ScreenHeader', () => {
  it('shows the title as the page heading, with no back control on a top screen', () => {
    render(<ScreenHeader title="Log" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Log' })).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('names the back chevron by where it goes, and keeps a 44-pixel target', () => {
    render(<ScreenHeader title="Foods" back={{ href: '#/log', label: 'Back to log' }} />)
    const back = screen.getByRole('link', { name: 'Back to log' })
    expect(back).toHaveAttribute('href', '#/log')
    hasTarget(back)
    expect(back.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('holds one action', () => {
    render(
      <ScreenHeader
        title="Foods"
        action={
          <IconLink href="#/log/foods/new" label="Add food">
            <PlusIcon />
          </IconLink>
        }
      />,
    )
    const add = screen.getByRole('link', { name: 'Add food' })
    hasTarget(add)
    expect(add.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

// A button that shows whatever message it's given, as a screen would after a save.
const Trigger = ({ message }: { message: string }) => {
  const toast = useToast()
  return (
    <button type="button" onClick={() => toast.show(message)}>
      {`Show ${message}`}
    </button>
  )
}

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const setup = () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <Trigger message="Saved." />
        <Trigger message="Copied 2 entries." />
      </ToastProvider>,
    )
    const show = (message: string) =>
      act(() => screen.getByRole('button', { name: `Show ${message}` }).click())
    return { region: screen.getByRole('status'), show }
  }

  it('keeps an empty status region on the page, so the first message is announced', () => {
    const { region } = setup()
    expect(region).toBeEmptyDOMElement()
  })

  it('announces a message, then clears it after a few seconds', () => {
    const { region, show } = setup()
    show('Saved.')
    expect(region).toHaveTextContent('Saved.')
    act(() => vi.advanceTimersByTime(TOAST_MS - 1))
    expect(region).toHaveTextContent('Saved.')
    act(() => vi.advanceTimersByTime(1))
    expect(region).toBeEmptyDOMElement()
  })

  it('replaces the message with a newer one and times it afresh', () => {
    const { region, show } = setup()
    show('Saved.')
    act(() => vi.advanceTimersByTime(TOAST_MS - 100))
    show('Copied 2 entries.')
    expect(region).toHaveTextContent('Copied 2 entries.')
    expect(region).not.toHaveTextContent('Saved.')
    act(() => vi.advanceTimersByTime(TOAST_MS - 1))
    expect(region).toHaveTextContent('Copied 2 entries.')
    act(() => vi.advanceTimersByTime(1))
    expect(region).toBeEmptyDOMElement()
  })

  it('shows the same message again as a new one, so its entrance plays again', () => {
    const { region, show } = setup()
    show('Saved.')
    const first = region.firstElementChild
    show('Saved.')
    expect(region).toHaveTextContent('Saved.')
    expect(region.firstElementChild).not.toBe(first)
    expect(region.firstElementChild?.className).toMatch(/(^| )motion-safe:animate-toast-in( |$)/)
  })

  it('holds no button, so it never carries the only way to undo or retry', () => {
    const { region, show } = setup()
    show('Saved.')
    expect(region.querySelector('button, a')).toBeNull()
  })

  it('does nothing outside a provider, so a screen tested alone still renders', () => {
    render(<Trigger message="Saved." />)
    act(() => screen.getByRole('button', { name: 'Show Saved.' }).click())
    expect(screen.queryByRole('status')).toBeNull()
  })
})

// Opens a sheet from a button, as a meal's + opens the picker.
const Opener = () => {
  const [shown, setShown] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setShown(true)}>
        Add to Lunch
      </button>
      {shown && (
        <Sheet title="Add to Lunch" closeLabel="Close" onClose={() => setShown(false)}>
          <p>Body</p>
        </Sheet>
      )}
    </>
  )
}

describe('Sheet', () => {
  // jsdom has no modal dialogs; the browser tests cover the real focus trap.
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false
    }
  })

  const open = ({
    onClose = vi.fn(),
    footer,
    back,
  }: {
    onClose?: () => void
    footer?: ReactNode
    back?: ReactNode
  } = {}) => {
    render(
      <Sheet title="Add to Lunch" closeLabel="Close" onClose={onClose} footer={footer}>
        {back}
        <p>Body</p>
      </Sheet>,
    )
    return { onClose, sheet: screen.getByRole('dialog', { name: 'Add to Lunch' }) }
  }

  it('opens as a modal dialog named by its title', () => {
    const { sheet } = open()
    expect(sheet).toHaveAttribute('open')
    expect(screen.getByRole('heading', { level: 2, name: 'Add to Lunch' })).toBeInTheDocument()
  })

  it('closes from its Close button and from Escape', async () => {
    const { onClose, sheet } = open()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledOnce()
    fireEvent(sheet, new Event('cancel', { cancelable: true }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('keeps its footer outside the part that scrolls', () => {
    const { sheet } = open({ footer: <button type="button">Log all</button> })
    const footer = screen.getByRole('button', { name: 'Log all' })
    const body = screen.getByText('Body').parentElement
    expect(body).toHaveClass('overflow-y-auto')
    expect(body?.contains(footer)).toBe(false)
    expect(sheet.contains(footer)).toBe(true)
  })

  it('puts a back chevron from its content into the header, before the title', async () => {
    const onBack = vi.fn()
    open({ back: <SheetBack label="Back to search" onBack={onBack} /> })
    const back = screen.getByRole('button', { name: 'Back to search' })
    const title = screen.getByRole('heading', { name: 'Add to Lunch' })
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Body').parentElement?.contains(back)).toBe(false)
    hasTarget(back)
    await userEvent.click(back)
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('shows a back chevron in place outside a sheet, so a panel tested alone still has it', () => {
    render(<SheetBack label="Back to search" onBack={() => {}} />)
    expect(screen.getByRole('button', { name: 'Back to search' })).toBeInTheDocument()
  })

  it('gives focus back to what opened it when it closes', async () => {
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Add to Lunch' })
    await userEvent.click(opener)
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })

  // Safari doesn't focus a button on a tap, so the sheet can be told what opened it.
  it('gives focus back to the opener it was given, though focus was elsewhere', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    const { unmount } = render(
      <Sheet title="Add to Lunch" closeLabel="Close" onClose={() => {}} opener={opener}>
        <p>Body</p>
      </Sheet>,
    )
    unmount()
    expect(opener).toHaveFocus()
    opener.remove()
  })

  // Chrome lets a second Escape close a dialog without asking, when nothing was tapped
  // between them; the sheet stays open until its owner unmounts it.
  it('opens again when the browser closes it while it is still on the page', () => {
    const onClose = vi.fn()
    const { sheet } = open({ onClose })
    if (!(sheet instanceof HTMLDialogElement)) throw new Error('not a dialog')
    sheet.open = false
    fireEvent(sheet, new Event('close'))
    expect(sheet).toHaveAttribute('open')
  })

  it('moves focus to its title on a view change only when focus left the sheet', () => {
    const sheet = (view: string, body: ReactNode) => (
      <Sheet title="Add to Lunch" closeLabel="Close" onClose={() => {}} view={view}>
        {body}
      </Sheet>
    )
    const { rerender } = render(sheet('list', <button type="button">Stays</button>))
    const stays = screen.getByRole('button', { name: 'Stays' })
    stays.focus()
    rerender(sheet('plate', <button type="button">Stays</button>))
    expect(stays).toHaveFocus()

    rerender(sheet('plate', <p>No button</p>))
    // The same view: nothing moves, though focus is gone.
    expect(screen.getByRole('heading', { name: 'Add to Lunch' })).not.toHaveFocus()
    rerender(sheet('list', <p>No button</p>))
    expect(screen.getByRole('heading', { name: 'Add to Lunch' })).toHaveFocus()
  })

  // Phase 33: the picker's title switches the meal (decision 0079).
  it('can make its title a menu, still naming the dialog and its heading', async () => {
    const onLunch = vi.fn()
    render(
      <Sheet
        title="Add to Dinner"
        closeLabel="Close"
        onClose={() => {}}
        titleMenu={{
          hint: 'Change meal',
          choices: (
            <>
              <MenuButton onClick={onLunch}>Lunch</MenuButton>
              <MenuButton onClick={() => {}} current>
                Dinner
              </MenuButton>
            </>
          ),
        }}
      >
        <p>Body</p>
      </Sheet>,
    )
    expect(screen.getByRole('dialog', { name: 'Add to Dinner' })).toBeInTheDocument()
    const heading = screen.getByRole('heading', { level: 2, name: 'Add to Dinner' })
    const trigger = within(heading).getByRole('button', { name: 'Add to Dinner' })
    expect(trigger).toHaveAccessibleDescription('Change meal')
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('button', { name: 'Lunch' }))
    expect(onLunch).toHaveBeenCalledOnce()
    expect(trigger).toHaveFocus()
  })

  // Android's back is a close request with no keydown; with the title's menu open, it closes
  // only the menu, as Escape does (phase 33 review).
  it('closes an open menu inside it on a close request, before closing itself', async () => {
    const onClose = vi.fn()
    render(
      <Sheet
        title="Add to Dinner"
        closeLabel="Close"
        onClose={onClose}
        titleMenu={{
          hint: 'Change meal',
          choices: <MenuButton onClick={vi.fn()}>Lunch</MenuButton>,
        }}
      >
        <p>Body</p>
      </Sheet>,
    )
    const sheet = screen.getByRole('dialog', { name: 'Add to Dinner' })
    const trigger = screen.getByRole('button', { name: 'Add to Dinner' })
    await userEvent.click(trigger)
    fireEvent(sheet, new Event('cancel', { cancelable: true }))
    expect(onClose).not.toHaveBeenCalled()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    fireEvent(sheet, new Event('cancel', { cancelable: true }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('is hidden while closed, as a dialog is', () => {
    const { sheet } = open()
    expect(sheet.className).not.toMatch(/(^|\s)flex(\s|$)/)
    expect(sheet).toHaveClass('open:flex')
  })
})

describe('TileButton', () => {
  it('shows a short caption under its icon, and is named in full', async () => {
    const onClick = vi.fn()
    render(
      <TileButton label="Quick add" caption="Quick add" icon={<ZapIcon />} onClick={onClick} />,
    )
    const button = screen.getByRole('button', { name: 'Quick add' })
    hasTarget(button)
    expect(button).toHaveAttribute('type', 'button')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('keeps the visible caption inside the spoken name', () => {
    render(
      <TileButton
        label="Read nutrition label"
        caption="Label"
        icon={<ZapIcon />}
        onClick={() => {}}
      />,
    )
    const button = screen.getByRole('button', { name: 'Read nutrition label' })
    expect(button).toHaveTextContent('Label')
  })
})

describe('form fields', () => {
  it('give a text field its hint and error as its description', () => {
    render(<TextField label="Weight" value="" onChange={() => {}} hint="In kg" error="Too low" />)
    const field = screen.getByRole('textbox', { name: 'Weight' })
    expect(field).toHaveAccessibleDescription('In kg Too low')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    hasTarget(field)
  })

  it('lay out a select the same way and report the choice', async () => {
    const onChange = vi.fn()
    render(
      <SelectField
        label="Protein"
        value="1.6"
        onChange={onChange}
        options={[
          { value: '1.6', label: '1.6' },
          { value: '2.0', label: '2.0' },
        ]}
        hint="Grams per kg"
        error="Pick one"
      />,
    )
    const select = screen.getByRole('combobox', { name: 'Protein' })
    expect(select).toHaveAccessibleDescription('Grams per kg Pick one')
    expect(select).toHaveAttribute('aria-invalid', 'true')
    hasTarget(select)
    await userEvent.selectOptions(select, '2.0')
    expect(onChange).toHaveBeenCalledWith('2.0')
  })

  it('name a group of choices by its legend, with its hint and error', async () => {
    const onChange = vi.fn()
    render(
      <ChoiceGroup legend="Sex" hint="For the estimate" error="Choose one">
        <Choice type="radio" name="sex" label="Female" checked={false} onChange={onChange} />
        <Choice type="radio" name="sex" label="Male" checked onChange={() => {}} />
      </ChoiceGroup>,
    )
    const group = screen.getByRole('group', { name: 'Sex' })
    expect(group).toHaveAccessibleDescription('For the estimate Choose one')
    expect(screen.getByRole('radio', { name: 'Male' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Female' }))
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('keep the save button in view only when asked', () => {
    const { rerender } = render(
      <FormActions sticky>
        <Button type="submit">Save</Button>
      </FormActions>,
    )
    const actions = () => screen.getByRole('button', { name: 'Save' }).parentElement
    expect(actions()?.className).toMatch(/\bsticky\b/)
    rerender(
      <FormActions>
        <Button type="submit">Save</Button>
      </FormActions>,
    )
    expect(actions()?.className).not.toMatch(/\bsticky\b/)
  })
})

describe('Skeleton', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const blocks = (container: HTMLElement) => container.querySelector('[aria-hidden="true"]')

  it.each<SkeletonLayout>(['screen', 'list', 'form', 'line'])(
    'names the load for screen readers and shows the %s shapes only after a short delay',
    (layout) => {
      vi.useFakeTimers()
      const { container } = render(<Skeleton layout={layout} label="Loading…" />)
      expect(screen.getByText('Loading…')).toHaveClass('sr-only')
      expect(blocks(container)).toBeNull()
      act(() => vi.advanceTimersByTime(SKELETON_DELAY_MS - 1))
      expect(blocks(container)).toBeNull()
      act(() => vi.advanceTimersByTime(1))
      expect(blocks(container)?.childElementCount).toBeGreaterThan(0)
    },
  )

  it('pulses only when motion is allowed, and fits inside a paragraph', () => {
    vi.useFakeTimers()
    const { container } = render(
      <p>
        <Skeleton layout="line" label="Loading…" />
      </p>,
    )
    act(() => vi.advanceTimersByTime(SKELETON_DELAY_MS))
    expect(blocks(container)?.className).toMatch(/(^| )motion-safe:animate-pulse( |$)/)
    expect(container.querySelectorAll('p div')).toHaveLength(0)
  })
})

describe('EmptyState', () => {
  it('shows its one line in the muted color', () => {
    render(<EmptyState message="No weigh-ins yet." />)
    expect(screen.getByText('No weigh-ins yet.')).toHaveClass('text-muted')
  })
})

describe('BadgeDot', () => {
  it('is an accent dot hidden from screen readers', () => {
    const { container } = render(<BadgeDot />)
    const dot = container.querySelector('[data-badge="due"]')
    expect(dot).toHaveAttribute('aria-hidden', 'true')
    expect(dot).toHaveClass('bg-accent', 'rounded-full')
  })
})
