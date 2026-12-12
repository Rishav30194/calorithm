import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { expectNoAxeViolations } from '@/test/axe'

import { Button, ButtonLink, TileButton } from './Button'
import { Card, CardHeader } from './Card'
import { ChipGroup } from './ChipGroup'
import { Choice, ChoiceGroup } from './ChoiceGroup'
import { Disclosure, DisclosureRow } from './Disclosure'
import { EmptyState } from './EmptyState'
import { FormActions } from './FormActions'
import { IconButton, IconLink } from './IconButton'
import { PlusIcon, ZapIcon } from './icons'
import { InfoRow, LinkRow, ListRow } from './ListRow'
import { Menu, MenuButton, MenuLink } from './Menu'
import { ProgressBar } from './ProgressBar'
import { ScreenHeader } from './ScreenHeader'
import { SearchField } from './SearchField'
import { SectionHeader } from './SectionHeader'
import { SegmentedControl } from './SegmentedControl'
import { SelectField } from './SelectField'
import { Sheet, SheetBack } from './Sheet'
import { SKELETON_DELAY_MS, Skeleton } from './Skeleton'
import { MacroSwatch, SplitBar } from './SplitBar'
import { Stat } from './Stat'
import { Stepper } from './Stepper'
import { SwitchRow } from './SwitchRow'
import { FieldRow, TextField } from './TextField'
import { ToastProvider, useToast } from './Toast'

// Phase 31: axe on every kit piece in its main states (decision 0073). Color contrast is the
// token tests' job (src/ui/theme.node.test.ts), since jsdom computes no colors.
const noop = () => {}

