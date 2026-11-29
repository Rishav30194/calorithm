import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { strings } from '@/strings'

import { BarcodePanel } from './BarcodePanel'
import { LabelPanel } from './LabelPanel'

const text = strings.log.label
const editor = strings.foods.editor

// Synthetic label text, as Live Text would copy it.
const label = `Nutrition information
Typical values Per 100g Per 30g serving
Energy 1569kJ/373kcal 471kJ/112kcal
Fat 6.8g 2.0g
Carbohydrate 62.1g 18.6g
Protein 11.2g 3.4g`

const renderPanel = (barcode: string | null = null) => {
  const handlers = {
    onLogNew: vi.fn(async () => true),
    onBack: vi.fn(),
    onDone: vi.fn(),
  }
  render(<LabelPanel barcode={barcode} locale="en-US" {...handlers} />)
  return handlers
}

const paste = async (value: string) => {
  await userEvent.click(screen.getByLabelText(text.text))
  await userEvent.paste(value)
  await userEvent.click(screen.getByRole('button', { name: text.read }))
}

describe('LabelPanel', () => {
  it('fills the form from pasted label text, for you to name and save', async () => {
    const handlers = renderPanel()
    await paste(label)

    expect(screen.getByRole('status')).toHaveTextContent(text.check)
    expect(screen.getByLabelText(editor.servingSize)).toHaveValue('100')
    expect(screen.getByLabelText(editor.servingUnit)).toHaveValue('g')
    expect(screen.getByLabelText(editor.kcal)).toHaveValue('373')
    expect(screen.getByLabelText(editor.fatG)).toHaveValue('6.8')
    await userEvent.type(screen.getByLabelText(editor.name), 'Muesli')
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.saveAndLog }))

    expect(handlers.onLogNew).toHaveBeenCalledWith({
      name: 'Muesli',
      servingSize: 100,
      servingUnit: 'g',
      kcal: 373,
      proteinG: 11.2,
      carbsG: 62.1,
      fatG: 6.8,
    })
    expect(handlers.onDone).toHaveBeenCalled()
  })

  it('says which values it couldn’t read, leaving them empty', async () => {
    renderPanel()
    await paste('Per 100 g\nEnergy 250 kcal\nProtein 5 g')

    expect(screen.getByRole('status')).toHaveTextContent(text.partial)
    expect(screen.getByLabelText(editor.carbsG)).toHaveValue('')
  })

  it('says when the text has no nutrition values, and offers entering the food by hand', async () => {
    renderPanel('96385074')
    await paste('Best before 12/2027')

    expect(screen.getByLabelText(text.text)).toHaveAccessibleDescription(
      expect.stringContaining(text.nothingRead),
    )
    await userEvent.click(screen.getByRole('button', { name: text.enterByHand }))
    expect(screen.getByLabelText(editor.name)).toHaveValue('')
    expect(screen.getByLabelText(editor.barcode)).toHaveValue('96385074')
  })
})

