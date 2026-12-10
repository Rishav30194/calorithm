import { act, fireEvent, render as renderBare, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { SetWeighInResult } from '@/data/weights'
import type { WeighIn } from '@/domain/trend'
import type { WeightUnit } from '@/domain/weight'
import { strings } from '@/strings'
import { ToastProvider } from '../kit/Toast'
import { WeightView } from './WeightView'

// Toasts need the provider the shell puts around every screen.
const render = (ui: ReactElement) => renderBare(ui, { wrapper: ToastProvider })

// jsdom has no modal dialogs; the browser tests cover the real focus handling.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

const text = strings.weight
const today = '2026-11-21'

const saved = (weighIn: WeighIn): SetWeighInResult => ({
  ok: true,
  row: {
    id: 'w1',
    user_id: 'u1',
    date: weighIn.date,
    weight_kg: weighIn.kg,
    updated_at: '',
    client_updated_at: '',
    deleted_at: null,
    schema_version: 1,
  },
})

const view = (
  weighIns: WeighIn[],
  overrides: Partial<{ today: string; unit: WeightUnit }> = {},
  onSave = vi.fn(async (w: WeighIn) => saved(w)),
) => (
  <WeightView
    today={overrides.today ?? today}
    unit={overrides.unit ?? 'kg'}
    locale="en-GB"
    weighIns={weighIns}
    onSave={onSave}
    onRemove={vi.fn(async () => {})}
  />
)

const renderView = (
  weighIns: WeighIn[],
  {
    unit = 'kg' as WeightUnit,
    onSave = vi.fn(async (w: WeighIn) => saved(w)),
    onRemove = vi.fn(async () => {}),
  } = {},
) => {
  render(
    <WeightView
      today={today}
      unit={unit}
      locale="en-GB"
      weighIns={weighIns}
      onSave={onSave}
      onRemove={onRemove}
    />,
  )
  return { onSave, onRemove }
}

// The sheet's day row, named by its text.
const dayRow = (day: string) => `${text.day} ${day}`

// The header's + comes first: outside the shell, HeaderAction renders in place. While today
// has no weigh-in, the today card's button has the same name.
const openSheet = async () => {
  const [plus] = screen.getAllByRole('button', { name: text.add })
  if (!plus) throw new Error('no Weigh in button')
  await userEvent.click(plus)
  return screen.getByRole('dialog', { name: text.add })
}

// A listed weigh-in's row, named by its day, weight, and trend (decision 0082).
const rowOf = (day: string) => screen.getByRole('button', { name: new RegExp(`^${day} `) })
const queryRow = (day: string) => screen.queryByRole('button', { name: new RegExp(`^${day} `) })
const openRow = async (day: string) => {
  await userEvent.click(rowOf(day))
  return screen.getByRole('dialog', { name: text.editTitle(day) })
}

// The line over the chart, not the unseen ones under it that hold its height.
const shownLine = () => {
  const chart = screen.getByRole('region', { name: text.chartTitle })
  const shown = [...chart.querySelectorAll('[aria-hidden="true"] > p')].filter(
    (line) => !line.classList.contains('invisible'),
  )
  expect(shown).toHaveLength(1)
  return shown[0]
}

// A week's steady loss: 80 on 11-14, then 79 on 11-21. Trend: 80, carried, then 79.9.
const week: WeighIn[] = [
  { date: '2026-11-14', kg: 80 },
  { date: '2026-11-21', kg: 79 },
]

describe('WeightView', () => {
  it('invites a first weigh-in when there are none', () => {
    renderView([])
    expect(screen.getByText(text.empty)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'November 2026' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: text.chartTitle })).not.toBeInTheDocument()
  })

  it('shows the trend and its change over 7 days', () => {
    renderView(week)
    expect(screen.getByText('Trend 79.9 kg', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Down 0.1 kg in the last 7 days')).toBeInTheDocument()
  })

  it('shows weights in pounds without changing what it saves', async () => {
    const { onSave } = renderView(week, { unit: 'lb' })
    expect(screen.getByText('Trend 176.1 lb', { selector: 'p' })).toBeInTheDocument()

    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('lb')), '180')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith({ date: today, kg: 81.65 })
  })

  it('says no change when the trend moved less than shown', () => {
    renderView([
      { date: '2026-11-14', kg: 80 },
      { date: '2026-11-21', kg: 80.2 },
    ])
    expect(screen.getByText(text.steady)).toBeInTheDocument()
  })

  it('describes the chart for screen readers and hides the drawing', () => {
    renderView(week)
    const chart = screen.getByRole('region', { name: text.chartTitle })
    expect(chart).toHaveTextContent(
      'Chart from Sat 14 Nov to Sat 21 Nov: weigh-ins between 79 kg and 80 kg, and the trend line.',
    )
    expect(chart.querySelector('svg')).toHaveAttribute('role', 'presentation')
  })

  it('reads one day at a time from the chart by keyboard', async () => {
    renderView(week)
    const slider = screen.getByRole('slider', { name: text.chartDay })
    // 8 days from Sat 14 Nov; it starts on the latest weigh-in, today.
    expect(slider).toHaveAttribute('aria-valuenow', '8')
    expect(slider).toHaveAttribute('aria-valuetext', text.readout('Sat 21 Nov', '79 kg', '79.9 kg'))

    slider.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(slider).toHaveAttribute('aria-valuetext', text.readout('Fri 20 Nov', null, '80 kg'))
    await userEvent.keyboard('{Home}')
    expect(slider).toHaveAttribute('aria-valuenow', '1')
    expect(slider).toHaveAttribute('aria-valuetext', text.readout('Sat 14 Nov', '80 kg', '80 kg'))
    // The same day shows on one line over the chart for sighted users (phase 34).
    expect(shownLine()).toHaveTextContent(/^Sat 14 Nov · 80 kg · trend 80 kg$/)
    await userEvent.keyboard('{ArrowRight}')
    expect(shownLine()).toHaveTextContent(/^Sun 15 Nov · trend 80 kg$/)
    expect(screen.queryByText(text.readout('Sun 15 Nov', null, '80 kg'))).not.toBeInTheDocument()
  })

  it('starts on the latest weigh-in, not today, and reads in pounds', () => {
    renderView([{ date: '2026-11-19', kg: 80 }], { unit: 'lb' })
    const slider = screen.getByRole('slider', { name: text.chartDay })
    // 3 days from Thu 19 Nov to today; the weigh-in is the first.
    expect(slider).toHaveAttribute('aria-valuenow', '1')
    expect(slider).toHaveAttribute(
      'aria-valuetext',
      text.readout('Thu 19 Nov', '176.4 lb', '176.4 lb'),
    )
  })

  it('picks the day nearest a click, and keeps it when the range changes', async () => {
    renderView(week)
    const slider = screen.getByRole('slider', { name: text.chartDay })
    // A chart 320 pixels wide, as its drawing: 8 days from x 8 to 312, one every 43.4, so
    // x 95 is nearest the third, Mon 16 Nov.
    vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 200))
    fireEvent.pointerDown(slider, { pointerType: 'mouse', isPrimary: true, button: 0, clientX: 95 })
    expect(slider).toHaveAttribute('aria-valuetext', text.readout('Mon 16 Nov', null, '80 kg'))

    await userEvent.click(screen.getByRole('radio', { name: text.ranges['1w'].long }))
    expect(screen.getByRole('slider', { name: text.chartDay })).toHaveAttribute(
      'aria-valuetext',
      text.readout('Mon 16 Nov', null, '80 kg'),
    )
  })

  it('names the real weigh-ins in the summary, not the widened chart range', () => {
    renderView([{ date: today, kg: 80 }])
    expect(screen.getByRole('region', { name: text.chartTitle })).toHaveTextContent(
      'weigh-ins between 80 kg and 80 kg',
    )
  })

  it('lists weigh-ins newest first, each row naming its day, weight, and trend', () => {
    renderView(week)
    const rows = within(screen.getByRole('list', { name: 'November 2026' })).getAllByRole('button')
    expect(rows.map((row) => row.textContent)).toEqual([
      'Sat 21 Nov 79 kg Trend 79.9 kg',
      'Sat 14 Nov 80 kg Trend 80 kg',
    ])
    expect(rows[0]).toHaveAccessibleName('Sat 21 Nov 79 kg Trend 79.9 kg')
    expect(rows[0]?.querySelector('svg')).not.toBeNull()
  })

  it('saves a weigh-in for today, and says it replaces one already saved', async () => {
    const { onSave } = renderView(week)
    await openSheet()
    expect(screen.getByLabelText(text.weight('kg'))).toHaveAccessibleDescription(text.replaces)
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '78,6')
    await userEvent.click(screen.getByRole('button', { name: text.save }))

    expect(onSave).toHaveBeenCalledWith({ date: today, kg: 78.6 })
    expect(screen.getByRole('status')).toHaveTextContent(text.saved)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('refuses a weight out of range, naming the range in the unit shown', async () => {
    const { onSave } = renderView([], { unit: 'lb' })
    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('lb')), '20')
    await userEvent.click(screen.getByRole('button', { name: text.save }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.weight('lb'))).toHaveAccessibleDescription(
      'Enter a weight between 44.1 lb and 881.8 lb.',
    )
  })

  it('reports a failed save', async () => {
    renderView([], {
      onSave: vi.fn(async () => {
        throw new Error('storage')
      }),
    })
    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    expect(screen.getByRole('alert')).toHaveTextContent(text.failed)
    // It stays open with the weight, to try again.
    expect(screen.getByLabelText(text.weight('kg'))).toHaveValue('80')
  })

  // Phase 34 (decision 0082): a row opens the weigh-in sheet to change its weigh-in.
  it('edits a listed weigh-in in the sheet, its day fixed', async () => {
    const { onSave } = renderView(week)
    const row = rowOf('Sat 14 Nov')
    const dialog = await openRow('Sat 14 Nov')
    const field = within(dialog).getByLabelText(text.weight('kg'))
    expect(field).toHaveValue('80')
    expect(field).toHaveFocus()
    // No day row, and no note that a save replaces the day's weigh-in.
    expect(within(dialog).queryByRole('button', { name: /^Day / })).not.toBeInTheDocument()
    expect(field).not.toHaveAccessibleDescription()

    await userEvent.clear(field)
    await userEvent.type(field, '80.5')
    await userEvent.click(within(dialog).getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith({ date: '2026-11-14', kg: 80.5 })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(text.saved)
    expect(row).toHaveFocus()
  })

  it('refuses an edited weight out of range', async () => {
    const { onSave } = renderView(week)
    const dialog = await openRow('Sat 14 Nov')
    const field = within(dialog).getByLabelText(text.weight('kg'))
    await userEvent.clear(field)
    await userEvent.type(field, '5')
    await userEvent.click(within(dialog).getByRole('button', { name: text.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription('Enter a weight between 20 kg and 400 kg.')
  })

  it('shows a pound weigh-in with one decimal when editing', async () => {
    renderView([{ date: today, kg: 81.65 }], { unit: 'lb' })
    const dialog = await openRow('Sat 21 Nov')
    expect(within(dialog).getByLabelText(text.weight('lb'))).toHaveValue('180')
  })

  it('removes a listed weigh-in, and gives focus to the + once its row is gone', async () => {
    const onRemove = vi.fn(async () => {})
    const { rerender } = render(
      <WeightView
        today={today}
        unit="kg"
        locale="en-GB"
        weighIns={week}
        onSave={vi.fn(async (w: WeighIn) => saved(w))}
        onRemove={onRemove}
      />,
    )
    const dialog = await openRow('Sat 14 Nov')
    await userEvent.click(within(dialog).getByRole('button', { name: text.remove }))
    expect(onRemove).toHaveBeenCalledWith('2026-11-14')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const [plus] = screen.getAllByRole('button', { name: text.add })
    expect(plus).toHaveFocus()

    // The row goes once the stored list changes, and focus stays on the +.
    rerender(
      <WeightView
        today={today}
        unit="kg"
        locale="en-GB"
        weighIns={week.slice(1)}
        onSave={vi.fn(async (w: WeighIn) => saved(w))}
        onRemove={onRemove}
      />,
    )
    expect(queryRow('Sat 14 Nov')).not.toBeInTheDocument()
    expect(plus).toHaveFocus()
  })

  it('reports a failed remove and keeps the sheet open', async () => {
    renderView(week, {
      onRemove: vi.fn(async () => {
        throw new Error('storage')
      }),
    })
    const dialog = await openRow('Sat 14 Nov')
    await userEvent.click(within(dialog).getByRole('button', { name: text.remove }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(text.failed)
    expect(screen.getByRole('dialog', { name: text.editTitle('Sat 14 Nov') })).toBeInTheDocument()
  })

  it('closes an edit from Close without saving, focus back on the row', async () => {
    const { onSave, onRemove } = renderView(week)
    const row = rowOf('Sat 14 Nov')
    const dialog = await openRow('Sat 14 Nov')
    await userEvent.type(within(dialog).getByLabelText(text.weight('kg')), '5')
    await userEvent.click(within(dialog).getByRole('button', { name: text.close }))
    expect(onSave).not.toHaveBeenCalled()
    expect(onRemove).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(row).toHaveFocus()
  })

  it('shows no stale trend when the only weigh-ins are older than 90 days, but lists them whatever the range', async () => {
    renderView([{ date: '2026-06-01', kg: 85 }])
    expect(screen.getByText(text.noneRecent)).toBeInTheDocument()
    expect(screen.queryByText(/^Trend /, { selector: 'p' })).not.toBeInTheDocument()
    expect(screen.getByText(text.noneInRange)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: text.chartTitle })).not.toBeInTheDocument()
    expect(rowOf('Mon 1 Jun')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: text.ranges.all.long }))
    expect(screen.getByRole('region', { name: text.chartTitle })).toBeInTheDocument()
    expect(rowOf('Mon 1 Jun')).toBeInTheDocument()
  })

  it('opens the latest month and draws no rows for the others until opened', async () => {
    renderView([{ date: '2026-06-01', kg: 85 }, ...week])
    const november = screen.getByRole('button', { name: /^November 2026/ })
    const june = screen.getByRole('button', { name: /^June 2026/ })
    expect(november).toHaveAttribute('aria-expanded', 'true')
    expect(november).toHaveTextContent('2 weigh-ins')
    expect(june).toHaveAttribute('aria-expanded', 'false')
    expect(june).toHaveTextContent('1 weigh-in')
    expect(screen.queryByRole('list', { name: 'June 2026' })).not.toBeInTheDocument()
    expect(queryRow('Mon 1 Jun')).not.toBeInTheDocument()

    await userEvent.click(june)
    expect(june).toHaveAttribute('aria-expanded', 'true')
    expect(
      within(screen.getByRole('list', { name: 'June 2026' })).getByRole('button'),
    ).toHaveTextContent('Mon 1 Jun 85 kg Trend 85 kg')
    // The trend comes from the whole history: 85, then 85 + 0.1 × (80 − 85) = 84.5 on 11-14.
    expect(rowOf('Sat 14 Nov')).toHaveTextContent('Sat 14 Nov 80 kg Trend 84.5 kg')

    await userEvent.click(november)
    expect(screen.queryByRole('list', { name: 'November 2026' })).not.toBeInTheDocument()
  })

  it('starts at 3 months and shows the average and change over the chosen range', async () => {
    renderView([{ date: '2026-06-01', kg: 86 }, ...week])
    expect(screen.getByRole('radio', { name: text.ranges['3m'].long })).toBeChecked()
    // Trend: 86, then 86 + 0.1 × (80 − 86) = 85.4 on 11-14, and 85.4 + 0.1 × (79 − 85.4) =
    // 84.76 on 11-21. 3 months: 80 and 79 average 79.5, and the trend fell 1.24 from the 86
    // carried into the range.
    expect(screen.getByText(text.rangeAverage('79.5 kg'))).toBeInTheDocument()
    expect(screen.getByText(text.rangeDown('1.2 kg'))).toBeInTheDocument()

    // A week, 11-15 to 11-21, holds only the 79 kg weigh-in; the trend fell 0.64 from the
    // 85.4 carried into it.
    await userEvent.click(screen.getByRole('radio', { name: text.ranges['1w'].long }))
    expect(screen.getByText(text.rangeAverage('79 kg'))).toBeInTheDocument()
    expect(screen.getByText(text.rangeDown('0.6 kg'))).toBeInTheDocument()

    // All: 86, 80, and 79 average 81.67, and the trend fell 1.24 from the first weigh-in.
    await userEvent.click(screen.getByRole('radio', { name: text.ranges.all.long }))
    expect(screen.getByText(text.rangeAverage('81.7 kg'))).toBeInTheDocument()
    expect(screen.getByText(text.rangeDown('1.2 kg'))).toBeInTheDocument()
  })

  it('shows no change for one weigh-in with nothing before it', () => {
    renderView([{ date: today, kg: 80 }])
    expect(screen.getByText(text.rangeAverage('80 kg'))).toBeInTheDocument()
    expect(screen.queryByText(/over this range$/)).not.toBeInTheDocument()
  })

  it('opens the month of a weigh-in saved before the range, and keeps the range', async () => {
    const weighIns = [{ date: '2026-10-02', kg: 82 }, ...week]
    const { rerender } = render(view(weighIns))
    await userEvent.click(screen.getByRole('radio', { name: text.ranges['1w'].long }))
    expect(screen.getByRole('button', { name: /^October 2026/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await openSheet()
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.today) }))
    await userEvent.clear(screen.getByLabelText(text.day))
    await userEvent.type(screen.getByLabelText(text.day), '2026-10-01')
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '81')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    rerender(view([{ date: '2026-10-01', kg: 81 }, ...weighIns]))

    expect(await screen.findByRole('list', { name: 'October 2026' })).toBeInTheDocument()
    expect(rowOf('Thu 1 Oct')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: text.ranges['1w'].long })).toBeChecked()
  })

  it('weighs in for today until the day button opens the day field', async () => {
    const { onSave } = renderView([])
    await openSheet()
    const dayButton = screen.getByRole('button', { name: dayRow(text.today) })
    expect(dayButton).toHaveTextContent(text.today)
    expect(dayButton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText(text.day)).not.toBeInTheDocument()

    await userEvent.click(dayButton)
    expect(dayButton).toHaveAttribute('aria-expanded', 'true')
    await userEvent.clear(screen.getByLabelText(text.day))
    await userEvent.type(screen.getByLabelText(text.day), '2026-11-19')
    expect(screen.getByRole('button', { name: dayRow('Thu 19 Nov') })).toBe(dayButton)

    // Closed again, the button still shows the picked day, and the save uses it.
    await userEvent.click(dayButton)
    expect(screen.queryByLabelText(text.day)).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith({ date: '2026-11-19', kg: 80 })
  })

  it('keeps the day field open while it holds an error', async () => {
    const { onSave } = renderView([])
    await openSheet()
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.today) }))
    await userEvent.clear(screen.getByLabelText(text.day))
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.day) }))
    await userEvent.click(screen.getByRole('button', { name: text.save }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText(text.day)).toHaveAccessibleDescription(text.errors.day)

    // A valid day clears the error, and the button closes the field again.
    await userEvent.type(screen.getByLabelText(text.day), '2026-11-19')
    expect(screen.queryByText(text.errors.day)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: dayRow('Thu 19 Nov') }))
    expect(screen.queryByLabelText(text.day)).not.toBeInTheDocument()
  })

  it('closes the day field from the button even while it shows an error', async () => {
    renderView([])
    await openSheet()
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.today) }))
    await userEvent.clear(screen.getByLabelText(text.day))
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    const dayButton = screen.getByRole('button', { name: dayRow(text.day) })
    expect(dayButton).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(dayButton)
    expect(dayButton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText(text.day)).not.toBeInTheDocument()
  })

  it('shows no range picker before the first weigh-in', () => {
    renderView([])
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('moves the day to the new today at midnight, unless a day was picked', async () => {
    const { rerender } = render(view([]))
    await openSheet()
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.today) }))
    const field = screen.getByLabelText(text.day)
    expect(field).toHaveValue(today)
    rerender(view([], { today: '2026-11-22' }))
    expect(field).toHaveValue('2026-11-22')
  })

  it('keeps a picked day across midnight', async () => {
    const { rerender } = render(view([]))
    await openSheet()
    await userEvent.click(screen.getByRole('button', { name: dayRow(text.today) }))
    const field = screen.getByLabelText(text.day)
    await userEvent.clear(field)
    await userEvent.type(field, '2026-11-19')
    rerender(view([], { today: '2026-11-22' }))
    expect(field).toHaveValue('2026-11-19')
  })

  it('clears a typed weight when the unit changes', async () => {
    const onSave = vi.fn(async (w: WeighIn) => saved(w))
    const { rerender } = render(view([], {}, onSave))
    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    rerender(view([], { unit: 'lb' }, onSave))
    expect(screen.getByLabelText(text.weight('lb'))).toHaveValue('')
  })

  // Phase 34 (decision 0081): the card and the header's + both open the weigh-in sheet.
  it('shows the today card only while today has no weigh-in', async () => {
    const { rerender } = render(view(week.slice(0, 1)))
    const card = screen.getByRole('heading', { name: text.todayCard.title })
    expect(card.parentElement).toHaveTextContent(text.todayCard.detail)
    const buttons = screen.getAllByRole('button', { name: text.add })
    expect(buttons).toHaveLength(2)

    await userEvent.click(buttons[1] ?? card)
    expect(screen.getByRole('dialog', { name: text.add })).toBeInTheDocument()
    expect(screen.getByLabelText(text.weight('kg'))).toHaveFocus()
    expect(screen.getByRole('button', { name: dayRow(text.today) })).toBeInTheDocument()

    rerender(view(week))
    expect(screen.queryByRole('heading', { name: text.todayCard.title })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: text.add })).toHaveLength(1)
  })

  it('gives focus to the + after a save from the today card, which the save takes away', async () => {
    const onSave = vi.fn(async (w: WeighIn) => saved(w))
    const { rerender } = render(view([], {}, onSave))
    const [plus, cardButton] = screen.getAllByRole('button', { name: text.add })
    if (!plus || !cardButton) throw new Error('no Weigh in buttons')
    await userEvent.click(cardButton)
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    rerender(view([{ date: today, kg: 80 }], {}, onSave))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(plus).toHaveFocus()
  })

  it('waits for a save to finish before Close closes the sheet', async () => {
    let finish: (result: SetWeighInResult) => void = () => {}
    const onSave = vi.fn(
      () =>
        new Promise<SetWeighInResult>((resolve) => {
          finish = resolve
        }),
    )
    renderView(week, { onSave })
    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.save }))
    await userEvent.click(screen.getByRole('button', { name: text.close }))
    expect(screen.getByRole('dialog', { name: text.add })).toBeInTheDocument()

    await act(async () => finish(saved({ date: today, kg: 80 })))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(text.saved)
  })

  it('closes without saving from Close', async () => {
    const { onSave } = renderView(week)
    await openSheet()
    await userEvent.type(screen.getByLabelText(text.weight('kg')), '80')
    await userEvent.click(screen.getByRole('button', { name: text.close }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Opened again, it starts empty.
    await openSheet()
    expect(screen.getByLabelText(text.weight('kg'))).toHaveValue('')
  })

  it('saves nothing when a pound weigh-in is saved unchanged', async () => {
    const { onSave } = renderView([{ date: today, kg: 80 }], { unit: 'lb' })
    const dialog = await openRow('Sat 21 Nov')
    expect(within(dialog).getByLabelText(text.weight('lb'))).toHaveValue('176.4')
    await userEvent.click(within(dialog).getByRole('button', { name: text.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).not.toHaveTextContent(text.saved)
  })

  // From /code-review of decision 0082's PR.
  it('saves nothing when only a space was added to an unchanged pound weigh-in', async () => {
    const { onSave } = renderView([{ date: today, kg: 80 }], { unit: 'lb' })
    const dialog = await openRow('Sat 21 Nov')
    await userEvent.type(within(dialog).getByLabelText(text.weight('lb')), ' ')
    await userEvent.click(within(dialog).getByRole('button', { name: text.save }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves an edit even when the device’s day moved back before the weigh-in', async () => {
    const onSave = vi.fn(async (w: WeighIn) => saved(w))
    const { rerender } = render(view(week, {}, onSave))
    const dialog = await openRow('Sat 21 Nov')
    rerender(view(week, { today: '2026-11-20' }, onSave))
    const field = within(dialog).getByLabelText(text.weight('kg'))
    await userEvent.clear(field)
    await userEvent.type(field, '78.5')
    await userEvent.click(within(dialog).getByRole('button', { name: text.save }))
    expect(onSave).toHaveBeenCalledWith({ date: today, kg: 78.5 })
  })

  it('shows a weigh-in changed on another device while its sheet is open', async () => {
    const { rerender } = render(view(week))
    const dialog = await openRow('Sat 14 Nov')
    rerender(view([{ date: '2026-11-14', kg: 81 }, week[1] ?? { date: today, kg: 79 }]))
    expect(within(dialog).getByLabelText(text.weight('kg'))).toHaveValue('81')
  })

  it('closes the sheet when its weigh-in is removed on another device', async () => {
    const onSave = vi.fn(async (w: WeighIn) => saved(w))
    const { rerender } = render(view(week, {}, onSave))
    await openRow('Sat 14 Nov')
    rerender(view(week.slice(1), {}, onSave))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    const [plus] = screen.getAllByRole('button', { name: text.add })
    expect(plus).toHaveFocus()
  })

  it('shows the edited weigh-in in the new unit when the unit changes', async () => {
    const { rerender } = render(view([{ date: today, kg: 81.65 }]))
    const dialog = await openRow('Sat 21 Nov')
    expect(within(dialog).getByLabelText(text.weight('kg'))).toHaveValue('81.65')
    rerender(view([{ date: today, kg: 81.65 }], { unit: 'lb' }))
    expect(within(dialog).getByLabelText(text.weight('lb'))).toHaveValue('180')
  })
})
