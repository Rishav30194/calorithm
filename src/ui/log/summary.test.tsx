import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { strings } from '@/strings'

import { DaySummary } from './DaySummary'

const text = strings.log.summary
const targetText = strings.targets
const total = { kcal: 950, proteinG: 80.5, carbsG: 120, fatG: 30.5 }
const targets = { kcal: 1900, proteinG: 147.6 }

const card = () => screen.getByRole('region', { name: strings.log.dayTotal })
const bars = () => card().querySelectorAll('[data-fill]')

// Phase 25: one card holds the day's totals and, today, its targets.
describe('DaySummary', () => {
  it('shows kcal as the large number, protein second, and carbs and fat quieter', () => {
    render(<DaySummary total={total} targets={targets} locale="en-GB" />)
    const big = within(card()).getByText('950 kcal')
    expect(big).toHaveClass('text-display')
    expect(card()).toHaveTextContent(text.target('1,900 kcal'))
    expect(card()).toHaveTextContent(targetText.progress('80.5 g', '147.6 g'))
    const quiet = within(card()).getByText(text.carbsAndFat('120 g', '30.5 g'))
    expect(quiet).toHaveClass('text-muted')
    expect(bars()).toHaveLength(2)
  })

  it('shows what’s left, or how far over, and reports the choice', async () => {
    const onViewChange = vi.fn()
    const { rerender } = render(
      <DaySummary
        total={total}
        targets={targets}
        locale="en-GB"
        view="eaten"
        onViewChange={onViewChange}
      />,
    )
    await userEvent.setup().click(screen.getByRole('radio', { name: targetText.left }))
    expect(onViewChange).toHaveBeenCalledWith('left')

    rerender(
      <DaySummary
        total={total}
        targets={targets}
        locale="en-GB"
        view="left"
        onViewChange={onViewChange}
      />,
    )
    expect(screen.getByRole('radio', { name: targetText.left })).toBeChecked()
    expect(within(card()).getByText(text.kcalLeft('950 kcal'))).toHaveClass('text-display')
    expect(card()).toHaveTextContent(targetText.leftOf('67.1 g', '147.6 g'))

    rerender(
      <DaySummary
        total={{ ...total, kcal: 2100, proteinG: 160.4 }}
        targets={targets}
        locale="en-GB"
        view="left"
        onViewChange={onViewChange}
      />,
    )
    expect(within(card()).getByText(text.kcalOver('200 kcal'))).toBeInTheDocument()
    expect(card()).not.toHaveTextContent(/12\.8 g/)
    expect(within(card()).getByText(targetText.met)).toBeInTheDocument()
  })

  // Phase 30: protein is a goal, so at or past its target it's met, never over (decision 0067).
  it.each([147.6, 160.4])('says target met, with a check, at %f g of 147.6 g', (proteinG) => {
    render(
      <DaySummary
        total={{ ...total, proteinG }}
        targets={targets}
        locale="en-GB"
        view="left"
        onViewChange={vi.fn()}
      />,
    )
    const met = within(card()).getByText(targetText.met)
    // The check repeats the words, so it's hidden from screen readers.
    expect(met.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(card()).not.toHaveTextContent(/left of 147\.6 g/)
  })

  it('keeps eaten of target in the eaten view past the protein target', () => {
    render(
      <DaySummary
        total={{ ...total, proteinG: 160.4 }}
        targets={targets}
        locale="en-GB"
        view="eaten"
        onViewChange={vi.fn()}
      />,
    )
    expect(card()).toHaveTextContent(targetText.progress('160.4 g', '147.6 g'))
    expect(within(card()).queryByText(targetText.met)).toBeNull()
  })

  // Phase 30: up to 5% past the target reads as on target (decision 0066).
  it.each([1900, 1995])('says on target at %i kcal of 1,900, in the left view', (kcal) => {
    render(
      <DaySummary
        total={{ ...total, kcal }}
        targets={targets}
        locale="en-GB"
        view="left"
        onViewChange={vi.fn()}
      />,
    )
    expect(within(card()).getByText(text.onTarget)).toBeInTheDocument()
  })

  it('draws kcal past the target as a bar to the amount eaten, with the target marked', () => {
    render(<DaySummary total={{ ...total, kcal: 2375 }} targets={targets} locale="en-GB" />)
    // 1,900 ÷ 2,375 = 80%.
    expect(bars()[0]).toHaveStyle({ width: 'calc(80% - 1px)' })
    expect(card().querySelectorAll('[data-past]')).toHaveLength(1)
  })

  it('offers no switch without a handler', () => {
    render(<DaySummary total={total} targets={targets} locale="en-GB" />)
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('points to the check-in before the first one, with totals and no bars', () => {
    render(<DaySummary total={total} targets={null} locale="en-GB" onViewChange={vi.fn()} />)
    expect(within(card()).getByText('950 kcal')).toBeInTheDocument()
    expect(card()).toHaveTextContent('80.5 g')
    expect(card()).not.toHaveTextContent(text.target('1,900 kcal'))
    expect(bars()).toHaveLength(0)
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.getByRole('link', { name: targetText.goToPlan })).toHaveAttribute(
      'href',
      '#/plan',
    )
  })

  // Phase 37: until the first check-in, the setup sets the targets.
  it('points to the setup instead while it’s needed', () => {
    render(<DaySummary total={total} targets={null} locale="en-GB" setupNeeded />)
    expect(screen.getByRole('link', { name: strings.setup.continue })).toHaveAttribute(
      'href',
      '#/setup',
    )
    expect(screen.queryByRole('link', { name: targetText.goToPlan })).toBeNull()
  })

  it('shows only the totals on a day that isn’t measured', () => {
    render(<DaySummary total={total} locale="en-GB" />)
    expect(within(card()).getByText('950 kcal')).toBeInTheDocument()
    expect(bars()).toHaveLength(0)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('shows nothing logged as 0 g of carbs and fat', () => {
    render(
      <DaySummary
        total={{ kcal: 0, proteinG: 0, carbsG: null, fatG: null }}
        empty
        locale="en-GB"
      />,
    )
    expect(card()).toHaveTextContent(text.carbsAndFat('0 g', '0 g'))
  })

  it('says when carbs or fat are partial, and shows the known part', () => {
    render(<DaySummary total={{ ...total, fatG: null }} partial locale="en-GB" />)
    expect(card()).toHaveTextContent(text.carbsAndFat('120 g', null))
    expect(card()).toHaveTextContent(strings.log.missingCarbsOrFat)
  })

  // Phase 19: a floor that trims the higher-calorie days says so where the target shows.
  it('says when the calorie floor trims today’s higher-calorie days', () => {
    render(<DaySummary total={total} targets={{ ...targets, trimmed: true }} locale="en-GB" />)
    expect(card()).toHaveTextContent(targetText.trimmed)
  })

  // Phase 30: each macro's share of energy, from 4, 4, and 9 kcal a gram (decision 0068),
  // on a line that opens the split bar and the carbs and fat grams.
  describe('the share of energy', () => {
    const line = () => card().querySelector('summary')

    it('shows each macro’s share on the line, and the bar and grams once opened', async () => {
      // 80.5 g protein, 120 g carbs, 30.5 g fat: 322, 480, and 274.5 kcal of 1,076.5.
      render(<DaySummary total={total} targets={targets} locale="en-GB" />)
      const summary = line()
      if (summary === null) throw new Error('no line')
      // Screen readers hear what the percentages are, with a pause between macros.
      expect(summary).toHaveTextContent(
        `${text.energySplit} ${text.share(text.macros.protein, '30%')}${strings.log.partSeparator} ${text.share(text.macros.carbs, '45%')}${strings.log.partSeparator} ${text.share(text.macros.fat, '25%')}`,
      )
      expect(within(summary).getByText(text.energySplit)).toHaveClass('sr-only')
      const details = summary.closest('details')
      expect(details).not.toHaveAttribute('open')

      await userEvent.setup().click(summary)
      expect(details).toHaveAttribute('open')
      expect(card().querySelectorAll('[data-segment]')).toHaveLength(3)
      expect(within(details ?? card()).getByText(text.carbsAndFat('120 g', '30.5 g'))).toBeVisible()
    })

    it('shows on a day without targets', () => {
      render(<DaySummary total={total} locale="en-GB" />)
      expect(line()).toBeInTheDocument()
    })

    it.each([
      ['carbs or fat are partial', { partial: true }],
      ['nothing is logged', { empty: true }],
    ])('is a plain carbs and fat line when %s', (_, props) => {
      render(<DaySummary total={total} targets={targets} locale="en-GB" {...props} />)
      expect(line()).toBeNull()
      expect(card().querySelector('[data-segment]')).toBeNull()
    })

    it('is a plain line when carbs are not set', () => {
      render(<DaySummary total={{ ...total, carbsG: null }} targets={targets} locale="en-GB" />)
      expect(line()).toBeNull()
      expect(card()).toHaveTextContent(text.carbsAndFat(null, '30.5 g'))
    })
  })
})