describe('reading the label after an unknown barcode', () => {
  it('keeps the barcode on the food read from the label, and goes back to the form', async () => {
    const onLogNew = vi.fn(async () => true)
    render(
      <BarcodePanel
        start="enter"
        locale="en-US"
        onLookup={vi.fn(async () => ({ kind: 'unreachable' as const, barcode: '96385074' }))}
        onLogSaved={vi.fn()}
        onLogNew={onLogNew}
        onBack={vi.fn()}
        onDone={vi.fn()}
      />,
    )
    await userEvent.type(screen.getByLabelText(strings.log.barcode.code), '96385074')
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.lookUp }))

    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.readLabel }))
    expect(screen.getAllByRole('button', { name: /^Back/ })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.backToForm }))
    expect(screen.getByText(strings.log.barcode.unreachable)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.readLabel }))
    await paste(label)
    await userEvent.type(screen.getByLabelText(editor.name), 'Muesli')
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.saveAndLog }))
    expect(onLogNew).toHaveBeenCalledWith(
      expect.objectContaining({ barcode: '96385074', kcal: 373 }),
    )
  })

  it('keeps what you typed when you switch to the label and back, and closes once', async () => {
    const onDone = vi.fn()
    render(
      <BarcodePanel
        start="enter"
        locale="en-US"
        onLookup={vi.fn(async () => ({ kind: 'not_found' as const, barcode: '96385074' }))}
        onLogSaved={vi.fn()}
        onLogNew={vi.fn(async () => true)}
        onBack={vi.fn()}
        onDone={onDone}
      />,
    )
    await userEvent.type(screen.getByLabelText(strings.log.barcode.code), '96385074')
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.lookUp }))
    await userEvent.type(screen.getByLabelText(editor.name), 'Muesli')

    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.readLabel }))
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.backToForm }))
    expect(screen.getByLabelText(editor.name)).toHaveValue('Muesli')

    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.readLabel }))
    await paste(label)
    expect(screen.getByLabelText(editor.name)).toHaveValue('Muesli')
    await userEvent.click(screen.getByRole('button', { name: strings.log.barcode.saveAndLog }))
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('LabelPanel errors', () => {
  it('clears the nothing-read message once the text changes', async () => {
    renderPanel()
    await paste('Best before 12/2027')
    await userEvent.type(screen.getByLabelText(text.text), 'x')
    expect(screen.getByLabelText(text.text)).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('button', { name: text.enterByHand })).toBeNull()
  })
})

describe('LabelPanel photos', () => {
  const photo = new File(['photo'], 'label.jpg', { type: 'image/jpeg' })
  const renderWith = (
    readPhoto: (photo: Blob, onProgress: (p: number) => void) => Promise<string[]>,
  ) =>
    render(
      <LabelPanel
        barcode={null}
        locale="en-US"
        onLogNew={vi.fn(async () => true)}
        onBack={vi.fn()}
        onDone={vi.fn()}
        readPhoto={readPhoto}
      />,
    )

  it('reads a photo’s text into the form, showing progress meanwhile', async () => {
    let finish: (texts: string[]) => void = () => {}
    const readPhoto = vi.fn((_photo: Blob, onProgress: (p: number) => void) => {
      onProgress(0.4)
      return new Promise<string[]>((resolve) => (finish = resolve))
    })
    renderWith(readPhoto)

    await userEvent.upload(screen.getByLabelText(text.photo), photo)
    expect(readPhoto).toHaveBeenCalledWith(photo, expect.any(Function), expect.any(AbortSignal))
    expect(screen.getByRole('status')).toHaveTextContent(text.reading('40%'))

    finish([label, label])
    expect(await screen.findByLabelText(editor.kcal)).toHaveValue('373')
  })

  it('puts the longer text in the box when neither reading holds values, for correcting', async () => {
    renderWith(vi.fn(async () => ['Protein', 'Nutrition information Protein']))
    await userEvent.upload(screen.getByLabelText(text.photo), photo)

    expect(await screen.findByLabelText(text.text)).toHaveValue('Nutrition information Protein')
    expect(screen.getByLabelText(text.text)).toHaveAccessibleDescription(
      expect.stringContaining(text.nothingRead),
    )
  })

  it('holds the text box and photo button while reading, and stops reading when closed', async () => {
    let signal: AbortSignal | undefined
    const readPhoto = vi.fn((_photo: Blob, _onProgress: (p: number) => void, s: AbortSignal) => {
      signal = s
      return new Promise<string[]>(() => {})
    })
    const { unmount } = render(
      <LabelPanel
        barcode={null}
        locale="en-US"
        onLogNew={vi.fn(async () => true)}
        onBack={vi.fn()}
        onDone={vi.fn()}
        readPhoto={readPhoto}
      />,
    )
    await userEvent.upload(screen.getByLabelText(text.photo), photo)

    expect(screen.getByLabelText(text.text)).toBeDisabled()
    expect(screen.getByLabelText(text.photo)).toBeDisabled()
    expect(signal?.aborted).toBe(false)
    unmount()
    expect(signal?.aborted).toBe(true)
  })

  // Decision 0039: two readings of one photo, merged.
  it('fills the form from both readings, leaving a value they disagree on empty', async () => {
    const block =
      'Nutrition Facts\nServing size 1 oz (28g)\nCalories 160\nTotal Fat 14g\nTotal Carbohydrate 9g'
    const sparse = 'Nutrition Facts\nCalories 160\nTotal Carbohydrate 19g\nProtein 5g'
    renderWith(vi.fn(async () => [block, sparse]))
    await userEvent.upload(screen.getByLabelText(text.photo), photo)

    expect(await screen.findByLabelText(editor.kcal)).toHaveValue('160')
    expect(screen.getByLabelText(editor.servingSize)).toHaveValue('28')
    expect(screen.getByLabelText(editor.fatG)).toHaveValue('14')
    expect(screen.getByLabelText(editor.proteinG)).toHaveValue('5')
    expect(screen.getByLabelText(editor.carbsG)).toHaveValue('')
  })

  it('says when the photo can’t be read, and keeps pasting available', async () => {
    renderWith(vi.fn(async () => Promise.reject(new Error('no SIMD'))))
    await userEvent.upload(screen.getByLabelText(text.photo), photo)

    expect(await screen.findByRole('alert')).toHaveTextContent(text.photoFailed)
    expect(screen.getByLabelText(text.text)).toBeEnabled()
  })
})