// Each a function, so the table holds no bare elements.
const pieces: [string, () => ReactNode][] = [
  [
    'buttons',
    () => (
      <>
        <Button>Save</Button>
        <Button variant="secondary" disabled>
          Cancel
        </Button>
        <Button variant="danger">Remove</Button>
        <ButtonLink href="#/log/foods/new">Add food</ButtonLink>
        <ButtonLink href="#/log" pill compact tone="accent">
          Today
        </ButtonLink>
        <TileButton label="Quick add" caption="Quick add" icon={<ZapIcon />} onClick={noop} />
      </>
    ),
  ],
  [
    'icon buttons and links',
    () => (
      <>
        <IconButton label="Add to Lunch" onClick={noop}>
          <PlusIcon />
        </IconButton>
        <IconButton label="Add to Dinner" onClick={noop} look="tonal">
          <PlusIcon />
        </IconButton>
        <IconButton label="Weigh in" onClick={noop} look="plain">
          <PlusIcon />
        </IconButton>
        <IconLink href="#/log/foods/new" label="Add food">
          <PlusIcon />
        </IconLink>
      </>
    ),
  ],
  [
    'a card with its header',
    () => (
      <Card as="section" label="Lunch">
        <CardHeader
          title="Lunch"
          level={3}
          detail="640 kcal"
          actions={
            <IconButton label="Add to Lunch" onClick={noop}>
              <PlusIcon />
            </IconButton>
          }
        />
        <Stat value="2,001 kcal" detail="a day" />
      </Card>
    ),
  ],
  [
    'choices with a hint and an error',
    () => (
      <ChoiceGroup legend="Sex" hint="For the estimate" error="Choose one">
        <Choice type="radio" name="sex" value="female" label="Female" checked onChange={noop} />
        <Choice type="radio" name="sex" value="male" label="Male" checked={false} onChange={noop} />
        <Choice type="checkbox" label="Remember" checked={false} onChange={noop} disabled />
      </ChoiceGroup>
    ),
  ],
  [
    'a disclosure',
    () => (
      <Disclosure summary="How this was worked out">
        <p>Detail</p>
      </Disclosure>
    ),
  ],
  [
    'a disclosure row',
    () => <DisclosureRow label="Day" value="Today" open={false} controls="day" onToggle={noop} />,
  ],
  ['an empty state', () => <EmptyState message="Nothing logged yet." />],
  [
    'form actions',
    () => (
      <form aria-label="Weight">
        <FormActions sticky>
          <Button type="submit">Save</Button>
        </FormActions>
      </form>
    ),
  ],
  [
    'list rows with a value and a trailing control',
    () => (
      <ul>
        <ListRow
          title="Oats"
          detail="40 g · 150 kcal"
          value="Lunch"
          onClick={noop}
          trailing={
            <IconButton label="Add Oats to the plate" onClick={noop}>
              <PlusIcon />
            </IconButton>
          }
        />
        <ListRow title="Roti" onClick={noop} disabled />
        <ListRow title="Wed, Dec 9" value="77 kg" onClick={noop} chevron />
        <LinkRow title="Units" detail="Kilograms or pounds" value="Metric" href="#/settings" />
        <LinkRow title="Banana" detail="1 medium" href="#/log/foods/1" oneLine />
        <InfoRow title="Sync" value="Synced 5 minutes ago" />
      </ul>
    ),
  ],
  [
    'progress and split bars',
    () => (
      <>
        <ProgressBar share={0.5} tone="kcal" />
        <ProgressBar targetShare={0.8} tone="protein" />
        <SplitBar percents={{ protein: 25, carbs: 50, fat: 25 }} />
        <p>
          <MacroSwatch macro="carbs" /> Carbs
        </p>
      </>
    ),
  ],
  [
    'a screen header with back and an action',
    () => (
      <ScreenHeader
        title="Foods"
        back={{ href: '#/log', label: 'Back to log' }}
        action={
          <IconLink href="#/log/foods/new" label="Add food">
            <PlusIcon />
          </IconLink>
        }
      />
    ),
  ],
  ['a section header', () => <SectionHeader title="Recent" level={2} detail="Last 7 days" />],
  [
    'a search field with text',
    () => (
      <SearchField label="Search foods" clearLabel="Clear search" value="oats" onChange={noop} />
    ),
  ],
  [
    'a segmented control',
    () => (
      <SegmentedControl
        legend="Show"
        name="view"
        options={[
          { value: 'eaten', label: 'Eaten' },
          { value: 'left', label: 'Left' },
        ]}
        value="eaten"
        onChange={noop}
      />
    ),
  ],
  [
    'a segmented control with its legend and a hint',
    () => (
      <SegmentedControl
        legend="Goal"
        showLegend
        hint="Capped at 1% a week."
        name="goal"
        options={[
          { value: 'lose', label: 'Lose' },
          { value: 'gain', label: 'Gain' },
        ]}
        value="lose"
        onChange={noop}
      />
    ),
  ],
  [
    'a select with a hint and an error',
    () => (
      <SelectField
        label="Protein"
        value="1.6"
        onChange={noop}
        options={[
          { value: '1.6', label: '1.6' },
          { value: '2.0', label: '2.0' },
        ]}
        hint="Grams per kg"
        error="Pick one"
      />
    ),
  ],
  [
    'text fields, alone and in a row',
    () => (
      <>
        <TextField label="Name" value="" onChange={noop} hint="As it shows in lists" />
        <TextField label="Label text" value="" onChange={noop} rows={4} />
        <FieldRow>
          <TextField label="Serving size" value="40" onChange={noop} inputMode="decimal" inRow />
          <TextField label="Unit" value="" onChange={noop} error="Enter a unit" inRow />
        </FieldRow>
      </>
    ),
  ],
  [
    'a stepper at its lower end, with an error',
    () => (
      <Stepper
        label="Servings"
        value="0"
        onChange={noop}
        decrement={{ label: 'Fewer servings', onClick: noop, disabled: true }}
        increment={{ label: 'More servings', onClick: noop }}
        hint="Whole or half"
        error="Enter more than 0"
      />
    ),
  ],
  [
    'switch rows, on, off, and disabled',
    () => (
      <ul>
        <li>
          <SwitchRow title="Day complete" detail="Counts in the estimate" checked onChange={noop} />
        </li>
        <li>
          <SwitchRow title="Higher days" checked={false} onChange={noop} />
        </li>
        <li>
          <SwitchRow title="Sync" checked onChange={noop} disabled />
        </li>
      </ul>
    ),
  ],
  [
    'weekday chips, on, off, and disabled, with a hint',
    () => (
      <ChipGroup
        legend="Days that get more"
        hint="The other days get less."
        chips={[
          { name: 'Monday', short: 'Mon', letter: 'M', checked: true },
          { name: 'Tuesday', short: 'Tue', letter: 'T', checked: false },
          { name: 'Wednesday', short: 'Wed', letter: 'W', checked: false, disabled: true },
        ]}
        onToggle={noop}
      />
    ),
  ],
]