// Decision 0040: the label's text, copied with Live Text, pasted in one tap.
describe('LabelPanel paste', () => {
  const renderWith = (readClipboard: () => Promise<string>) =>
    render(
      <LabelPanel
        barcode={null}
        locale="en-US"
        onLogNew={vi.fn(async () => true)}
        onBack={vi.fn()}
        onDone={vi.fn()}
        readClipboard={readClipboard}
      />,
    )

  it('shows the Live Text steps before the paste button', () => {
    renderWith(vi.fn(async () => ''))
    const steps = screen.getByRole('region', { name: text.steps })
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([text.stepCamera, text.stepCopy, text.stepPaste])
    expect(within(steps).getByRole('button', { name: text.paste })).toBeInTheDocument()
  })

  it('reads the copied label into the form in one tap', async () => {
    const readClipboard = vi.fn(async () => label)
    renderWith(readClipboard)
    await userEvent.click(screen.getByRole('button', { name: text.paste }))

    expect(readClipboard).toHaveBeenCalledOnce()
    expect(await screen.findByLabelText(editor.kcal)).toHaveValue('373')
  })

  it('says to paste by hand when the browser refuses the clipboard', async () => {
    renderWith(vi.fn(async () => Promise.reject(new Error('denied'))))
    await userEvent.click(screen.getByRole('button', { name: text.paste }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text.pasteFailed)
    expect(screen.getByLabelText(text.text)).toBeEnabled()
  })

  it('holds every other way in while Safari’s paste prompt waits', async () => {
    let finish: (text: string) => void = () => {}
    renderWith(vi.fn(() => new Promise<string>((resolve) => (finish = resolve))))
    await userEvent.click(screen.getByRole('button', { name: text.paste }))

    expect(screen.getByRole('button', { name: text.paste })).toBeDisabled()
    expect(screen.getByLabelText(text.photo)).toBeDisabled()
    expect(screen.getByLabelText(text.text)).toBeDisabled()
    finish(label)
    expect(await screen.findByLabelText(editor.kcal)).toHaveValue('373')
  })

  it('clears a refused paste’s message once the text is typed in', async () => {
    renderWith(vi.fn(async () => Promise.reject(new Error('denied'))))
    await userEvent.click(screen.getByRole('button', { name: text.paste }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.pasteFailed)

    await userEvent.type(screen.getByLabelText(text.text), 'Protein')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says nothing is copied yet for an empty clipboard', async () => {
    renderWith(vi.fn(async () => '  \n'))
    await userEvent.click(screen.getByRole('button', { name: text.paste }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text.pasteEmpty)
  })

  it('puts copied text that holds no values in the box, for correcting', async () => {
    renderWith(vi.fn(async () => 'Ingredients: oats, salt'))
    await userEvent.click(screen.getByRole('button', { name: text.paste }))

    expect(await screen.findByLabelText(text.text)).toHaveValue('Ingredients: oats, salt')
    expect(screen.getByLabelText(text.text)).toHaveAccessibleDescription(
      expect.stringContaining(text.nothingRead),
    )
  })
})