// A button that shows a toast, as a screen would after a save.
const ShowToast = () => {
  const toast = useToast()
  return (
    <button type="button" onClick={() => toast.show('Saved')}>
      Save
    </button>
  )
}

describe('axe on the kit', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  // The helper fails on a real violation, so a pass below means something.
  it('fails on a button with no name', async () => {
    const { container } = render(
      <button type="button">
        <PlusIcon />
      </button>,
    )
    await expect(expectNoAxeViolations(container)).rejects.toThrow(/button-name/)
  })

  it.each(pieces)('finds no violations in %s', async (_, piece) => {
    const { container } = render(piece())
    await expectNoAxeViolations(container)
  })

  it('finds no violations in an open disclosure', async () => {
    const { container } = render(
      <Disclosure size="caption" summary="Sources">
        <p>Detail</p>
      </Disclosure>,
    )
    await userEvent.click(screen.getByText('Sources'))
    await expectNoAxeViolations(container)
  })

  it('finds no violations in an open menu', async () => {
    const { container } = render(
      <Menu label="Day options">
        <MenuButton onClick={noop}>Select</MenuButton>
        <MenuLink href="#/log/foods">Foods</MenuLink>
      </Menu>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Day options' }))
    await expectNoAxeViolations(container)
  })

  // Phase 33: a title that opens choices, with the current one marked (decision 0079).
  it('finds no violations in an open text menu in a heading', async () => {
    const { container } = render(
      <Menu
        text="Add to Dinner"
        hint="Change meal"
        align="start"
        wrap={(button) => <h2>{button}</h2>}
      >
        <MenuButton onClick={noop}>Lunch</MenuButton>
        <MenuButton onClick={noop} current>
          Dinner
        </MenuButton>
      </Menu>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add to Dinner' }))
    await expectNoAxeViolations(container)
  })

  it('finds no violations in a shown toast', async () => {
    const { container } = render(
      <ToastProvider>
        <ShowToast />
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await expectNoAxeViolations(container)
  })

  it('finds no violations in a skeleton once it shows', async () => {
    vi.useFakeTimers()
    const { container } = render(<Skeleton layout="list" label="Loading foods" />)
    act(() => {
      vi.advanceTimersByTime(SKELETON_DELAY_MS)
    })
    // axe waits on real timers.
    vi.useRealTimers()
    await expectNoAxeViolations(container)
  })

  describe('in an open sheet', () => {
    const { showModal, close } = HTMLDialogElement.prototype
    afterAll(() => {
      HTMLDialogElement.prototype.showModal = showModal
      HTMLDialogElement.prototype.close = close
    })
    beforeAll(() => {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.open = true
      }
      HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        this.open = false
      }
    })

    it('finds no violations', async () => {
      render(
        <Sheet title="Add to Lunch" closeLabel="Close" onClose={noop} footer={<Button>Log</Button>}>
          <SheetBack label="Back to search" onBack={noop} />
          <p>Body</p>
        </Sheet>,
      )
      await expectNoAxeViolations(screen.getByRole('dialog', { name: 'Add to Lunch' }))
    })
  })
})
